import { query } from '../db/pool.js';
import { generateDeliveryCommentary } from '../ai/commentary.js';
import { eventBus } from '../services/eventBus.js';

const MAX_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 1000;

class CommentaryWorker {
  constructor() {
    this.inFlight = new Set();
    this.retryTimer = null;
    this.cooldownUntil = 0;
  }

  start() {
    if (this.retryTimer) return;
    this.retryTimer = setInterval(() => {
      this.processPendingBatch().catch((err) => {
        console.error('[CommentaryWorker] Batch sweep error:', err.message);
      });
    }, 10000);
  }

  stop() {
    if (this.retryTimer) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
  }

  enqueue(ballEvent) {
    if (!ballEvent?.ballId) return;
    setImmediate(() => {
      this.processBall(ballEvent, 1).catch((err) => {
        console.error('[CommentaryWorker] Unhandled enqueue error:', err.message);
      });
    });
  }

  async processBall(ballEvent, attempt = 1) {
    const { ballId, seq, matchId } = ballEvent;
    if (this.inFlight.has(ballId)) return;
    if (Date.now() < this.cooldownUntil) {
      return { status: 'pending', error: 'Rate limit cooldown active' };
    }
    this.inFlight.add(ballId);

    try {
      const commentaryText = await generateDeliveryCommentary(ballEvent);

      await query(
        `UPDATE ai_commentary
         SET commentary = $1,
             status = 'completed',
             attempts = attempts + 1,
             last_error = NULL,
             updated_at = NOW()
         WHERE ball_id = $2`,
        [commentaryText, ballId]
      );

      await eventBus.publish(matchId, {
        type: 'commentary',
        seq,
        matchId,
        ballId,
        text: commentaryText,
      });

      return { status: 'completed', text: commentaryText };
    } catch (err) {
      const { rows } = await query(
        `UPDATE ai_commentary
         SET attempts = attempts + 1,
             last_error = $1,
             status = CASE WHEN attempts + 1 >= $2 THEN 'failed' ELSE 'pending' END,
             updated_at = NOW()
         WHERE ball_id = $3
         RETURNING attempts, status`,
        [err.message, MAX_ATTEMPTS, ballId]
      );

      const currentAttempts = rows[0]?.attempts || attempt;
      const status = rows[0]?.status || 'failed';
      const isQuotaError =
        err.message?.includes('429') || err.message?.includes('RESOURCE_EXHAUSTED');

      if (isQuotaError) {
        this.cooldownUntil = Date.now() + 15000;
      }

      if (
        status === 'pending' &&
        currentAttempts < MAX_ATTEMPTS &&
        err.code !== 'GEMINI_NOT_CONFIGURED' &&
        !isQuotaError
      ) {
        const delay = BASE_RETRY_DELAY_MS * Math.pow(2, currentAttempts - 1);
        setTimeout(() => {
          this.processBall(ballEvent, currentAttempts + 1).catch(() => {});
        }, delay);
      }

      return { status, error: err.message };
    } finally {
      this.inFlight.delete(ballId);
    }
  }

  async processPendingBatch() {
    if (Date.now() < this.cooldownUntil) {
      return;
    }
    const { rows } = await query(
      `SELECT b.*, m.slug AS match_slug, ac.attempts
       FROM ai_commentary ac
       JOIN balls b ON b.id = ac.ball_id
       JOIN matches m ON m.id = b.match_id
       WHERE ac.status = 'pending' AND ac.attempts < $1
       ORDER BY b.created_at DESC
       LIMIT 5`,
      [MAX_ATTEMPTS]
    );

    for (const row of rows) {
      await this.processBall({
        ballId: row.id,
        seq: Number(row.seq),
        matchId: row.match_slug,
        innings: Number(row.innings_number),
        over: Number(row.over_number),
        ball: Number(row.ball_number),
        batter: row.batter,
        bowler: row.bowler,
        batRuns: Number(row.bat_runs),
        extras: Number(row.extras),
        runs: Number(row.total_runs),
        extraType: row.extra_type,
        wicket: Boolean(row.is_wicket),
        wicketType: row.wicket_type,
      });
    }
  }
}

export const commentaryWorker = new CommentaryWorker();
