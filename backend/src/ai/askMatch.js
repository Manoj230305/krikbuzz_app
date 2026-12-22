import { query } from '../db/pool.js';
import { calculateRequiredRunRate, calculateRunRate, formatOvers } from '../utils/cricketMath.js';
import { generateGeminiText, isGeminiConfigured } from './geminiClient.js';

export const NO_VERIFIED_DATA_MESSAGE =
  "I don't have enough verified match data to answer that question yet.";

const SUPPORTED_INTENTS = [
  'top_scorer',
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

export function classifyQuestionHeuristic(question) {
  const q = question.toLowerCase();

  if (/(top scorer|highest run|most runs|leading scorer|best batter|who has scored the most)/.test(q)) {
    return 'top_scorer';
  }
  if (/(highest partnership|best partnership|biggest partnership|partnership)/.test(q)) {
    return 'highest_partnership';
  }
  if (/(last over|previous over|recent over|what happened in the over)/.test(q)) {
    return 'last_over';
  }
  if (/(who is batting|currently batting|current batter|current batsmen|on strike|crease|batting now|who are batting|batsmen)/.test(q)) {
    return 'current_batters';
  }
  if (/(who is bowling|current bowler|bowling now|bowler)/.test(q)) {
    return 'current_bowler';
  }
  if (/(run rate|crr|rrr|required rate|scoring rate)/.test(q)) {
    return 'run_rate';
  }
  if (/(how many wickets|wickets fallen|wickets down|wickets lost|who got out)/.test(q)) {
    return 'wickets_fallen';
  }
  if (/(how many runs|score|what is the score|target|india scored|australia scored|total runs)/.test(q)) {
    return 'team_score';
  }
  if (/(match status|who is winning|which innings|summary|overs bowled)/.test(q)) {
    return 'match_status';
  }
  return 'unsupported';
}

export async function classifyQuestion(question) {
  const heuristic = classifyQuestionHeuristic(question);
  if (heuristic !== 'unsupported') {
    return heuristic;
  }

  if (!isGeminiConfigured()) {
    return 'unsupported';
  }

  try {
    const raw = await generateGeminiText({
      systemInstruction: `Classify the cricket user question into EXACTLY one of these labels: ${SUPPORTED_INTENTS.join(', ')}. Return only the single label.`,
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
         ORDER BY p.runs DESC, p.balls_faced ASC
         LIMIT 3`,
        [cycle.id]
      );
      if (rows.length === 0) return null;
      return { intent, match: `${match.team_a} vs ${match.team_b}`, topScorers: rows };
    }

    case 'team_score': {
      const targetTeam = qLower.includes(match.team_a.toLowerCase())
        ? match.team_a
        : qLower.includes(match.team_b.toLowerCase())
          ? match.team_b
          : null;

      const matchedInnings = targetTeam
        ? allInnings.find((i) => i.batting_team.toLowerCase() === targetTeam.toLowerCase())
        : currentInnings;

      if (!matchedInnings) {
        return {
          intent,
          note: `${targetTeam} has not batted yet in the current match cycle.`,
          currentInnings: {
            battingTeam: currentInnings.batting_team,
            runs: currentInnings.total_runs,
            wickets: currentInnings.wickets,
            overs: formatOvers(currentInnings.legal_balls),
          },
        };
      }

      return {
        intent,
        inningsNumber: matchedInnings.innings_number,
        battingTeam: matchedInnings.batting_team,
        totalRuns: matchedInnings.total_runs,
        wickets: matchedInnings.wickets,
        overs: formatOvers(matchedInnings.legal_balls),
        targetRuns: cycle.target_runs,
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
      if (currentInnings.legal_balls === 0 && currentInnings.total_runs === 0) {
        return null;
      }
      return {
        intent,
        inningsNumber: currentInnings.innings_number,
        battingTeam: currentInnings.batting_team,
        totalRuns: currentInnings.total_runs,
        overs: formatOvers(currentInnings.legal_balls),
        currentRunRate: calculateRunRate(currentInnings.total_runs, currentInnings.legal_balls),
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
        currentInnings.legal_balls % 6 > 0 && completedOvers >= 1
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
      if (rows.length === 0) return null;
      return { intent, highestPartnership: rows[0] };
    }

    case 'match_status': {
      return {
        intent,
        match: `${match.team_a} vs ${match.team_b}`,
        format: match.format,
        cycleNumber: cycle.cycle_number,
        inningsNumber: currentInnings.innings_number,
        battingTeam: currentInnings.batting_team,
        score: `${currentInnings.total_runs}/${currentInnings.wickets}`,
        overs: formatOvers(currentInnings.legal_balls),
        targetRuns: cycle.target_runs,
      };
    }

    default:
      return null;
  }
}

function formatFallbackAnswer(facts) {
  switch (facts.intent) {
    case 'top_scorer': {
      const top = facts.topScorers[0];
      return `${top.player_name} (${top.team}) is currently the top scorer with ${top.runs} runs off ${top.balls_faced} balls.`;
    }
    case 'team_score': {
      if (facts.note) {
        return `${facts.note} Currently ${facts.currentInnings.battingTeam} are ${facts.currentInnings.runs}/${facts.currentInnings.wickets} in ${facts.currentInnings.overs} overs.`;
      }
      return `${facts.battingTeam} have scored ${facts.totalRuns}/${facts.wickets} in ${facts.overs} overs${facts.targetRuns ? ` (Target: ${facts.targetRuns})` : ''}.`;
    }
    case 'wickets_fallen':
      return `${facts.wicketsFallen} wicket(s) have fallen for ${facts.battingTeam} in ${facts.overs} overs.`;
    case 'run_rate':
      return `${facts.battingTeam}'s current run rate is ${facts.currentRunRate}${facts.requiredRunRate != null ? `, and the required run rate is ${facts.requiredRunRate}` : ''}.`;
    case 'current_batters':
      return `${facts.striker} (on strike) and ${facts.nonStriker} are currently batting for ${facts.battingTeam}.`;
    case 'current_bowler':
      return `${facts.bowler} is currently bowling (${facts.overs} overs, ${facts.runsConceded} runs, ${facts.wicketsTaken} wickets).`;
    case 'last_over':
      return `In over ${facts.overNumber}, ${facts.totalRunsInOver} runs were scored with ${facts.wicketsInOver} wicket(s).`;
    case 'highest_partnership': {
      const p = facts.highestPartnership;
      return `The highest partnership is ${p.runs} runs (${p.balls} balls) between ${p.batter_1} and ${p.batter_2} for ${p.batting_team}.`;
    }
    case 'match_status':
      return `${facts.match} (Innings ${facts.inningsNumber}): ${facts.battingTeam} are ${facts.score} in ${facts.overs} overs${facts.targetRuns ? `, chasing ${facts.targetRuns}` : ''}.`;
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
3. If the facts do not answer the question, respond exactly: "${NO_VERIFIED_DATA_MESSAGE}"`,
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
