import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockQuery = vi.fn();
const mockGenerateText = vi.fn();
const mockIsConfigured = vi.fn(() => true);

vi.mock('../src/db/pool.js', () => ({
  query: (...args) => mockQuery(...args),
  withTransaction: vi.fn(),
  pool: { end: vi.fn() },
  closePool: vi.fn(),
}));

vi.mock('../src/ai/geminiClient.js', () => ({
  generateGeminiText: (...args) => mockGenerateText(...args),
  isGeminiConfigured: () => mockIsConfigured(),
}));

const { generateDeliveryCommentary } = await import('../src/ai/commentary.js');
const { answerMatchQuestion, NO_VERIFIED_DATA_MESSAGE } = await import('../src/ai/askMatch.js');
const { moderateChatMessage } = await import('../src/ai/moderation.js');
const { executeReplayToLive } = await import('../src/websocket/replayManager.js');

describe('AI Services (Mocked Gemini + Verified DB Facts)', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockGenerateText.mockReset();
    mockIsConfigured.mockReturnValue(true);
  });

  it('generates short commentary using strictly supplied delivery JSON', async () => {
    mockGenerateText.mockResolvedValueOnce('"Kohli punches it through covers for four!"');
    const text = await generateDeliveryCommentary({
      innings: 1,
      over: 12,
      ball: 3,
      batter: 'Virat Kohli',
      bowler: 'Mitchell Starc',
      batRuns: 4,
      extras: 0,
      runs: 4,
      extraType: 'none',
      wicket: false,
    });
    expect(text).toBe('Kohli punches it through covers for four!');
    expect(mockGenerateText).toHaveBeenCalledTimes(1);
    expect(mockGenerateText.mock.calls[0][0].prompt).toContain('Virat Kohli');
  });

  it('throws cleanly when Gemini commentary fails or times out', async () => {
    mockGenerateText.mockRejectedValueOnce(new Error('Gemini timeout'));
    await expect(
      generateDeliveryCommentary({
        innings: 1,
        over: 1,
        ball: 1,
        batter: 'Rohit Sharma',
        bowler: 'Mitchell Starc',
        batRuns: 0,
        extras: 0,
        runs: 0,
        extraType: 'none',
        wicket: false,
      })
    ).rejects.toThrow('Gemini timeout');
  });

  it('answers supported Ask the Match questions strictly from PostgreSQL facts', async () => {
    mockQuery
      // matches lookup
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'm1',
            team_a: 'India',
            team_b: 'Australia',
            format: 'T20',
            current_cycle_id: 'c1',
          },
        ],
      })
      // match_cycles lookup
      .mockResolvedValueOnce({
        rows: [{ id: 'c1', cycle_number: 1, current_innings: 1, target_runs: null }],
      })
      // innings lookup
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'i1',
            innings_number: 1,
            batting_team: 'India',
            bowling_team: 'Australia',
            total_runs: 112,
            wickets: 2,
            legal_balls: 72,
          },
        ],
      })
      // top_scorer query
      .mockResolvedValueOnce({
        rows: [
          {
            player_name: 'Virat Kohli',
            team: 'India',
            runs: 58,
            balls_faced: 34,
            fours: 6,
            sixes: 2,
            is_out: false,
            innings_number: 1,
          },
        ],
      });

    mockGenerateText.mockResolvedValueOnce(
      'Virat Kohli is India’s top scorer right now with 58 runs off 34 balls.'
    );

    const res = await answerMatchQuestion('m1', 'Who is the top scorer?');
    expect(res.grounded).toBe(true);
    expect(res.intent).toBe('top_scorer');
    expect(res.answer).toContain('Virat Kohli');
    expect(mockGenerateText.mock.calls[0][0].prompt).toContain('"runs": 58');
  });

  it('returns safe fallback for unsupported questions without calling Gemini for facts', async () => {
    const res = await answerMatchQuestion('m1', 'Who will win next year IPL?');
    expect(res.grounded).toBe(false);
    expect(res.answer).toBe(NO_VERIFIED_DATA_MESSAGE);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it('answers player-specific and top-bowler questions from verified PostgreSQL rows even if Gemini errors', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'm1',
            team_a: 'India',
            team_b: 'Australia',
            format: 'T20',
            current_cycle_id: 'c1',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 'c1', cycle_number: 1, current_innings: 1, target_runs: null }],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'i1',
            innings_number: 1,
            batting_team: 'India',
            bowling_team: 'Australia',
            total_runs: 95,
            wickets: 2,
            legal_balls: 60,
            current_bowler_name: 'Mitchell Starc',
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            player_name: 'Virat Kohli',
            team: 'India',
            role_type: 'batting',
            runs: 42,
            balls_faced: 27,
            fours: 5,
            sixes: 1,
            is_out: false,
            innings_number: 1,
          },
        ],
      });

    mockGenerateText.mockRejectedValueOnce(new Error('503 Service Unavailable'));

    const res = await answerMatchQuestion('m1', 'How many runs has Virat Kohli scored?');
    expect(res.grounded).toBe(true);
    expect(res.intent).toBe('player_stats');
    expect(res.answer).toContain('Virat Kohli');
    expect(res.answer).toContain('42 runs');
  });

  it('returns safe fallback when DB has no verified match data yet', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [{ id: 'm1', team_a: 'India', team_b: 'Australia', current_cycle_id: 'c1' }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 'c1', current_innings: 1 }],
      })
      .mockResolvedValueOnce({
        rows: [{ id: 'i1', innings_number: 1, legal_balls: 0, total_runs: 0 }],
      })
      .mockResolvedValueOnce({ rows: [] });

    const res = await answerMatchQuestion('m1', 'What happened in the last over?');
    expect(res.grounded).toBe(false);
    expect(res.answer).toBe(NO_VERIFIED_DATA_MESSAGE);
  });

  it('moderates chat messages using Gemini and rejects abusive content', async () => {
    mockGenerateText.mockResolvedValueOnce(
      JSON.stringify({ allowed: true, reason: 'Friendly cricket banter' })
    );
    const ok = await moderateChatMessage('What a yorker by Bumrah!');
    expect(ok.allowed).toBe(true);

    mockGenerateText.mockResolvedValueOnce(
      JSON.stringify({ allowed: false, reason: 'Targeted harassment' })
    );
    const bad = await moderateChatMessage('You are an idiot loser');
    expect(bad.allowed).toBe(false);
  });
});

describe('Race-Free WebSocket Replay-to-Live Manager', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  it('replays missed balls up to high-water mark, flushes newer buffered events without duplicates, and switches to live', async () => {
    const sent = [];
    const clientState = {
      ws: { readyState: 1, send: (msg) => sent.push(JSON.parse(msg)) },
      matchSlug: 'demo',
      state: 'replaying',
      lastSentSeq: 100,
      buffer: [
        // seq 102 arrived concurrently before DB query finished -> must be deduped
        { type: 'ball', seq: 102, matchId: 'demo', runs: 1 },
        // seq 103 arrived after high-water mark 102 -> must be flushed after replay
        { type: 'ball', seq: 103, matchId: 'demo', runs: 6 },
      ],
    };

    mockQuery
      // highWaterMark query
      .mockResolvedValueOnce({ rows: [{ last_seq: 102 }] })
      // missed balls query (101, 102)
      .mockResolvedValueOnce({
        rows: [
          {
            id: 'b101',
            match_id: 'm1',
            cycle_id: 'c1',
            seq: 101,
            innings_number: 1,
            over_number: 10,
            ball_number: 1,
            batter: 'Virat Kohli',
            bowler: 'Pat Cummins',
            bat_runs: 4,
            extras: 0,
            total_runs: 4,
            extra_type: 'none',
            is_legal: true,
            is_wicket: false,
            wicket_type: null,
            created_at: new Date().toISOString(),
            ai_commentary_status: 'completed',
            ai_commentary_text: 'Cracking cover drive!',
          },
          {
            id: 'b102',
            match_id: 'm1',
            cycle_id: 'c1',
            seq: 102,
            innings_number: 1,
            over_number: 10,
            ball_number: 2,
            batter: 'Virat Kohli',
            bowler: 'Pat Cummins',
            bat_runs: 1,
            extras: 0,
            total_runs: 1,
            extra_type: 'none',
            is_legal: true,
            is_wicket: false,
            wicket_type: null,
            created_at: new Date().toISOString(),
            ai_commentary_status: 'pending',
            ai_commentary_text: null,
          },
        ],
      });

    await executeReplayToLive(clientState, { id: 'm1', slug: 'demo' }, 100);

    expect(clientState.state).toBe('live');
    expect(clientState.lastSentSeq).toBe(103);

    const ballSeqs = sent.filter((m) => m.type === 'ball').map((m) => m.seq);
    expect(ballSeqs).toEqual([101, 102, 103]);
    expect(sent.some((m) => m.type === 'commentary' && m.seq === 101)).toBe(true);
    expect(sent[sent.length - 1]).toEqual({
      type: 'sync_complete',
      matchId: 'demo',
      lastSeq: 103,
    });
  });
});
