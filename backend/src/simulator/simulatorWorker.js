import { env } from '../config/env.js';
import { withTransaction } from '../db/pool.js';
import { createNewMatchCycle } from '../services/matchInitService.js';
import { eventBus } from '../services/eventBus.js';
import { commentaryWorker } from '../jobs/commentaryWorker.js';
import { scorePredictionsForOver } from '../jobs/predictionScorer.js';
import { resolveMatch } from '../utils/matchResolver.js';
import { processDelivery } from './matchEngine.js';

class SimulatorWorker {
  constructor() {
    this.running = false;
    this.timer = null;
    this.isTicking = false;
    this.intervalMs = Math.min(3000, Math.max(500, env.simulatorIntervalMs));
    this.lastTickAt = null;
    this.lastError = null;
    this.totalSimulatedBalls = 0;
  }

  start() {
    if (this.running) {
      return this.getStatus();
    }
    this.running = true;
    this.lastError = null;
    this.scheduleNext(150);
    console.log(`[Simulator] Started (interval=${this.intervalMs}ms)`);
    return this.getStatus();
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    console.log('[Simulator] Stopped');
    return this.getStatus();
  }

  async restart() {
    this.stop();
    const created = await withTransaction(async (client) => {
      const match = await resolveMatch('demo', client);
      if (match.current_cycle_id) {
        await client.query(
          `UPDATE match_cycles
           SET status = 'completed', result_summary = COALESCE(result_summary, 'Restarted by admin'), ended_at = NOW()
           WHERE id = $1 AND status = 'live'`,
          [match.current_cycle_id]
        );
      }
      return createNewMatchCycle(client, match);
    });

    const status = this.getStatus();

    await eventBus.publish('demo', {
      type: 'match_state',
      matchId: 'demo',
      simulator: status,
      transition: {
        type: 'admin_restarted',
        cycleNumber: created.cycle.cycle_number,
        tossWinner: created.cycle.toss_winner,
        tossDecision: created.cycle.toss_decision,
        tossSummary: created.cycle.toss_summary,
      },
    });

    return status;
  }

  scheduleNext(delay = this.intervalMs) {
    if (!this.running) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      await this.tick();
      if (this.running) {
        this.scheduleNext(this.intervalMs);
      }
    }, delay);
  }

  async tick(matchSlug = 'demo') {
    if (this.isTicking) return null;
    this.isTicking = true;
    try {
      const result = await processDelivery(matchSlug);
      this.lastTickAt = new Date().toISOString();
      this.lastError = null;
      this.totalSimulatedBalls += 1;

      // Immediately broadcast ball event (never wait for Gemini)
      await eventBus.publish(result.matchSlug, result.ballEvent);

      // Trigger async AI commentary worker
      commentaryWorker.enqueue(result.ballEvent);

      // Score over predictions when an over completes
      if (result.isOverCompleted) {
        const scoring = await scorePredictionsForOver({
          matchId: result.matchId,
          cycleId: result.cycleId,
          inningsNumber: result.inningsNumber,
          overNumber: result.overNumber,
        });
        if (scoring.scoredCount > 0) {
          await eventBus.publish(result.matchSlug, {
            type: 'leaderboard',
            matchId: result.matchSlug,
            innings: result.inningsNumber,
            over: result.overNumber,
            actualRuns: scoring.actualRuns,
            actualBucket: scoring.actualBucket,
          });
        }
      }

      if (result.cycleTransition) {
        if (result.cycleTransition.type === 'match_completed') {
          this.stop();
        }
        await eventBus.publish(result.matchSlug, {
          type: 'match_state',
          matchId: result.matchSlug,
          transition: result.cycleTransition,
          simulator: this.getStatus(),
        });
      }

      return result;
    } catch (err) {
      this.lastError = err.message;
      console.error('[Simulator] Tick error:', err.message);
      return null;
    } finally {
      this.isTicking = false;
    }
  }

  getStatus() {
    return {
      running: this.running,
      intervalMs: this.intervalMs,
      lastTickAt: this.lastTickAt,
      lastError: this.lastError,
      totalSimulatedBalls: this.totalSimulatedBalls,
    };
  }
}

export const simulatorWorker = new SimulatorWorker();
