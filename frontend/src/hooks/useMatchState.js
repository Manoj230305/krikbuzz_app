import { useCallback, useEffect, useRef, useState } from 'react';
import { api, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDemo } from '../context/DemoContext';
import { useMatchSocket } from './useMatchSocket';

export function useMatchState(matchId = 'demo') {
  const { isAuthenticated, isAdmin } = useAuth();
  const { addToast } = useToast();
  const { syncFromMatch, actionVersion } = useDemo();

  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myPredictions, setMyPredictions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [simBusy, setSimBusy] = useState(false);
  const activeCycleIdRef = useRef(null);

  const fetchMatch = useCallback(async () => {
    const { data } = await api.get(`/matches/${matchId}`);
    const m = data.match;
    const nextCycleId = m.cycle?.id || null;
    const cycleChanged =
      Boolean(activeCycleIdRef.current) &&
      Boolean(nextCycleId) &&
      activeCycleIdRef.current !== nextCycleId;
    activeCycleIdRef.current = nextCycleId;

    setMatch(m);
    if (matchId === 'demo') {
      syncFromMatch(m);
    }
    if (Array.isArray(m.recentBalls)) {
      if (cycleChanged) {
        setBalls([...m.recentBalls].sort((a, b) => a.seq - b.seq).slice(-60));
      } else {
        setBalls((prev) => {
          const bySeq = new Map();
          for (const item of prev) bySeq.set(item.seq, item);
          for (const item of m.recentBalls) bySeq.set(item.seq, item);
          return Array.from(bySeq.values())
            .sort((a, b) => a.seq - b.seq)
            .slice(-60);
        });
      }
    }
    return m;
  }, [matchId, syncFromMatch]);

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

  useEffect(() => {
    if (matchId === 'demo' && actionVersion > 0) {
      fetchMatch().catch(() => {});
    }
  }, [matchId, actionVersion, fetchMatch]);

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
      if (evt?.simulator) {
        setMatch((prev) => (prev ? { ...prev, simulator: evt.simulator } : prev));
        if (matchId === 'demo') {
          syncFromMatch({ slug: 'demo', simulator: evt.simulator });
        }
      }
      if (evt?.transition?.type === 'match_completed') {
        setMatch((prev) =>
          prev
            ? {
                ...prev,
                status: 'completed',
                resultSummary: evt.transition.resultSummary,
              }
            : prev
        );
        if (matchId === 'demo') {
          syncFromMatch({ slug: 'demo', status: 'completed' });
        }
        addToast({
          type: 'success',
          title: 'Match Completed!',
          message: evt.transition.resultSummary || 'Final result declared.',
          duration: 6000,
        });
      } else if (evt?.transition?.type === 'admin_restarted') {
        setBalls([]);
        setMatch((prev) =>
          prev
            ? {
                ...prev,
                status: 'live',
                resultSummary: null,
                cycle: {
                  ...(prev.cycle || {}),
                  cycleNumber: evt.transition.cycleNumber ?? prev.cycle?.cycleNumber,
                  tossWinner: evt.transition.tossWinner ?? null,
                  tossDecision: evt.transition.tossDecision ?? null,
                  tossSummary: evt.transition.tossSummary ?? null,
                },
              }
            : prev
        );
        addToast({
          type: 'info',
          title: 'Match Reset to 0/0',
          message: evt.transition.tossSummary
            ? `${evt.transition.tossSummary}. Waiting for match to begin.`
            : 'New cycle ready. Waiting for match to begin.',
          duration: 5000,
        });
      } else if (evt?.transition?.type === 'match_restarted') {
        addToast({
          type: 'info',
          title: 'New T20 Match Started',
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
    [addToast, fetchMatch, fetchPredictions, matchId, syncFromMatch]
  );

  const controlSimulator = useCallback(
    async (action) => {
      if (!isAdmin) {
        addToast({
          type: 'error',
          title: 'Admin Access Required',
          message: 'Sign in as admin to start, stop, or restart the live demo.',
        });
        return;
      }
      setSimBusy(true);
      try {
        const { data } = await api.post(`/matches/${matchId}/simulate`, { action });
        if (data?.status) {
          setMatch((prev) => (prev ? { ...prev, simulator: data.status } : prev));
          if (matchId === 'demo') {
            syncFromMatch({ slug: 'demo', simulator: data.status });
          }
        }
        await fetchMatch();
      } catch (err) {
        addToast({
          type: 'error',
          title: 'Simulator Action Failed',
          message: extractErrorMessage(err, 'Could not update simulator'),
        });
      } finally {
        setSimBusy(false);
      }
    },
    [isAdmin, matchId, addToast, fetchMatch, syncFromMatch]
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
    controlSimulator,
    simBusy,
  };
}
