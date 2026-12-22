import { withTransaction } from '../db/pool.js';
import { getBucketForRuns, scorePredictionBucket } from '../utils/cricketMath.js';

/**
 * Transactionally and idempotently scores all pending predictions for a completed over.
 */
export async function scorePredictionsForOver({
  matchId,
  cycleId,
  inningsNumber,
  overNumber,
}) {
  return withTransaction(async (client) => {
    const { rows: runsRows } = await client.query(
      `SELECT COALESCE(SUM(total_runs), 0) AS over_runs
       FROM balls
       WHERE match_id = $1 AND cycle_id = $2 AND innings_number = $3 AND over_number = $4`,
      [matchId, cycleId, inningsNumber, overNumber]
    );
    const actualRuns = Number(runsRows[0].over_runs);
    const actualBucket = getBucketForRuns(actualRuns);

    const { rows: pending } = await client.query(
      `SELECT id, user_id, bucket
       FROM predictions
       WHERE match_id = $1 AND cycle_id = $2 AND innings = $3 AND over = $4 AND status = 'pending'
       FOR UPDATE`,
      [matchId, cycleId, inningsNumber, overNumber]
    );

    if (pending.length === 0) {
      return { scoredCount: 0, actualRuns, actualBucket };
    }

    for (const pred of pending) {
      const points = scorePredictionBucket(pred.bucket, actualRuns);
      await client.query(
        `UPDATE predictions
         SET points = $1,
             actual_runs = $2,
             status = 'scored',
             scored_at = NOW()
         WHERE id = $3 AND status = 'pending'`,
        [points, actualRuns, pred.id]
      );
    }

    return {
      scoredCount: pending.length,
      actualRuns,
      actualBucket,
    };
  });
}
