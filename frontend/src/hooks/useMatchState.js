import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useMatchSocket } from './useMatchSocket';

export function useMatchState(matchId = 'demo') {
  const { isAuthenticated } = useAuth();
  const { addToast } = useToast();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchMatch = useCallback(async () => {
    const { data } = await api.get(`/matches/${matchId}`);
    const m = data.match;
    setMatch(m);
    if (Array.isArray(m.recentBalls)) {
      setBalls((prev) => {
        const bySeq = new Map();
        for (const item of prev) bySeq.set(item.seq, item);
        for (const item of m.recentBalls) bySeq.set(item.seq, item);
        return Array.from(bySeq.values())
          .sort((a, b) => a.seq - b.seq)
          .slice(-60);
      });
    }
    return m;
  }, [matchId]);

  const fetchLeaderboard = useCallback(async () => {
    const { data } = await api.get(`/matches/${matchId}/leaderboard`);
    setLeaderboard(data.leaderboard || []);
  }, [matchId]);

  const fetchChat = useCallback(async () => {
    const { data } = await api.get(`/matches/${matchId}/chat`);
    setChatMessages(data.messages || []);
  }, [matchId]);

  const fetchPredictions = useCallback(async () => {
    if (!isAuthenticated) {
      setMyPredictions([]);
      return;
    }
    try {
      const { data } = await api.get(`/matches/${matchId}/predictions`);
      setMyPredictions(data.predictions || []);
    } catch {
      // ignore if unauthenticated
    }
  }, [matchId, isAuthenticated]);

  const refreshAll = useCallback(async () => {
    try {
      setError(null);
      await Promise.all([
        fetchMatch(),
        fetchLeaderboard(),
        fetchChat(),
        fetchPredictions(),
      ]);
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to load match data');
    } finally {
      setLoading(false);
    }
  }, [fetchMatch, fetchLeaderboard, fetchChat, fetchPredictions]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const handleBall = useCallback(
    (ballEvent) => {
      setBalls((prev) => {
        if (prev.some((b) => b.seq === ballEvent.seq)) return prev;
        const next = [...prev, { ...ballEvent, commentary: null, commentaryStatus: 'pending' }];
        return next.slice(-60);
      });

      setMatch((prev) => {
        if (!prev) return prev;
        const sb = ballEvent.scoreboard || prev.scoreboard;
        const currentOverNumber = sb ? Math.floor(sb.legalBalls / 6) + 1 : ballEvent.over;
        const currentOverHasStarted = sb ? sb.legalBalls % 6 > 0 || ballEvent.over === currentOverNumber : true;

        return {
          ...prev,
          lastSeq: Math.max(prev.lastSeq || 0, ballEvent.seq),
          scoreboard: sb
            ? {
                ...prev.scoreboard,
                ...sb,
                innings: ballEvent.innings,
                currentOverNumber,
                currentOverHasStarted: ballEvent.isOverCompleted ? false : true,
                nextPredictableOver: ballEvent.isOverCompleted
                  ? Math.min(20, ballEvent.over + 1)
                  : Math.min(20, currentOverNumber + 1),
                predictionsLockedForCurrentOver: !ballEvent.isOverCompleted,
              }
            : prev.scoreboard,
        };
      });

      if (ballEvent.wicket) {
        addToast({
          type: 'wicket',
          title: `WICKET! ${ballEvent.batter}`,
          message: `${ballEvent.wicketType || 'Out'} off ${ballEvent.bowler} (${ballEvent.over}.${ballEvent.ball})`,
          duration: 3500,
        });
      }

      if (ballEvent.wicket || ballEvent.isOverCompleted || ballEvent.cycleTransition) {
        fetchMatch().catch(() => {});
        if (ballEvent.isOverCompleted) {
          fetchPredictions().catch(() => {});
        }
      }
    },
    [addToast, fetchMatch, fetchPredictions]
  );

  const handleCommentary = useCallback((evt) => {
    setBalls((prev) =>
      prev.map((b) =>
        b.seq === evt.seq
          ? { ...b, commentary: evt.text, commentaryStatus: 'completed' }
          : b
      )
    );
  }, []);

  const handleChat = useCallback((evt) => {
    if (!evt.message) return;
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === evt.message.id)) return prev;
      return [...prev.slice(-99), evt.message];
    });
  }, []);

  const handleLeaderboard = useCallback(() => {
    fetchLeaderboard().catch(() => {});
    fetchPredictions().catch(() => {});
  }, [fetchLeaderboard, fetchPredictions]);

  const handleMatchState = useCallback(
    (evt) => {
      if (evt?.transition?.type === 'match_restarted') {
        addToast({
          type: 'info',
          title: 'New T20 Match Cycle Started',
          message: evt.transition.resultSummary || 'Fresh innings underway!',
        });
      } else if (evt?.transition?.type === 'innings_change') {
        addToast({
          type: 'info',
          title: 'Innings Break',
          message: `Target set: ${evt.transition.targetRuns} runs`,
        });
      }
      fetchMatch().catch(() => {});
      fetchPredictions().catch(() => {});
    },
    [addToast, fetchMatch, fetchPredictions]
  );

  const { connectionStatus, lastSeq, reconnectNow } = useMatchSocket({
    matchId,
    initialSeq: match?.lastSeq || 0,
    enabled: Boolean(match),
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChat,
    onLeaderboard: handleLeaderboard,
    onMatchState: handleMatchState,
  });

  return {
    match,
    balls,
    chatMessages,
    leaderboard,
    myPredictions,
    loading,
    error,
    connectionStatus,
    lastSeq,
    reconnectNow,
    refreshAll,
    fetchLeaderboard,
    fetchPredictions,
    setChatMessages,
  };
}
