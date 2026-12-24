import { getTeamRoster } from '../simulator/rosters.js';

export async function initializeInnings(client, {
  matchId,
  cycleId,
  inningsNumber,
  battingTeam,
  bowlingTeam,
}) {
  const battingRoster = getTeamRoster(battingTeam).batters;
  const bowlingRoster = getTeamRoster(bowlingTeam).bowlers;

  const striker = battingRoster[0];
  const nonStriker = battingRoster[1];
  const bowler = bowlingRoster[0];

  const { rows: inningsRows } = await client.query(
    `INSERT INTO innings (
      match_id, cycle_id, innings_number, batting_team, bowling_team,
      total_runs, wickets, legal_balls,
      striker_name, non_striker_name, current_bowler_name, last_bowler_name,
      next_batter_index, status
    ) VALUES ($1, $2, $3, $4, $5, 0, 0, 0, $6, $7, $8, NULL, 2, 'live')
    RETURNING *`,
    [matchId, cycleId, inningsNumber, battingTeam, bowlingTeam, striker, nonStriker, bowler]
  );

  const innings = inningsRows[0];

  // Seed opening batters & opening bowler in player_innings_stats
  await client.query(
    `INSERT INTO player_innings_stats (innings_id, player_name, team, role_type, batting_order)
     VALUES ($1, $2, $3, 'batting', 1), ($1, $4, $3, 'batting', 2)
     ON CONFLICT (innings_id, player_name, role_type) DO NOTHING`,
    [innings.id, striker, battingTeam, nonStriker]
  );

  await client.query(
    `INSERT INTO player_innings_stats (innings_id, player_name, team, role_type)
     VALUES ($1, $2, $3, 'bowling')
     ON CONFLICT (innings_id, player_name, role_type) DO NOTHING`,
    [innings.id, bowler, bowlingTeam]
  );

  await client.query(
    `INSERT INTO partnerships (innings_id, wicket_number, batter_1, batter_2, runs, balls, is_active)
     VALUES ($1, 1, $2, $3, 0, 0, TRUE)
     ON CONFLICT (innings_id, wicket_number) DO NOTHING`,
    [innings.id, striker, nonStriker]
  );

  return innings;
}

export async function createNewMatchCycle(client, match) {
  const { rows: maxRows } = await client.query(
    'SELECT COALESCE(MAX(cycle_number), 0) AS max_cycle FROM match_cycles WHERE match_id = $1',
    [match.id]
  );
  const nextCycleNumber = Number(maxRows[0].max_cycle) + 1;

  // Flip coin cleanly on each cycle for toss winner and bat/bowl decision
  const tossWinner = Math.random() < 0.5 ? match.team_a : match.team_b;
  const tossDecision = Math.random() < 0.5 ? 'bat' : 'bowl';
  const otherTeam = tossWinner === match.team_a ? match.team_b : match.team_a;
  const battingTeam = tossDecision === 'bat' ? tossWinner : otherTeam;
  const bowlingTeam = tossDecision === 'bat' ? otherTeam : tossWinner;
  const tossSummary = `${tossWinner} won the toss and opted to ${tossDecision}`;

  const { rows: cycleRows } = await client.query(
    `INSERT INTO match_cycles (
      match_id, cycle_number, status, current_innings, toss_winner, toss_decision, toss_summary
    )
     VALUES ($1, $2, 'live', 1, $3, $4, $5)
     RETURNING *`,
    [match.id, nextCycleNumber, tossWinner, tossDecision, tossSummary]
  );
  const cycle = cycleRows[0];

  const innings = await initializeInnings(client, {
    matchId: match.id,
    cycleId: cycle.id,
    inningsNumber: 1,
    battingTeam,
    bowlingTeam,
  });

  await client.query(
    `UPDATE matches
     SET status = 'live', current_innings = 1, current_cycle_id = $1, result_summary = NULL, updated_at = NOW()
     WHERE id = $2`,
    [cycle.id, match.id]
  );

  return { cycle, innings };
}
