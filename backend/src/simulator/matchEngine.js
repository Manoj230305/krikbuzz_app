import { withTransaction } from '../db/pool.js';
import { getTeamRoster } from './rosters.js';
import { generateWeightedDelivery } from './ballGenerator.js';
import { createNewMatchCycle, initializeInnings } from '../services/matchInitService.js';
import {
  calculateRequiredRunRate,
  calculateRunRate,
  formatOvers,
} from '../utils/cricketMath.js';

function pickNextBowler(bowlingTeam, currentBowler) {
  const bowlers = getTeamRoster(bowlingTeam).bowlers;
  const candidates = bowlers.filter((b) => b !== currentBowler);
  if (candidates.length === 0) return currentBowler;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function processDelivery(matchSlugOrId, customOutcome = null) {
  return withTransaction(async (client) => {
    // 1. Lock match row for atomic sequence allocation and state consistency
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      matchSlugOrId
    );
    const { rows: matchRows } = await client.query(
      isUuid
        ? 'SELECT * FROM matches WHERE id = $1 FOR UPDATE'
        : 'SELECT * FROM matches WHERE slug = $1 FOR UPDATE',
      [matchSlugOrId]
    );
    if (matchRows.length === 0) {
      throw new Error(`Match ${matchSlugOrId} not found`);
    }
    let match = matchRows[0];

    if (!match.current_cycle_id) {
      const created = await createNewMatchCycle(client, match);
      match.current_cycle_id = created.cycle.id;
      match.current_innings = 1;
    }

    // 2. Load active cycle & live innings
    const { rows: cycleRows } = await client.query(
      'SELECT * FROM match_cycles WHERE id = $1 FOR UPDATE',
      [match.current_cycle_id]
    );
    let cycle = cycleRows[0];

    if (!cycle || cycle.status === 'completed') {
      const created = await createNewMatchCycle(client, match);
      cycle = created.cycle;
    }

    const { rows: inningsRows } = await client.query(
      `SELECT * FROM innings
       WHERE cycle_id = $1 AND innings_number = $2
       FOR UPDATE`,
      [cycle.id, cycle.current_innings]
    );
    let innings = inningsRows[0];

    if (!innings || innings.status === 'completed' || innings.wickets >= 10 || innings.legal_balls >= 120) {
      // Defensive recovery if state ever ended without transitioning
      const created = await createNewMatchCycle(client, match);
      cycle = created.cycle;
      innings = created.innings;
    }

    // 3. Allocate monotonic sequence number atomically
    const { rows: seqRows } = await client.query(
      `UPDATE matches
       SET last_seq = last_seq + 1, updated_at = NOW()
       WHERE id = $1
       RETURNING last_seq`,
      [match.id]
    );
    const seq = Number(seqRows[0].last_seq);

    // 4. Generate or apply delivery outcome
    const outcome = customOutcome || generateWeightedDelivery();

    const currentOverNumber = Math.floor(innings.legal_balls / 6) + 1;
    const currentBallNumber = (innings.legal_balls % 6) + 1;
    const batter = innings.striker_name;
    let nonStriker = innings.non_striker_name;
    const bowler = innings.current_bowler_name;

    const newLegalBalls = outcome.isLegal ? innings.legal_balls + 1 : innings.legal_balls;
    const newTotalRuns = innings.total_runs + outcome.totalRuns;
    const newWickets = outcome.isWicket ? innings.wickets + 1 : innings.wickets;

    // 5. Persist ball record
    const { rows: ballRows } = await client.query(
      `INSERT INTO balls (
        match_id, cycle_id, innings_id, seq, innings_number,
        over_number, ball_number, batter, bowler,
        bat_runs, extras, total_runs, extra_type,
        is_legal, is_wicket, wicket_type
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *`,
      [
        match.id,
        cycle.id,
        innings.id,
        seq,
        innings.innings_number,
        currentOverNumber,
        currentBallNumber,
        batter,
        bowler,
        outcome.batRuns,
        outcome.extras,
        outcome.totalRuns,
        outcome.extraType,
        outcome.isLegal,
        outcome.isWicket,
        outcome.wicketType,
      ]
    );
    const ball = ballRows[0];

    // 6. Queue pending AI commentary row
    await client.query(
      `INSERT INTO ai_commentary (ball_id, status)
       VALUES ($1, 'pending')`,
      [ball.id]
    );

    // 7. Update batter stats (wides do not count as balls faced)
    const batterBallIncrement = outcome.extraType === 'wide' ? 0 : 1;
    await client.query(
      `INSERT INTO player_innings_stats (innings_id, player_name, team, role_type, runs, balls_faced, fours, sixes, is_out, dismissal_type)
       VALUES ($1, $2, $3, 'batting', $4, $5, $6, $7, $8, $9)
       ON CONFLICT (innings_id, player_name, role_type)
       DO UPDATE SET
         runs = player_innings_stats.runs + EXCLUDED.runs,
         balls_faced = player_innings_stats.balls_faced + EXCLUDED.balls_faced,
         fours = player_innings_stats.fours + EXCLUDED.fours,
         sixes = player_innings_stats.sixes + EXCLUDED.sixes,
         is_out = player_innings_stats.is_out OR EXCLUDED.is_out,
         dismissal_type = COALESCE(EXCLUDED.dismissal_type, player_innings_stats.dismissal_type)`,
      [
        innings.id,
        batter,
        innings.batting_team,
        outcome.batRuns,
        batterBallIncrement,
        outcome.batRuns === 4 ? 1 : 0,
        outcome.batRuns === 6 ? 1 : 0,
        outcome.isWicket,
        outcome.wicketType,
      ]
    );

    // 8. Update bowler stats
    await client.query(
      `INSERT INTO player_innings_stats (innings_id, player_name, team, role_type, legal_balls_bowled, runs_conceded, wickets_taken)
       VALUES ($1, $2, $3, 'bowling', $4, $5, $6)
       ON CONFLICT (innings_id, player_name, role_type)
       DO UPDATE SET
         legal_balls_bowled = player_innings_stats.legal_balls_bowled + EXCLUDED.legal_balls_bowled,
         runs_conceded = player_innings_stats.runs_conceded + EXCLUDED.runs_conceded,
         wickets_taken = player_innings_stats.wickets_taken + EXCLUDED.wickets_taken`,
      [
        innings.id,
        bowler,
        innings.bowling_team,
        outcome.isLegal ? 1 : 0,
        outcome.totalRuns,
        outcome.isWicket && outcome.wicketType !== 'run out' ? 1 : 0,
      ]
    );

    // 9. Update partnership & handle wicket / strike rotation / over completion
    await client.query(
      `UPDATE partnerships
       SET runs = runs + $1, balls = balls + $2
       WHERE innings_id = $3 AND is_active = TRUE`,
      [outcome.totalRuns, batterBallIncrement, innings.id]
    );

    let nextStriker = batter;
    let nextNonStriker = nonStriker;
    let nextBatterIndex = innings.next_batter_index;

    if (outcome.isWicket) {
      await client.query(
        `UPDATE partnerships SET is_active = FALSE WHERE innings_id = $1 AND is_active = TRUE`,
        [innings.id]
      );

      if (newWickets < 10) {
        const roster = getTeamRoster(innings.batting_team).batters;
        const incomingBatter =
          roster[nextBatterIndex] || `${innings.batting_team} Batter ${nextBatterIndex + 1}`;
        nextBatterIndex += 1;
        nextStriker = incomingBatter;

        await client.query(
          `INSERT INTO player_innings_stats (innings_id, player_name, team, role_type, batting_order)
           VALUES ($1, $2, $3, 'batting', $4)
           ON CONFLICT (innings_id, player_name, role_type) DO NOTHING`,
          [innings.id, incomingBatter, innings.batting_team, nextBatterIndex]
        );

        await client.query(
          `INSERT INTO partnerships (innings_id, wicket_number, batter_1, batter_2, runs, balls, is_active)
           VALUES ($1, $2, $3, $4, 0, 0, TRUE)
           ON CONFLICT (innings_id, wicket_number) DO NOTHING`,
          [innings.id, newWickets + 1, nextStriker, nextNonStriker]
        );
      }
    } else if (outcome.batRuns % 2 === 1) {
      // Odd runs off the bat rotate strike
      [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
    }

    const isOverCompleted = outcome.isLegal && newLegalBalls > 0 && newLegalBalls % 6 === 0;
    let nextBowler = bowler;
    let lastBowler = innings.last_bowler_name;

    if (isOverCompleted) {
      // End of over swaps strike and changes bowler
      [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
      lastBowler = bowler;
      nextBowler = pickNextBowler(innings.bowling_team, bowler);
    }

    // 10. Check innings completion conditions
    const chasedTarget =
      innings.innings_number === 2 && cycle.target_runs != null && newTotalRuns >= cycle.target_runs;
    const isInningsCompleted = newWickets >= 10 || newLegalBalls >= 120 || chasedTarget;

    await client.query(
      `UPDATE innings
       SET total_runs = $1,
           wickets = $2,
           legal_balls = $3,
           striker_name = $4,
           non_striker_name = $5,
           current_bowler_name = $6,
           last_bowler_name = $7,
           next_batter_index = $8,
           status = $9
       WHERE id = $10`,
      [
        newTotalRuns,
        newWickets,
        newLegalBalls,
        nextStriker,
        nextNonStriker,
        nextBowler,
        lastBowler,
        nextBatterIndex,
        isInningsCompleted ? 'completed' : 'live',
        innings.id,
      ]
    );

    let cycleTransition = null;

    if (isInningsCompleted) {
      if (innings.innings_number === 1) {
        const targetRuns = newTotalRuns + 1;
        await client.query(
          `UPDATE match_cycles
           SET target_runs = $1, current_innings = 2
           WHERE id = $2`,
          [targetRuns, cycle.id]
        );
        await client.query(
          `UPDATE matches
           SET current_innings = 2, updated_at = NOW()
           WHERE id = $1`,
          [match.id]
        );
        const secondInnings = await initializeInnings(client, {
          matchId: match.id,
          cycleId: cycle.id,
          inningsNumber: 2,
          battingTeam: innings.bowling_team,
          bowlingTeam: innings.batting_team,
        });
        cycleTransition = {
          type: 'innings_change',
          completedInnings: 1,
          targetRuns,
          newInningsId: secondInnings.id,
        };
      } else {
        // Match completed -> compute result and mark match completed so final scorecard & result remain visible
        let winner = 'Tie';
        let resultSummary = 'Match tied!';
        const target = cycle.target_runs || 1;
        if (newTotalRuns >= target) {
          winner = innings.batting_team;
          resultSummary = `${winner} won by ${10 - newWickets} wickets`;
        } else if (newTotalRuns < target - 1) {
          winner = innings.bowling_team;
          resultSummary = `${winner} won by ${target - 1 - newTotalRuns} runs`;
        }

        await client.query(
          `UPDATE match_cycles
           SET status = 'completed', winner = $1, result_summary = $2, ended_at = NOW()
           WHERE id = $3`,
          [winner, resultSummary, cycle.id]
        );

        await client.query(
          `UPDATE matches
           SET status = 'completed', result_summary = $1, updated_at = NOW()
           WHERE id = $2`,
          [resultSummary, match.id]
        );

        cycleTransition = {
          type: 'match_completed',
          winner,
          resultSummary,
          cycleNumber: cycle.cycle_number,
        };
      }
    }

    const ballEvent = {
      type: 'ball',
      seq,
      matchId: match.slug,
      matchUuid: match.id,
      cycleId: cycle.id,
      cycleNumber: cycle.cycle_number,
      ballId: ball.id,
      innings: innings.innings_number,
      over: currentOverNumber,
      ball: currentBallNumber,
      batter,
      bowler,
      batRuns: outcome.batRuns,
      extras: outcome.extras,
      runs: outcome.totalRuns,
      extraType: outcome.extraType,
      isLegal: outcome.isLegal,
      wicket: outcome.isWicket,
      wicketType: outcome.wicketType,
      createdAt: ball.created_at,
      scoreboard: {
        battingTeam: innings.batting_team,
        bowlingTeam: innings.bowling_team,
        totalRuns: newTotalRuns,
        wickets: newWickets,
        legalBalls: newLegalBalls,
        overs: formatOvers(newLegalBalls),
        runRate: calculateRunRate(newTotalRuns, newLegalBalls),
        targetRuns: cycle.target_runs,
        requiredRunRate: calculateRequiredRunRate(
          cycle.target_runs,
          newTotalRuns,
          newLegalBalls
        ),
        striker: nextStriker,
        nonStriker: nextNonStriker,
        bowler: nextBowler,
      },
      isOverCompleted,
      cycleTransition,
    };

    return {
      ball,
      ballEvent,
      inningsId: innings.id,
      cycleId: cycle.id,
      matchId: match.id,
      matchSlug: match.slug,
      inningsNumber: innings.innings_number,
      overNumber: currentOverNumber,
      isOverCompleted,
      isInningsCompleted,
      cycleTransition,
    };
  });
}
