import { useCallback, useEffect, useRef, useState } from 'react';

function buildWsUrl(matchId, sinceSeq) {
  const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const baseHost = import.meta.env.VITE_WS_HOST || window.location.host;
  const params = new URLSearchParams({ matchId });
  if (sinceSeq !== null && sinceSeq !== undefined && sinceSeq > 0) {
    params.set('since', String(sinceSeq));
  }
  return `${wsProtocol}//${baseHost}/ws?${params.toString()}`;
}

export function useMatchSocket({
  matchId = 'demo',
  initialSeq = 0,
  enabled = true,
  onBall,
  onCommentary,
  onChat,
  onLeaderboard,
  onMatchState,
}) {
  const [status, setStatus] = useState('connecting');
  const [lastSeq, setLastSeq] = useState(initialSeq);

  const lastSeqRef = useRef(initialSeq);
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const attemptRef = useRef(0);
  const unmountedRef = useRef(false);

  const callbacksRef = useRef({
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onMatchState,
  });
  callbacksRef.current = {
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onMatchState,
  };

  useEffect(() => {
    if (initialSeq > lastSeqRef.current) {
      lastSeqRef.current = initialSeq;
      setLastSeq(initialSeq);
    }
  }, [initialSeq]);

  const connect = useCallback(() => {
    if (!enabled || unmountedRef.current) return;

    if (wsRef.current && wsRef.current.readyState <= 1) {
      wsRef.current.close();
    }

    const since = lastSeqRef.current > 0 ? lastSeqRef.current : null;
    setStatus(since ? 'replaying' : 'connecting');

    const ws = new WebSocket(buildWsUrl(matchId, since));
    wsRef.current = ws;

    ws.onopen = () => {
      attemptRef.current = 0;
      setStatus(since ? 'replaying' : 'live');
    };

    ws.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === 'sync_complete') {
        setStatus('live');
        if (typeof msg.lastSeq === 'number' && msg.lastSeq > lastSeqRef.current) {
          lastSeqRef.current = msg.lastSeq;
          setLastSeq(msg.lastSeq);
        }
        return;
      }

      if (msg.type === 'ball') {
        if (typeof msg.seq === 'number') {
          if (msg.seq <= lastSeqRef.current) {
            return; // Duplicate protection
          }
          lastSeqRef.current = msg.seq;
          setLastSeq(msg.seq);
        }
        callbacksRef.current.onBall?.(msg);
        return;
      }

      if (msg.type === 'commentary') {
        callbacksRef.current.onCommentary?.(msg);
        return;
      }

      if (msg.type === 'chat') {
        callbacksRef.current.onChat?.(msg);
        return;
      }

      if (msg.type === 'leaderboard') {
        callbacksRef.current.onLeaderboard?.(msg);
        return;
      }

      if (msg.type === 'match_state') {
        callbacksRef.current.onMatchState?.(msg);
      }
    };

    ws.onclose = () => {
      if (unmountedRef.current || !enabled) return;
      setStatus('reconnecting');
      const delay = Math.min(10000, 1000 * Math.pow(1.6, attemptRef.current));
      attemptRef.current += 1;
      reconnectTimerRef.current = setTimeout(() => {
        connect();
      }, delay);
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  }, [matchId, enabled]);

  useEffect(() => {
    unmountedRef.current = false;
    connect();
    return () => {
      unmountedRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  const reconnectNow = useCallback(() => {
    if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    attemptRef.current = 0;
    connect();
  }, [connect]);

  return {
    connectionStatus: status,
    lastSeq,
    reconnectNow,
  };
}
