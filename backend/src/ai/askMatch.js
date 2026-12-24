import { query } from '../db/pool.js';
import { TEAM_ROSTERS } from '../simulator/rosters.js';
import { calculateRequiredRunRate, calculateRunRate, formatOvers } from '../utils/cricketMath.js';
import { generateGeminiText, isGeminiConfigured } from './geminiClient.js';

export const NO_VERIFIED_DATA_MESSAGE =
  "I don't have enough verified match data to answer that question yet.";

const SUPPORTED_INTENTS = [
  'top_scorer',
  'top_bowler',
  'player_stats',
  'team_score',
  'wickets_fallen',
  'run_rate',
  'current_batters',
  'current_bowler',
  'last_over',
  'highest_partnership',
  'match_status',
  'unsupported',
];

const PLAYER_SEARCH_TOKENS = Array.from(
  new Set(
    Object.values(TEAM_ROSTERS)
      .flatMap((team) => [...team.batters, ...team.bowlers])
      .flatMap((fullName) => {
        const parts = fullName.toLowerCase().split(/\s+/);
        return [fullName.toLowerCase(), ...parts.filter((p) => p.length >= 4 && p !== 'david' && p !== 'smith')];
      })
  )
).concat(['sky', 'surya', 'tim david', 'david warner']);

const OFF_TOPIC_PATTERN =
  /(next year|tomorrow|stock market|share price|bitcoin|crypto|weather|forecast|rain tomorrow|election|president|prime minister|movie|fifa|nba|champions league|2027|2028|2029|2030|ipl winner next|who will win next|lottery|horoscope)/i;

function extractPlayerToken(question) {
  const q = question.toLowerCase();
  // Sort longest tokens first so "tim david" matches before shorter fragments
  const sorted = [...PLAYER_SEARCH_TOKENS].sort((a, b) => b.length - a.length);
  for (const token of sorted) {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(q)) {
      if (token === 'sky' || token === 'surya') return 'Suryakumar';
      return token;
    }
  }
  return null;
}

export function classifyQuestionHeuristic(question) {
  const q = question.toLowerCase().trim();

  if (!q || OFF_TOPIC_PATTERN.test(q)) {
    return 'unsupported';
  }

  if (
    /(top scorer|highest run|most runs|leading scorer|best batter|best batsman|who has scored the most|highest score|most sixes|most fours|who hit.*(six|four)|strike rate)/.test(
      q
    )
  ) {
    return 'top_scorer';
  }

  if (
    /(top bowler|best bowler|most wickets|leading wicket|wicket taker|highest wicket|best bowling|bowling figure|most economical|economy rate|who took.*wicket)/.test(
      q
    )
  ) {
    return 'top_bowler';
  }

  if (/(highest partnership|best partnership|biggest partnership|current partnership|partnership)/.test(q)) {
    return 'highest_partnership';
  }

  if (/(last over|previous over|recent over|what happened in the.*over|last ball|recent ball|latest delivery|current over)/.test(q)) {
    return 'last_over';
  }

  if (
    /(who is batting|currently batting|current batter|current batsmen|on strike|crease|batting now|who are batting|batsmen|openers|who is playing at)/.test(
      q
    )
  ) {
    return 'current_batters';
  }

  if (/(who is bowling|current bowler|bowling now|who is the bowler)/.test(q)) {
    return 'current_bowler';
  }

  if (/(run rate|crr|rrr|required rate|scoring rate|projected score)/.test(q)) {
    return 'run_rate';
  }

  if (/(how many wickets|wickets fallen|wickets down|wickets lost|who got out|who is out|dismissal|fall of wicket)/.test(q)) {
    return 'wickets_fallen';
  }

  // Specific player stats lookup (e.g., "How did Kohli play?", "Virat Kohli score", "Bumrah wickets")
  if (extractPlayerToken(q)) {
    return 'player_stats';
  }

  if (
    /(how many runs|score|target|extras|wide|no.?ball|runs needed|how much.*win|chasing|first innings|1st innings|second innings|2nd innings|total runs|india scored|australia scored)/.test(
      q
    )
  ) {
    return 'team_score';
  }

  if (
    /(toss|won the toss|opted to|elected to|match|status|summary|overview|scorecard|result|who won|who is winning|winner|leading|ahead|venue|where|stadium|ground|series|format|t20|overs|balls left|balls remaining|teams|playing|squad|lineup|xi|india|australia|history|previous)/.test(
      q
    )
  ) {
    return 'match_status';
  }

  return 'unsupported';
}

export async function classifyQuestion(question) {
  if (OFF_TOPIC_PATTERN.test(question)) {
    return 'unsupported';
  }

  const heuristic = classifyQuestionHeuristic(question);
  if (heuristic !== 'unsupported') {
    return heuristic;
  }

  if (!isGeminiConfigured()) {
    return 'unsupported';
  }

  try {
    const raw = await generateGeminiText({
      systemInstruction: `Classify the cricket user question into EXACTLY one of these labels: ${SUPPORTED_INTENTS.join(', ')}.
Use 'match_status' for general questions about the current/completed match, venue, result, teams, overs remaining, or scorecard.
Use 'unsupported' ONLY for questions unrelated to this cricket match (e.g. future tournaments next year, weather, politics, stock market, general trivia).
Return only the single label.`,
      prompt: question,
      timeoutMs: 4000,
      temperature: 0,
    });
    const normalized = raw.trim().toLowerCase().replace(/[^a-z_]/g, '');
    return SUPPORTED_INTENTS.includes(normalized) ? normalized : 'unsupported';
  } catch {
    return 'unsupported';
  }
}

async function getActiveMatchContext(matchId) {
  const { rows: matchRows } = await query('SELECT * FROM matches WHERE id = $1', [matchId]);
  const match = matchRows[0];
  if (!match || !match.current_cycle_id) return null;

  const { rows: cycleRows } = await query(
    'SELECT * FROM match_cycles WHERE id = $1',
    [match.current_cycle_id]
  );
  const cycle = cycleRows[0];
  if (!cycle) return null;

  const { rows: inningsRows } = await query(
    `SELECT * FROM innings
     WHERE cycle_id = $1
     ORDER BY innings_number ASC`,
    [cycle.id]
  );
  const currentInnings =
    inningsRows.find((i) => i.innings_number === cycle.current_innings) ||
    inningsRows[inningsRows.length - 1];

  return { match, cycle, allInnings: inningsRows, currentInnings };
}

export async function fetchVerifiedFacts(matchId, intent, question) {
  const ctx = await getActiveMatchContext(matchId);
  if (!ctx || !ctx.currentInnings) {
    return null;
  }

  const { match, cycle, allInnings, currentInnings } = ctx;
  const qLower = question.toLowerCase();

  switch (intent) {
    case 'top_scorer': {
      const { rows } = await query(
        `SELECT p.player_name, p.team, p.runs, p.balls_faced, p.fours, p.sixes, p.is_out, i.innings_number
         FROM player_innings_stats p
         JOIN innings i ON i.id = p.innings_id
         WHERE i.cycle_id = $1 AND p.role_type = 'batting' AND (p.runs > 0 OR p.balls_faced > 0)
         ORDER BY p.runs DESC, p.sixes DESC, p.balls_faced ASC
         LIMIT 5`,
        [cycle.id]
      );
      if (rows.length === 0) {
        if (currentInnings.legal_balls === 0 && currentInnings.total_runs === 0) {
          return {
            intent,
            match: `${match.team_a} vs ${match.team_b}`,
            notStartedYet: true,
            striker: currentInnings.striker_name,
            nonStriker: currentInnings.non_striker_name,
            topScorers: [],
          };
        }
        return null;
      }
      return { intent, match: `${match.team_a} vs ${match.team_b}`, topScorers: rows };
    }

    case 'top_bowler': {
      const { rows } = await query(
        `SELECT p.player_name, p.team, p.legal_balls_bowled, p.runs_conceded, p.wickets_taken, i.innings_number
         FROM player_innings_stats p
         JOIN innings i ON i.id = p.innings_id
         WHERE i.cycle_id = $1 AND p.role_type = 'bowling' AND (p.legal_balls_bowled > 0 OR p.wickets_taken > 0)
         ORDER BY p.wickets_taken DESC, p.runs_conceded ASC, p.legal_balls_bowled DESC
         LIMIT 5`,
        [cycle.id]
      );
      const formatted = rows.map((r) => ({
        ...r,
        overs: formatOvers(r.legal_balls_bowled),
        economy:
          r.legal_balls_bowled > 0
            ? Number(((r.runs_conceded / r.legal_balls_bowled) * 6).toFixed(2))
            : 0,
      }));
      return {
        intent,
        match: `${match.team_a} vs ${match.team_b}`,
        currentBowler: currentInnings.current_bowler_name,
        topBowlers: formatted,
      };
    }

    case 'player_stats': {
      const token = extractPlayerToken(qLower);
      if (!token) return null;
      const { rows } = await query(
        `SELECT p.player_name, p.team, p.role_type, p.runs, p.balls_faced, p.fours, p.sixes, p.is_out, p.dismissal_type,
                p.legal_balls_bowled, p.runs_conceded, p.wickets_taken, i.innings_number
         FROM player_innings_stats p
         JOIN innings i ON i.id = p.innings_id
         WHERE i.cycle_id = $1 AND LOWER(p.player_name) LIKE $2
         ORDER BY i.innings_number ASC, p.role_type ASC`,
        [cycle.id, `%${token.toLowerCase()}%`]
      );
      return {
        intent,
        match: `${match.team_a} vs ${match.team_b}`,
        playerQuery: token,
        found: rows.length > 0,
        entries: rows.map((r) => ({
          ...r,
          oversBowled: formatOvers(r.legal_balls_bowled || 0),
          strikeRate:
            r.balls_faced > 0 ? Number(((r.runs / r.balls_faced) * 100).toFixed(1)) : 0,
        })),
      };
    }

    case 'team_score': {
      const targetTeam = qLower.includes(match.team_a.toLowerCase())
        ? match.team_a
        : qLower.includes(match.team_b.toLowerCase())
          ? match.team_b
          : null;

      const requestedInningsNum = /(1st|first)\s+innings/.test(qLower)
        ? 1
        : /(2nd|second)\s+innings/.test(qLower)
          ? 2
          : null;

      const matchedInnings = requestedInningsNum
        ? allInnings.find((i) => i.innings_number === requestedInningsNum)
        : targetTeam
          ? allInnings.find((i) => i.batting_team.toLowerCase() === targetTeam.toLowerCase())
          : currentInnings;

      const { rows: extraRows } = await query(
        `SELECT
           COALESCE(SUM(extras), 0)::int AS total_extras,
           COUNT(*) FILTER (WHERE extra_type = 'wide')::int AS wides,
           COUNT(*) FILTER (WHERE extra_type = 'noball')::int AS noballs
         FROM balls
         WHERE cycle_id = $1`,
        [cycle.id]
      );

      if (!matchedInnings) {
        return {
          intent,
          note: `${targetTeam || `Innings ${requestedInningsNum}`} has not batted yet in the current match cycle.`,
          currentInnings: {
            inningsNumber: currentInnings.innings_number,
            battingTeam: currentInnings.batting_team,
            runs: currentInnings.total_runs,
            wickets: currentInnings.wickets,
            overs: formatOvers(currentInnings.legal_balls),
          },
          targetRuns: cycle.target_runs,
          extras: extraRows[0] || { total_extras: 0, wides: 0, noballs: 0 },
        };
      }

      return {
        intent,
        matchStatus: match.status,
        resultSummary: cycle.result_summary || match.result_summary || null,
        inningsNumber: matchedInnings.innings_number,
        battingTeam: matchedInnings.batting_team,
        totalRuns: matchedInnings.total_runs,
        wickets: matchedInnings.wickets,
        overs: formatOvers(matchedInnings.legal_balls),
        targetRuns: cycle.target_runs,
        runsNeeded:
          cycle.target_runs != null && currentInnings.innings_number === 2
            ? Math.max(0, cycle.target_runs - currentInnings.total_runs)
            : null,
        ballsRemaining: Math.max(0, 120 - matchedInnings.legal_balls),
        extras: extraRows[0] || { total_extras: 0, wides: 0, noballs: 0 },
        allInnings: allInnings.map((inn) => ({
          inningsNumber: inn.innings_number,
          battingTeam: inn.batting_team,
          score: `${inn.total_runs}/${inn.wickets}`,
          overs: formatOvers(inn.legal_balls),
          status: inn.status,
        })),
      };
    }

    case 'wickets_fallen': {
      const { rows: dismissed } = await query(
        `SELECT player_name, runs, balls_faced, dismissal_type
         FROM player_innings_stats
         WHERE innings_id = $1 AND role_type = 'batting' AND is_out = TRUE
         ORDER BY batting_order ASC`,
        [currentInnings.id]
      );
      return {
        intent,
        inningsNumber: currentInnings.innings_number,
        battingTeam: currentInnings.batting_team,
        wicketsFallen: currentInnings.wickets,
        overs: formatOvers(currentInnings.legal_balls),
        dismissedBatters: dismissed,
      };
    }

    case 'run_rate': {
      const crr = calculateRunRate(currentInnings.total_runs, currentInnings.legal_balls);
      return {
        intent,
        inningsNumber: currentInnings.innings_number,
        battingTeam: currentInnings.batting_team,
        totalRuns: currentInnings.total_runs,
        overs: formatOvers(currentInnings.legal_balls),
        currentRunRate: crr,
        projected20OverScore:
          currentInnings.innings_number === 1 && currentInnings.legal_balls > 0
            ? Math.round(crr * 20)
            : null,
        targetRuns: cycle.target_runs,
        requiredRunRate: calculateRequiredRunRate(
          cycle.target_runs,
          currentInnings.total_runs,
          currentInnings.legal_balls
        ),
      };
    }

    case 'current_batters': {
      const { rows } = await query(
        `SELECT player_name, runs, balls_faced, fours, sixes
         FROM player_innings_stats
         WHERE innings_id = $1 AND role_type = 'batting' AND player_name IN ($2, $3)`,
        [currentInnings.id, currentInnings.striker_name, currentInnings.non_striker_name]
      );
      return {
        intent,
        battingTeam: currentInnings.batting_team,
        striker: currentInnings.striker_name,
        nonStriker: currentInnings.non_striker_name,
        stats: rows,
      };
    }

    case 'current_bowler': {
      const { rows } = await query(
        `SELECT player_name, legal_balls_bowled, runs_conceded, wickets_taken
         FROM player_innings_stats
         WHERE innings_id = $1 AND role_type = 'bowling' AND player_name = $2`,
        [currentInnings.id, currentInnings.current_bowler_name]
      );
      const stat = rows[0];
      return {
        intent,
        bowlingTeam: currentInnings.bowling_team,
        bowler: currentInnings.current_bowler_name,
        overs: stat ? formatOvers(stat.legal_balls_bowled) : '0.0',
        runsConceded: stat ? stat.runs_conceded : 0,
        wicketsTaken: stat ? stat.wickets_taken : 0,
      };
    }

    case 'last_over': {
      const { rows: maxOverRows } = await query(
        `SELECT MAX(over_number) AS max_over FROM balls WHERE innings_id = $1`,
        [currentInnings.id]
      );
      const latestOver = maxOverRows[0]?.max_over;
      if (!latestOver) return null;

      // Prefer most recent completed over if current over has started and previous exists
      const completedOvers = Math.floor(currentInnings.legal_balls / 6);
      const targetOver =
        currentInnings.legal_balls % 6 > 0 && completedOvers >= 1 && !qLower.includes('current over')
          ? completedOvers
          : Number(latestOver);

      const { rows: overBalls } = await query(
        `SELECT over_number, ball_number, batter, bowler, bat_runs, extras, total_runs, extra_type, is_wicket, wicket_type
         FROM balls
         WHERE innings_id = $1 AND over_number = $2
         ORDER BY seq ASC`,
        [currentInnings.id, targetOver]
      );
      if (overBalls.length === 0) return null;
      const totalOverRuns = overBalls.reduce((sum, b) => sum + Number(b.total_runs), 0);
      const wicketsInOver = overBalls.filter((b) => b.is_wicket).length;
      return {
        intent,
        inningsNumber: currentInnings.innings_number,
        overNumber: targetOver,
        totalRunsInOver: totalOverRuns,
        wicketsInOver,
        deliveries: overBalls,
      };
    }

    case 'highest_partnership': {
      const { rows } = await query(
        `SELECT p.wicket_number, p.batter_1, p.batter_2, p.runs, p.balls, p.is_active, i.innings_number, i.batting_team
         FROM partnerships p
         JOIN innings i ON i.id = p.innings_id
         WHERE i.cycle_id = $1 AND (p.runs > 0 OR p.balls > 0)
         ORDER BY p.runs DESC, p.balls ASC
         LIMIT 1`,
        [cycle.id]
      );
      if (rows.length === 0) {
        if (currentInnings.legal_balls === 0 && currentInnings.total_runs === 0) {
          return {
            intent,
            notStartedYet: true,
            highestPartnership: {
              wicket_number: 1,
              batter_1: currentInnings.striker_name,
              batter_2: currentInnings.non_striker_name,
              runs: 0,
              balls: 0,
              is_active: true,
              batting_team: currentInnings.batting_team,
            },
          };
        }
        return null;
      }
      return { intent, highestPartnership: rows[0] };
    }

    case 'match_status': {
      const [batRes, bowlRes, prevCyclesRes] = await Promise.all([
        query(
          `SELECT p.player_name, p.team, p.runs, p.balls_faced, p.fours, p.sixes, p.is_out, i.innings_number
           FROM player_innings_stats p
           JOIN innings i ON i.id = p.innings_id
           WHERE i.cycle_id = $1 AND p.role_type = 'batting'
           ORDER BY p.runs DESC, p.balls_faced ASC
           LIMIT 5`,
          [cycle.id]
        ),
        query(
          `SELECT p.player_name, p.team, p.legal_balls_bowled, p.runs_conceded, p.wickets_taken, i.innings_number
           FROM player_innings_stats p
           JOIN innings i ON i.id = p.innings_id
           WHERE i.cycle_id = $1 AND p.role_type = 'bowling'
           ORDER BY p.wickets_taken DESC, p.runs_conceded ASC
           LIMIT 5`,
          [cycle.id]
        ),
        query(
          `SELECT cycle_number, winner, result_summary
           FROM match_cycles
           WHERE match_id = $1 AND status = 'completed'
           ORDER BY cycle_number DESC
           LIMIT 3`,
          [match.id]
        ),
      ]);

      return {
        intent,
        match: `${match.team_a} vs ${match.team_b}`,
        format: match.format,
        seriesName: match.series_name || `${match.format} Series`,
        venue: match.venue || 'Melbourne Cricket Ground',
        status: match.status,
        tossWinner: cycle.toss_winner || null,
        tossDecision: cycle.toss_decision || null,
        tossSummary: cycle.toss_summary || null,
        winner: cycle.winner || null,
        resultSummary: cycle.result_summary || match.result_summary || null,
        cycleNumber: cycle.cycle_number,
        inningsNumber: currentInnings.innings_number,
        battingTeam: currentInnings.batting_team,
        bowlingTeam: currentInnings.bowling_team,
        score: `${currentInnings.total_runs}/${currentInnings.wickets}`,
        overs: formatOvers(currentInnings.legal_balls),
        ballsRemainingInInnings: Math.max(0, 120 - currentInnings.legal_balls),
        currentRunRate: calculateRunRate(currentInnings.total_runs, currentInnings.legal_balls),
        targetRuns: cycle.target_runs,
        requiredRunRate: calculateRequiredRunRate(
          cycle.target_runs,
          currentInnings.total_runs,
          currentInnings.legal_balls
        ),
        striker: currentInnings.striker_name,
        nonStriker: currentInnings.non_striker_name,
        currentBowler: currentInnings.current_bowler_name,
        inningsBreakdown: allInnings.map((inn) => ({
          inningsNumber: inn.innings_number,
          battingTeam: inn.batting_team,
          score: `${inn.total_runs}/${inn.wickets}`,
          overs: formatOvers(inn.legal_balls),
          status: inn.status,
        })),
        topBatters: batRes.rows,
        topBowlers: bowlRes.rows.map((r) => ({
          ...r,
          overs: formatOvers(r.legal_balls_bowled),
        })),
        previousCycles: prevCyclesRes.rows,
      };
    }

    default:
      return null;
  }
}

function formatFallbackAnswer(facts) {
  switch (facts.intent) {
    case 'top_scorer': {
      if (facts.notStartedYet) {
        return `The match has not started scoring yet (0/0). Openers ${facts.striker} and ${facts.nonStriker} are at the crease.`;
      }
      const top = facts.topScorers[0];
      return `${top.player_name} (${top.team}) is currently the top scorer with ${top.runs} runs off ${top.balls_faced} balls (${top.fours} fours, ${top.sixes} sixes).`;
    }
    case 'top_bowler': {
      if (!facts.topBowlers || facts.topBowlers.length === 0) {
        return `No overs have been bowled yet. ${facts.currentBowler} is ready to open the bowling.`;
      }
      const best = facts.topBowlers[0];
      return `${best.player_name} (${best.team}) leads the bowling with ${best.wickets_taken} wicket(s) for ${best.runs_conceded} runs in ${best.overs} overs (Econ ${best.economy}).`;
    }
    case 'player_stats': {
      if (!facts.found) {
        return `${facts.playerQuery} has not batted or bowled yet in the current ${facts.match} cycle.`;
      }
      return facts.entries
        .map((e) =>
          e.role_type === 'batting'
            ? `${e.player_name} (Innings ${e.innings_number} batting): ${e.runs} runs off ${e.balls_faced} balls (${e.fours}x4, ${e.sixes}x6, SR ${e.strikeRate})${e.is_out ? ` — out (${e.dismissal_type || 'dismissed'})` : ' — not out'}`
            : `${e.player_name} (Innings ${e.innings_number} bowling): ${e.oversBowled} overs, ${e.runs_conceded} runs, ${e.wickets_taken} wicket(s)`
        )
        .join(' | ');
    }
    case 'team_score': {
      if (facts.note) {
        return `${facts.note} Currently ${facts.currentInnings.battingTeam} are ${facts.currentInnings.runs}/${facts.currentInnings.wickets} in ${facts.currentInnings.overs} overs.`;
      }
      const extraNote =
        facts.extras && facts.extras.total_extras > 0
          ? ` Extras: ${facts.extras.total_extras} (${facts.extras.wides}w, ${facts.extras.noballs}nb).`
          : '';
      return `${facts.battingTeam} have scored ${facts.totalRuns}/${facts.wickets} in ${facts.overs} overs${facts.targetRuns ? ` (Target: ${facts.targetRuns}${facts.runsNeeded != null ? `, need ${facts.runsNeeded} more runs` : ''})` : ''}.${extraNote}`;
    }
    case 'wickets_fallen': {
      const names =
        facts.dismissedBatters?.length > 0
          ? ` Dismissed: ${facts.dismissedBatters.map((d) => `${d.player_name} (${d.runs})`).join(', ')}.`
          : '';
      return `${facts.wicketsFallen} wicket(s) have fallen for ${facts.battingTeam} in ${facts.overs} overs.${names}`;
    }
    case 'run_rate':
      return `${facts.battingTeam}'s current run rate is ${Number(facts.currentRunRate).toFixed(2)}${facts.projected20OverScore != null ? ` (projected 20-over total: ${facts.projected20OverScore})` : ''}${facts.requiredRunRate != null ? `, with a required run rate of ${Number(facts.requiredRunRate).toFixed(2)}` : ''}.`;
    case 'current_batters':
      return `${facts.striker} (on strike) and ${facts.nonStriker} are currently at the crease for ${facts.battingTeam}.`;
    case 'current_bowler':
      return `${facts.bowler} is currently bowling (${facts.overs} overs, ${facts.runsConceded} runs, ${facts.wicketsTaken} wickets).`;
    case 'last_over':
      return `In over ${facts.overNumber}, ${facts.totalRunsInOver} runs were scored with ${facts.wicketsInOver} wicket(s).`;
    case 'highest_partnership': {
      const p = facts.highestPartnership;
      return `The highest partnership is ${p.runs} runs (${p.balls} balls) between ${p.batter_1} and ${p.batter_2} for ${p.batting_team}.`;
    }
    case 'match_status':
      return `${facts.match} (${facts.format}, ${facts.venue}): ${
        facts.status === 'completed' && facts.resultSummary
          ? `Completed — ${facts.resultSummary}.`
          : `${facts.tossSummary ? `${facts.tossSummary}. ` : ''}Innings ${facts.inningsNumber}, ${facts.battingTeam} are ${facts.score} in ${facts.overs} overs (CRR ${Number(facts.currentRunRate).toFixed(2)})${facts.targetRuns ? `, chasing ${facts.targetRuns}` : ''}.`
      }`;
    default:
      return NO_VERIFIED_DATA_MESSAGE;
  }
}

export async function answerMatchQuestion(matchId, question) {
  const intent = await classifyQuestion(question);
  if (intent === 'unsupported') {
    return { answer: NO_VERIFIED_DATA_MESSAGE, intent, grounded: false, facts: null };
  }

  const facts = await fetchVerifiedFacts(matchId, intent, question);
  if (!facts) {
    return { answer: NO_VERIFIED_DATA_MESSAGE, intent, grounded: false, facts: null };
  }

  if (!isGeminiConfigured()) {
    return {
      answer: formatFallbackAnswer(facts),
      intent,
      grounded: true,
      facts,
      provider: 'verified_fallback',
    };
  }

  try {
    const answer = await generateGeminiText({
      systemInstruction: `You are Krikbuzz Live's match analyst. Answer the user's question using ONLY the verified PostgreSQL match facts provided below.
Rules:
1. Never invent, extrapolate, or guess any statistic not explicitly present in the facts JSON.
2. Keep your answer concise (1-3 sentences), accurate, and engaging.
3. If the facts genuinely do not contain information to answer the question, respond exactly: "${NO_VERIFIED_DATA_MESSAGE}"`,
      prompt: `Question: ${question}\n\nVerified Match Facts:\n${JSON.stringify(facts, null, 2)}`,
      timeoutMs: 8000,
      temperature: 0.2,
    });

    return {
      answer,
      intent,
      grounded: true,
      facts,
      provider: 'gemini',
    };
  } catch {
    return {
      answer: formatFallbackAnswer(facts),
      intent,
      grounded: true,
      facts,
      provider: 'verified_fallback',
    };
  }
}
