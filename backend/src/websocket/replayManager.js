import { query } from '../db/pool.js';
import { formatOvers, calculateRunRate, calculateRequiredRunRate } from '../utils/cricketMath.js';

export function mapDbBallToEvent(row, matchSlug) {
  return {
    type: 'ball',
    seq: Number(row.seq),
    matchId: matchSlug,
    matchUuid: row.match_id,
    cycleId: row.cycle_id,
    ballId: row.id,
    innings: Number(row.innings_number),
    over: Number(row.over_number),
    ball: Number(row.ball_number),
    batter: row.batter,
    bowler: row.bowler,
    batRuns: Number(row.bat_runs),
    extras: Number(row.extras),
    runs: Number(row.total_runs),
    extraType: row.extra_type,
    isLegal: Boolean(row.is_legal),
    wicket: Boolean(row.is_wicket),
    wicketType: row.wicket_type || null,
    createdAt: row.created_at,
  };
}

/**
 * Performs a race-free replay-to-live transition for a WebSocket client:
 * 1. Client starts in `replaying` state; incoming live events are buffered.
 * 2. Capture committed high-water mark (`matches.last_seq`).
 * 3. Query persisted balls with `since < seq <= highWaterMark` in ascending order.
 * 4. Stream replayed balls (and any completed commentary for them).
 * 5. Flush buffered live events with `seq > highWaterMark` (or non-ball events), deduplicated.
 * 6. Transition client to `live` state.
 */
export async function executeReplayToLive(clientState, match, sinceSeq) {
  const sendJson = (obj) => {
    if (clientState.ws.readyState === 1) {
      clientState.ws.send(JSON.stringify(obj));
    }
  };

  if (sinceSeq !== null && Number.isInteger(sinceSeq) && sinceSeq >= 0) {
    // Capture high-water mark from committed match state
    const { rows: matchRows } = await query(
      'SELECT last_seq FROM matches WHERE id = $1',
      [match.id]
    );
    const highWaterMark = Number(matchRows[0]?.last_seq || 0);

    if (highWaterMark > sinceSeq) {
      const { rows: missedBalls } = await query(
        `SELECT b.*, ac.commentary AS ai_commentary_text, ac.status AS ai_commentary_status
         FROM balls b
         LEFT JOIN ai_commentary ac ON ac.ball_id = b.id
         WHERE b.match_id = $1 AND b.seq > $2 AND b.seq <= $3
         ORDER BY b.seq ASC`,
        [match.id, sinceSeq, highWaterMark]
      );

      for (const row of missedBalls) {
        const ballEvent = mapDbBallToEvent(row, match.slug);
        if (ballEvent.seq > clientState.lastSentSeq) {
          sendJson(ballEvent);
          clientState.lastSentSeq = ballEvent.seq;
        }
        if (row.ai_commentary_status === 'completed' && row.ai_commentary_text) {
          sendJson({
            type: 'commentary',
            seq: ballEvent.seq,
            matchId: match.slug,
            text: row.ai_commentary_text,
          });
        }
      }
    }

    // Flush buffered live events that arrived after highWaterMark
    const sortedBuffer = [...clientState.buffer].sort((a, b) => {
      const seqA = typeof a.seq === 'number' ? a.seq : Number.MAX_SAFE_INTEGER;
      const seqB = typeof b.seq === 'number' ? b.seq : Number.MAX_SAFE_INTEGER;
      return seqA - seqB;
    });

    for (const evt of sortedBuffer) {
      if (evt.type === 'ball') {
        if (evt.seq > highWaterMark && evt.seq > clientState.lastSentSeq) {
          sendJson(evt);
          clientState.lastSentSeq = evt.seq;
        }
      } else {
        sendJson(evt);
      }
    }
  } else {
    // No `since` provided: flush any events buffered during initial connection handshake
    for (const evt of clientState.buffer) {
      if (evt.type === 'ball') {
        if (evt.seq > clientState.lastSentSeq) {
          sendJson(evt);
          clientState.lastSentSeq = evt.seq;
        }
      } else {
        sendJson(evt);
      }
    }
  }

  clientState.buffer = [];
  clientState.state = 'live';
  sendJson({
    type: 'sync_complete',
    matchId: match.slug,
    lastSeq: clientState.lastSentSeq,
  });
}

export function buildScoreboardSnapshot(cycle, inningsRow) {
  if (!inningsRow) return null;
  const totalRuns = Number(inningsRow.total_runs);
  const legalBalls = Number(inningsRow.legal_balls);
  const targetRuns = cycle?.target_runs != null ? Number(cycle.target_runs) : null;
  return {
    battingTeam: inningsRow.batting_team,
    bowlingTeam: inningsRow.bowling_team,
    totalRuns,
    wickets: Number(inningsRow.wickets),
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calculateRunRate(totalRuns, legalBalls),
    targetRuns,
    requiredRunRate: calculateRequiredRunRate(targetRuns, totalRuns, legalBalls),
    striker: inningsRow.striker_name,
    nonStriker: inningsRow.non_striker_name,
    bowler: inningsRow.current_bowler_name,
  };
}
