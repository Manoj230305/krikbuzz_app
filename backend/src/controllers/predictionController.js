import { query } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import { PREDICTION_BUCKETS } from '../utils/cricketMath.js';
import { resolveMatch } from '../utils/matchResolver.js';

export async function createPrediction(req, res, next) {
  try {
    const match = await resolveMatch(req.params.id);
    const { innings, over, bucket } = req.body || {};

    const inningsNum = Number(innings);
    const overNum = Number(over);

    if (![1, 2].includes(inningsNum)) {
      throw new AppError('innings must be 1 or 2', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(overNum) || overNum < 1 || overNum > 20) {
      throw new AppError('over must be an integer between 1 and 20', 400, 'VALIDATION_ERROR');
    }
    if (!PREDICTION_BUCKETS.includes(bucket)) {
      throw new AppError('bucket must be one of: 0-5, 6-10, 11+', 400, 'VALIDATION_ERROR');
    }

    if (!match.current_cycle_id) {
      throw new AppError('No active match cycle found', 409, 'NO_ACTIVE_CYCLE');
    }

    const { rows: cycleRows } = await query(
      'SELECT * FROM match_cycles WHERE id = $1',
      [match.current_cycle_id]
    );
    const cycle = cycleRows[0];
    if (!cycle || cycle.status !== 'live') {
      throw new AppError('Match cycle is not live', 409, 'MATCH_NOT_LIVE');
    }

    if (inningsNum < cycle.current_innings) {
      throw new AppError('Predictions are locked for completed innings', 409, 'PREDICTION_LOCKED');
    }

    if (inningsNum === cycle.current_innings) {
      const { rows: innRows } = await query(
        'SELECT * FROM innings WHERE cycle_id = $1 AND innings_number = $2',
        [cycle.id, inningsNum]
      );
      const activeInnings = innRows[0];
      if (!activeInnings || activeInnings.status === 'completed') {
        throw new AppError('Innings is already completed', 409, 'PREDICTION_LOCKED');
      }

      const currentOverNumber = Math.floor(activeInnings.legal_balls / 6) + 1;
      if (overNum < currentOverNumber) {
        throw new AppError(
          `Over ${overNum} has already passed and is locked`,
          409,
          'PREDICTION_LOCKED'
        );
      }

      // If any delivery has already occurred in `overNum`, the over has begun and is locked
      const { rows: startedRows } = await query(
        'SELECT 1 FROM balls WHERE innings_id = $1 AND over_number = $2 LIMIT 1',
        [activeInnings.id, overNum]
      );
      if (startedRows.length > 0) {
        throw new AppError(
          `Over ${overNum} has already begun; predictions are locked`,
          409,
          'PREDICTION_LOCKED'
        );
      }
    }

    const { rows: inserted } = await query(
      `INSERT INTO predictions (user_id, match_id, cycle_id, innings, over, bucket, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'pending')
       RETURNING id, user_id, match_id, cycle_id, innings, over, bucket, points, actual_runs, status, created_at`,
      [req.user.id, match.id, cycle.id, inningsNum, overNum, bucket]
    );

    return res.status(201).json({
      prediction: {
        ...inserted[0],
        matchId: match.slug,
      },
    });
  } catch (err) {
    if (err.code === '23505') {
      return next(
        new AppError(
          'You have already submitted a prediction for this over',
          409,
          'DUPLICATE_PREDICTION'
        )
      );
    }
    return next(err);
  }
}

export async function getUserPredictions(req, res, next) {
  try {
    const match = await resolveMatch(req.params.id);
    const { rows } = await query(
      `SELECT p.id, p.innings, p.over, p.bucket, p.points, p.actual_runs, p.status, p.created_at, p.scored_at,
              mc.cycle_number
       FROM predictions p
       JOIN match_cycles mc ON mc.id = p.cycle_id
       WHERE p.match_id = $1 AND p.user_id = $2
       ORDER BY p.created_at DESC
       LIMIT 50`,
      [match.id, req.user.id]
    );

    return res.status(200).json({
      matchId: match.slug,
      cycleId: match.current_cycle_id,
      predictions: rows,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getLeaderboard(req, res, next) {
  try {
    const match = await resolveMatch(req.params.id);

    const { rows } = await query(
      `SELECT
         u.id AS user_id,
         u.name,
         COALESCE(SUM(p.points), 0)::int AS total_points,
         COUNT(p.id) FILTER (WHERE p.status = 'scored' AND p.points = 10)::int AS exact_predictions,
         COUNT(p.id) FILTER (WHERE p.status = 'scored' AND p.points > 0)::int AS correct_predictions,
         COUNT(p.id)::int AS total_predictions
       FROM users u
       JOIN predictions p ON p.user_id = u.id
       WHERE p.match_id = $1 AND u.role = 'fan'
       GROUP BY u.id, u.name
       ORDER BY total_points DESC, exact_predictions DESC, total_predictions ASC, u.name ASC
       LIMIT 100`,
      [match.id]
    );

    const leaderboard = rows.map((row, idx) => ({
      rank: idx + 1,
      userId: row.user_id,
      name: row.name,
      totalPoints: row.total_points,
      exactPredictions: row.exact_predictions,
      correctPredictions: row.correct_predictions,
      totalPredictions: row.total_predictions,
    }));

    return res.status(200).json({
      matchId: match.slug,
      leaderboard,
    });
  } catch (err) {
    return next(err);
  }
}
