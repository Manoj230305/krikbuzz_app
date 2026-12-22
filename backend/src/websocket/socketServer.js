import { WebSocketServer } from 'ws';
import { URL } from 'url';
import { eventBus } from '../services/eventBus.js';
import { resolveMatch } from '../utils/matchResolver.js';
import { executeReplayToLive } from './replayManager.js';

export class MatchSocketServer {
  constructor() {
    this.wss = null;
    this.clients = new Set();
    this.onEventBound = this.handleBusEvent.bind(this);
  }

  attach(httpServer) {
    this.wss = new WebSocketServer({ noServer: true });

    httpServer.on('upgrade', (req, socket, head) => {
      let pathname = '';
      try {
        const parsed = new URL(req.url, 'http://localhost');
        pathname = parsed.pathname;
      } catch {
        socket.destroy();
        return;
      }

      if (pathname !== '/ws') {
        socket.destroy();
        return;
      }

      this.wss.handleUpgrade(req, socket, head, (ws) => {
        this.wss.emit('connection', ws, req);
      });
    });

    this.wss.on('connection', (ws, req) => {
      this.handleConnection(ws, req).catch((err) => {
        console.error('[WebSocket] Connection setup error:', err.message);
        if (ws.readyState === 1) {
          ws.close(1011, 'Internal server error');
        }
      });
    });

    eventBus.on('match_event', this.onEventBound);
  }

  async handleConnection(ws, req) {
    const parsed = new URL(req.url, 'http://localhost');
    const matchIdParam = parsed.searchParams.get('matchId') || 'demo';
    const sinceRaw = parsed.searchParams.get('since');
    const sinceSeq =
      sinceRaw !== null && sinceRaw !== '' && !Number.isNaN(Number(sinceRaw))
        ? Math.max(0, Math.floor(Number(sinceRaw)))
        : null;

    let match;
    try {
      match = await resolveMatch(matchIdParam);
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: `Match '${matchIdParam}' not found` }));
      ws.close(1008, 'Match not found');
      return;
    }

    const clientState = {
      ws,
      matchSlug: match.slug,
      matchUuid: match.id,
      state: 'replaying',
      buffer: [],
      lastSentSeq: sinceSeq !== null ? sinceSeq : 0,
      connectedAt: new Date().toISOString(),
    };

    this.clients.add(clientState);

    ws.on('close', () => {
      this.clients.delete(clientState);
    });

    ws.on('error', () => {
      this.clients.delete(clientState);
    });

    // Reject client-initiated chat/game actions over WS so moderation/validation cannot be bypassed
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg?.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {
        // Ignore malformed frames
      }
    });

    await executeReplayToLive(clientState, match, sinceSeq);
  }

  handleBusEvent({ matchSlug, event }) {
    const serialized = JSON.stringify(event);

    for (const client of this.clients) {
      if (client.matchSlug !== matchSlug || client.ws.readyState !== 1) {
        continue;
      }

      if (client.state === 'replaying') {
        client.buffer.push(event);
        continue;
      }

      if (event.type === 'ball') {
        if (event.seq <= client.lastSentSeq) {
          continue;
        }
        client.lastSentSeq = event.seq;
      }

      client.ws.send(serialized);
    }
  }

  getConnectedCount(matchSlug = null) {
    if (!matchSlug) return this.clients.size;
    let count = 0;
    for (const client of this.clients) {
      if (client.matchSlug === matchSlug && client.ws.readyState === 1) {
        count += 1;
      }
    }
    return count;
  }

  getConnectedSummary() {
    const byMatch = {};
    for (const client of this.clients) {
      if (client.ws.readyState === 1) {
        byMatch[client.matchSlug] = (byMatch[client.matchSlug] || 0) + 1;
      }
    }
    return {
      total: this.getConnectedCount(),
      byMatch,
    };
  }

  async close() {
    eventBus.off('match_event', this.onEventBound);
    if (this.wss) {
      for (const client of this.clients) {
        try {
          client.ws.close(1001, 'Server shutting down');
        } catch {
          // ignore
        }
      }
      this.clients.clear();
      await new Promise((resolve) => this.wss.close(resolve));
      this.wss = null;
    }
  }
}

export const socketServer = new MatchSocketServer();
