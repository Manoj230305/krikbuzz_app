import { EventEmitter } from 'events';
import Redis from 'ioredis';
import { env } from '../config/env.js';

class MatchEventBus extends EventEmitter {
  constructor() {
    super();
    this.setMaxListeners(100);
    this.pub = null;
    this.sub = null;
    this.redisEnabled = false;
  }

  async init() {
    if (!env.redisUrl || this.redisEnabled) {
      return;
    }

    try {
      this.pub = new Redis(env.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });
      this.sub = new Redis(env.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 2 });

      await this.pub.connect();
      await this.sub.connect();

      this.sub.on('message', (channel, rawMessage) => {
        try {
          const payload = JSON.parse(rawMessage);
          this.emit('match_event', { matchSlug: channel.replace('match:', ''), event: payload });
        } catch (err) {
          console.error('[EventBus] Invalid Redis message:', err.message);
        }
      });

      await this.sub.psubscribe('match:*');
      this.sub.on('pmessage', (_pattern, channel, rawMessage) => {
        try {
          const payload = JSON.parse(rawMessage);
          this.emit('match_event', { matchSlug: channel.replace('match:', ''), event: payload });
        } catch (err) {
          console.error('[EventBus] Invalid Redis pmessage:', err.message);
        }
      });

      this.redisEnabled = true;
      console.log('[EventBus] Redis Pub/Sub enabled');
    } catch (err) {
      console.warn('[EventBus] Redis unavailable, using in-memory bus:', err.message);
      await this.close();
    }
  }

  async publish(matchSlug, event) {
    if (this.redisEnabled && this.pub) {
      try {
        await this.pub.publish(`match:${matchSlug}`, JSON.stringify(event));
        return;
      } catch (err) {
        console.error('[EventBus] Redis publish error, falling back local:', err.message);
      }
    }
    this.emit('match_event', { matchSlug, event });
  }

  async close() {
    this.redisEnabled = false;
    if (this.sub) {
      await this.sub.quit().catch(() => {});
      this.sub = null;
    }
    if (this.pub) {
      await this.pub.quit().catch(() => {});
      this.pub = null;
    }
  }
}

export const eventBus = new MatchEventBus();
