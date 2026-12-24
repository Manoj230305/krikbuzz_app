import { query } from '../db/pool.js';
import { AppError } from '../middleware/errorHandler.js';
import { resolveMatch } from '../utils/matchResolver.js';
import {
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
} from '../utils/cricketMath.js';
import { simulatorWorker } from '../simulator/simulatorWorker.js';
import { eventBus } from '../services/eventBus.js';
import { socketServer } from '../websocket/socketServer.js';
import { mapDbBallToEvent } from '../websocket/replayManager.js';

async function buildMatchSummary(match) {
  let cycle = null;
  let inningsList = [];
  let currentInnings = null;
  let recentBalls = [];
  let battingStats = [];
  let bowlingStats = [];
  let partnerships = [];
  let previousCycles = [];

  if (match.current_cycle_id) {
    const { rows: cycleRows } = await query(
      'SELECT * FROM match_cycles WHERE id = $1',
      [match.current_cycle_id]
    );
    cycle = cycleRows[0] || null;

    const { rows: innRows } = await query(
      'SELECT * FROM innings WHERE cycle_id = $1 ORDER BY innings_number ASC',
      [match.current_cycle_id]
    );
    inningsList = innRows;
    currentInnings =
      innRows.find((i) => i.innings_number === cycle?.current_innings) ||
      innRows[innRows.length - 1] ||
      null;

    if (currentInnings) {
      const [batRes, bowlRes, partRes, ballRes] = await Promise.all([
        query(
          `SELECT * FROM player_innings_stats
           WHERE innings_id = $1 AND role_type = 'batting'
           ORDER BY batting_order ASC NULLS LAST, player_name ASC`,
          [currentInnings.id]
        ),
        query(
          `SELECT * FROM player_innings_stats
           WHERE innings_id = $1 AND role_type = 'bowling'
           ORDER BY wickets_taken DESC, runs_conceded ASC`,
          [currentInnings.id]
        ),
        query(
          `SELECT * FROM partnerships
           WHERE innings_id = $1
           ORDER BY wicket_number ASC`,
          [currentInnings.id]
        ),
        query(
          `SELECT b.*, ac.commentary AS ai_commentary_text, ac.status AS ai_commentary_status
           FROM balls b
           LEFT JOIN ai_commentary ac ON ac.ball_id = b.id
           WHERE b.match_id = $1 AND b.cycle_id = $2
           ORDER BY b.seq DESC
           LIMIT 30`,
          [match.id, match.current_cycle_id]
        ),
      ]);

      battingStats = batRes.rows;
      bowlingStats = bowlRes.rows;
      partnerships = partRes.rows;
      recentBalls = ballRes.rows.reverse().map((r) => ({
        ...mapDbBallToEvent(r, match.slug),
        commentary: r.ai_commentary_text || null,
        commentaryStatus: r.ai_commentary_status || 'pending',
      }));
    }
  }

  const { rows: prevRows } = await query(
    `SELECT id, cycle_number, status, target_runs, winner, result_summary, started_at, ended_at
     FROM match_cycles
     WHERE match_id = $1 AND status = 'completed'
     ORDER BY cycle_number DESC
     LIMIT 5`,
    [match.id]
  );
  previousCycles = prevRows;

  const totalRuns = currentInnings ? Number(currentInnings.total_runs) : 0;
  const legalBalls = currentInnings ? Number(currentInnings.legal_balls) : 0;
  const targetRuns = cycle?.target_runs != null ? Number(cycle.target_runs) : null;

  // Determine whether current over already has at least one delivery (for prediction lock)
  let currentOverHasStarted = false;
  const currentOverNumber = Math.floor(legalBalls / 6) + 1;
  if (currentInnings) {
    const { rows: startedRows } = await query(
      `SELECT 1 FROM balls WHERE innings_id = $1 AND over_number = $2 LIMIT 1`,
      [currentInnings.id, currentOverNumber]
    );
    currentOverHasStarted = startedRows.length > 0;
  }

  const nextPredictableOver = currentOverHasStarted
    ? Math.min(20, currentOverNumber + 1)
    : currentOverNumber;

  const currentOverBalls = currentInnings
    ? recentBalls.filter(
        (b) => b.innings === currentInnings.innings_number && b.over === currentOverNumber
      )
    : [];

  return {
    id: match.slug,
    uuid: match.id,
    slug: match.slug,
    teamA: match.team_a,
    teamB: match.team_b,
    format: match.format,
    status: match.status,
    category: match.category || 'International',
    seriesName: match.series_name || `${match.format} Series`,
    venue: match.venue || 'International Stadium',
    scheduledAt: match.scheduled_at || null,
    resultSummary: cycle?.result_summary || match.result_summary || null,
    lastSeq: Number(match.last_seq),
    cycle: cycle
      ? {
          id: cycle.id,
          cycleNumber: cycle.cycle_number,
          status: cycle.status,
          currentInnings: cycle.current_innings,
          targetRuns,
          winner: cycle.winner,
          resultSummary: cycle.result_summary,
          tossWinner: cycle.toss_winner || null,
          tossDecision: cycle.toss_decision || null,
          tossSummary: cycle.toss_summary || null,
        }
      : null,
    scoreboard: currentInnings
      ? {
          innings: currentInnings.innings_number,
          battingTeam: currentInnings.batting_team,
          bowlingTeam: currentInnings.bowling_team,
          totalRuns,
          wickets: Number(currentInnings.wickets),
          legalBalls,
          overs: formatOvers(legalBalls),
          runRate: calculateRunRate(totalRuns, legalBalls),
          targetRuns,
          requiredRunRate: calculateRequiredRunRate(targetRuns, totalRuns, legalBalls),
          striker: currentInnings.striker_name,
          nonStriker: currentInnings.non_striker_name,
          bowler: currentInnings.current_bowler_name,
          currentOverNumber,
          currentOverHasStarted,
          nextPredictableOver,
          predictionsLockedForCurrentOver: currentOverHasStarted,
          currentOverBalls,
          lastSixDeliveries: recentBalls.slice(-6),
        }
      : null,
    innings: inningsList.map((inn) => ({
      id: inn.id,
      inningsNumber: inn.innings_number,
      battingTeam: inn.batting_team,
      bowlingTeam: inn.bowling_team,
      totalRuns: inn.total_runs,
      wickets: inn.wickets,
      legalBalls: inn.legal_balls,
      overs: formatOvers(inn.legal_balls),
      runRate: calculateRunRate(inn.total_runs, inn.legal_balls),
      status: inn.status,
    })),
    battingStats,
    bowlingStats,
    partnerships,
    recentBalls,
    previousCycles,
    simulator: simulatorWorker.getStatus(),
    connectedFans: socketServer.getConnectedCount(match.slug),
  };
}

export async function listMatches(_req, res, next) {
  try {
    const { rows } = await query(
      `SELECT * FROM matches
       ORDER BY
         CASE
           WHEN slug = 'demo' THEN 0
           WHEN status = 'live' THEN 1
           WHEN status = 'completed' THEN 2
           ELSE 3
         END ASC,
         created_at ASC`
    );
    const matches = await Promise.all(rows.map((m) => buildMatchSummary(m)));
    return res.status(200).json({ matches });
  } catch (err) {
    return next(err);
  }
}

export async function getMatchDetail(req, res, next) {
  try {
    const match = await resolveMatch(req.params.id);
    const summary = await buildMatchSummary(match);
    return res.status(200).json({ match: summary });
  } catch (err) {
    return next(err);
  }
}

export async function getMatchBalls(req, res, next) {
  try {
    const match = await resolveMatch(req.params.id);
    const sinceRaw = req.query.since;
    const since =
      sinceRaw !== undefined && sinceRaw !== '' ? Number(sinceRaw) : 0;

    if (Number.isNaN(since) || since < 0) {
      throw new AppError('Invalid since query parameter', 400, 'VALIDATION_ERROR');
    }

    const limit = req.query.limit
      ? Math.min(5000, Math.max(1, Number(req.query.limit)))
      : 5000;

    const { rows } = await query(
      `SELECT b.*, ac.commentary AS ai_commentary_text, ac.status AS ai_commentary_status
       FROM balls b
       LEFT JOIN ai_commentary ac ON ac.ball_id = b.id
       WHERE b.match_id = $1 AND b.seq > $2
       ORDER BY b.seq ASC
       LIMIT $3`,
      [match.id, Math.floor(since), limit]
    );

    const balls = rows.map((row) => ({
      ...mapDbBallToEvent(row, match.slug),
      commentary: row.ai_commentary_text || null,
      commentaryStatus: row.ai_commentary_status || 'pending',
    }));

    return res.status(200).json({
      matchId: match.slug,
      since: Math.floor(since),
      lastSeq: Number(match.last_seq),
      balls,
    });
  } catch (err) {
    return next(err);
  }
}

export async function simulateControl(req, res, next) {
  try {
    const match = await resolveMatch(req.params.id);
    const action = (req.body?.action || 'step').toLowerCase();

    if (!['start', 'stop', 'restart', 'step'].includes(action)) {
      throw new AppError(
        'Action must be one of: start, stop, restart, step',
        400,
        'VALIDATION_ERROR'
      );
    }

    if (action === 'start') {
      const status = simulatorWorker.start();
      await eventBus.publish(match.slug, {
        type: 'match_state',
        matchId: match.slug,
        simulator: status,
        transition: { type: 'simulator_started' },
      });
      return res.status(200).json({ status, action });
    }

    if (action === 'stop') {
      const status = simulatorWorker.stop();
      await eventBus.publish(match.slug, {
        type: 'match_state',
        matchId: match.slug,
        simulator: status,
        transition: { type: 'simulator_stopped' },
      });
      return res.status(200).json({ status, action });
    }

    if (action === 'restart') {
      const status = await simulatorWorker.restart();
      return res.status(200).json({ status, action });
    }

    // action === 'step' -> generate one immediate delivery
    const result = await simulatorWorker.tick(match.slug);
    return res.status(200).json({
      action: 'step',
      status: simulatorWorker.getStatus(),
      ball: result?.ballEvent || null,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminOverview(_req, res, next) {
  try {
    const match = await resolveMatch('demo');
    const summary = await buildMatchSummary(match);

    const { rows: commentaryStatsRows } = await query(
      `SELECT status, COUNT(*)::int AS count
       FROM ai_commentary
       GROUP BY status`
    );

    const commentaryStats = { pending: 0, completed: 0, failed: 0 };
    for (const row of commentaryStatsRows) {
      commentaryStats[row.status] = row.count;
    }

    const { rows: userStatsRows } = await query(
      `SELECT role, COUNT(*)::int AS count FROM users GROUP BY role`
    );

    return res.status(200).json({
      match: summary,
      simulator: simulatorWorker.getStatus(),
      websocket: socketServer.getConnectedSummary(),
      commentaryStats,
      usersByRole: userStatsRows,
    });
  } catch (err) {
    return next(err);
  }
}
