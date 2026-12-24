import http from 'http';
import request from 'supertest';
import WebSocket from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { seedDatabase } from '../seeds/seed.js';
import { createApp } from '../src/app.js';
import { socketServer } from '../src/websocket/socketServer.js';
import { eventBus } from '../src/services/eventBus.js';
import { processDelivery } from '../src/simulator/matchEngine.js';
import { scorePredictionsForOver } from '../src/jobs/predictionScorer.js';
import { resetChatRateLimits } from '../src/controllers/chatController.js';
import { env } from '../src/config/env.js';

let dbAvailable = false;
try {
  await pool.query('SELECT 1');
  dbAvailable = true;
} catch {
  dbAvailable = false;
}

const describeWithDb = dbAvailable ? describe : describe.skip;

function connectWs(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const messages = [];
    ws.on('message', (data) => {
      try {
        messages.push(JSON.parse(data.toString()));
      } catch {
        // ignore
      }
    });
    ws.on('open', () => resolve({ ws, messages }));
    ws.on('error', reject);
  });
}

async function waitForCondition(predicate, timeoutMs = 4000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`Condition not met within ${timeoutMs}ms`);
}

describeWithDb('Krikbuzz Live Full Integration, WebSocket & 50-Client Load Tests', () => {
  let app;
  let server;
  let baseUrl;
  let wsBaseUrl;
  let fanToken;
  let adminToken;

  beforeAll(async () => {
    await seedDatabase();
    app = createApp();
    server = http.createServer(app);
    socketServer.attach(server);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
    wsBaseUrl = `ws://127.0.0.1:${port}/ws`;
  });

  afterAll(async () => {
    await pool.query("DELETE FROM users WHERE email LIKE '%@krikbuzz.test'").catch(() => {});
    await pool.query("DELETE FROM matches WHERE slug LIKE 'test-sim-%'").catch(() => {});
    await socketServer.close();
    await eventBus.close();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  });

  it('GET /api/health returns { status: "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('enforces signup, duplicate email rejection, login, invalid password, and admin RBAC', async () => {
    const uniqueEmail = `fan_${Date.now()}@krikbuzz.test`;

    // Signup assigns fan role even if role: "admin" is sent
    const signupRes = await request(app).post('/api/auth/signup').send({
      name: 'Test Fan',
      email: uniqueEmail,
      password: 'password123',
      role: 'admin',
    });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.token).toBeTruthy();
    expect(signupRes.body.user.role).toBe('fan');
    fanToken = signupRes.body.token;

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/auth/signup').send({
      name: 'Test Fan 2',
      email: uniqueEmail,
      password: 'password123',
    });
    expect(dupRes.status).toBe(409);

    // Wrong password rejected
    const badLogin = await request(app).post('/api/auth/login').send({
      email: uniqueEmail,
      password: 'wrongpassword',
    });
    expect(badLogin.status).toBe(401);

    // Valid login succeeds
    const okLogin = await request(app).post('/api/auth/login').send({
      email: uniqueEmail,
      password: 'password123',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.token).toBeTruthy();

    // Unauthorized access rejected
    const unauthSim = await request(app).post('/api/matches/demo/simulate').send({ action: 'step' });
    expect(unauthSim.status).toBe(401);

    // Fan blocked from admin-only endpoint
    const fanSim = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ action: 'step' });
    expect(fanSim.status).toBe(403);

    // Admin login succeeds and accesses admin endpoint
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: env.adminEmail,
      password: env.adminPassword,
    });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');
    adminToken = adminLogin.body.token;

    const adminSim = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'step' });
    expect(adminSim.status).toBe(200);
  });

  it('processes deliveries, enforces prediction locks, scores overs idempotently, and updates leaderboard', async () => {
    // Use an isolated match slug so this deterministic test never races with a live dev simulator on 'demo'
    const simSlug = `test-sim-${Date.now()}`;
    const { withTransaction } = await import('../src/db/pool.js');
    const { createNewMatchCycle } = await import('../src/services/matchInitService.js');
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO matches (slug, team_a, team_b, format, status, current_innings, last_seq)
         VALUES ($1, 'India', 'Australia', 'T20', 'live', 1, 0)
         RETURNING *`,
        [simSlug]
      );
      await createNewMatchCycle(client, rows[0]);
    });

    // Submit valid prediction for Innings 1, Over 1 before over begins
    const predRes = await request(app)
      .post(`/api/matches/${simSlug}/predictions`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });
    expect(predRes.status).toBe(201);

    // Duplicate prediction rejected
    const dupPred = await request(app)
      .post(`/api/matches/${simSlug}/predictions`)
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(dupPred.status).toBe(409);

    // Bowl 1 wide (does not increment legal balls) + 6 legal balls (1 + 1 + 2 + 1 + 1 + 1 = 7 runs + 1 wide = 8 runs -> bucket 6-10 => 10 pts)
    const wideRes = await processDelivery(simSlug, {
      batRuns: 0,
      extras: 1,
      totalRuns: 1,
      extraType: 'wide',
      isLegal: false,
      isWicket: false,
      wicketType: null,
    });
    expect(wideRes.ballEvent.scoreboard.legalBalls).toBe(0);

    // Another user trying to predict Over 1 now that a ball has been bowled is LOCKED
    const lateUserEmail = `late_${Date.now()}@krikbuzz.test`;
    const lateSignup = await request(app).post('/api/auth/signup').send({
      name: 'Late Fan',
      email: lateUserEmail,
      password: 'password123',
    });
    const latePred = await request(app)
      .post(`/api/matches/${simSlug}/predictions`)
      .set('Authorization', `Bearer ${lateSignup.body.token}`)
      .send({ innings: 1, over: 1, bucket: '0-5' });
    expect(latePred.status).toBe(409);

    // Bowl 6 legal balls totaling 7 more runs (total 8 runs in over 1)
    let lastResult;
    const runsPerBall = [1, 1, 2, 1, 1, 1];
    for (const r of runsPerBall) {
      lastResult = await processDelivery(simSlug, {
        batRuns: r,
        extras: 0,
        totalRuns: r,
        extraType: 'none',
        isLegal: true,
        isWicket: false,
        wicketType: null,
      });
    }
    expect(lastResult.isOverCompleted).toBe(true);
    expect(lastResult.ballEvent.scoreboard.overs).toBe('1.0');

    // Score over 1 twice -> idempotent!
    const score1 = await scorePredictionsForOver({
      matchId: lastResult.matchId,
      cycleId: lastResult.cycleId,
      inningsNumber: 1,
      overNumber: 1,
    });
    expect(score1.scoredCount).toBe(1);
    expect(score1.actualRuns).toBe(8);

    const score2 = await scorePredictionsForOver({
      matchId: lastResult.matchId,
      cycleId: lastResult.cycleId,
      inningsNumber: 1,
      overNumber: 1,
    });
    expect(score2.scoredCount).toBe(0);

    const lbRes = await request(app).get(`/api/matches/${simSlug}/leaderboard`);
    expect(lbRes.status).toBe(200);
    const fanEntry = lbRes.body.leaderboard.find((e) => e.name === 'Test Fan');
    expect(fanEntry).toBeDefined();
    expect(fanEntry.totalPoints).toBe(10);
  });

  it('enforces chat rate limit (5 per 10s), AI moderation 422, and real-time delivery', async () => {
    resetChatRateLimits();
    const { ws, messages } = await connectWs(`${wsBaseUrl}?matchId=demo`);
    await waitForCondition(() => messages.some((m) => m.type === 'sync_complete'));

    // Abusive message rejected with 422 and never broadcast
    const badChat = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'You are a fucking idiot' });
    expect(badChat.status).toBe(422);

    // Reset window before bursting 6 valid messages to verify exact 5-per-10s limit
    resetChatRateLimits();

    // 5 valid messages within 10s succeed; 6th hits rolling 10s rate limit 429
    const burst = await Promise.all(
      Array.from({ length: 6 }, (_, idx) =>
        request(app)
          .post('/api/matches/demo/chat')
          .set('Authorization', `Bearer ${fanToken}`)
          .send({ text: `Great shot #${idx + 1}!` })
      )
    );
    const createdCount = burst.filter((r) => r.status === 201).length;
    const rateLimitedCount = burst.filter((r) => r.status === 429).length;
    expect(createdCount).toBe(5);
    expect(rateLimitedCount).toBe(1);

    await waitForCondition(
      () => messages.filter((m) => m.type === 'chat').length >= 5
    );
    expect(messages.some((m) => m.message?.text?.includes('fucking'))).toBe(false);
    ws.close();
  }, 25000);

  it('replays missed balls with ?since=<seq> and transitions cleanly to live mode', async () => {
    const replaySlug = `test-sim-replay-${Date.now()}`;
    const { withTransaction } = await import('../src/db/pool.js');
    const { createNewMatchCycle } = await import('../src/services/matchInitService.js');
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO matches (slug, team_a, team_b, format, status, current_innings, last_seq)
         VALUES ($1, 'India', 'Australia', 'T20', 'live', 1, 0)
         RETURNING *`,
        [replaySlug]
      );
      await createNewMatchCycle(client, rows[0]);
    });

    const seqAtDisconnect = 0;

    // Generate 3 balls while disconnected
    for (let i = 0; i < 3; i += 1) {
      const r = await processDelivery(replaySlug);
      await eventBus.publish(r.matchSlug, r.ballEvent);
    }

    const { ws, messages } = await connectWs(
      `${wsBaseUrl}?matchId=${replaySlug}&since=${seqAtDisconnect}`
    );

    await waitForCondition(() => messages.some((m) => m.type === 'sync_complete'));

    const replayedSeqs = messages
      .filter((m) => m.type === 'ball')
      .map((m) => m.seq);
    expect(replayedSeqs).toEqual([1, 2, 3]);

    // Now generate 1 live ball after sync_complete
    const liveRes = await processDelivery(replaySlug);
    await eventBus.publish(liveRes.matchSlug, liveRes.ballEvent);

    await waitForCondition(() =>
      messages.some((m) => m.type === 'ball' && m.seq === liveRes.ballEvent.seq)
    );

    ws.close();
  });

  it('verifies GET /api/matches, GET /api/matches/:id/balls?since=<seq>, and grounded POST /api/matches/:id/ask', async () => {
    const matchesRes = await request(app).get('/api/matches');
    expect(matchesRes.status).toBe(200);
    expect(Array.isArray(matchesRes.body.matches)).toBe(true);
    const demo = matchesRes.body.matches.find((m) => m.id === 'demo');
    expect(demo).toBeDefined();
    expect(demo.scoreboard).toBeDefined();

    // Ensure at least 2 balls exist on demo
    await processDelivery('demo');
    await processDelivery('demo');

    const detailRes = await request(app).get('/api/matches/demo');
    const latestSeq = detailRes.body.match.lastSeq;
    const sinceSeq = Math.max(0, latestSeq - 2);

    const ballsRes = await request(app).get(`/api/matches/demo/balls?since=${sinceSeq}`);
    expect(ballsRes.status).toBe(200);
    expect(Array.isArray(ballsRes.body.balls)).toBe(true);
    expect(ballsRes.body.balls.length).toBeGreaterThanOrEqual(2);
    expect(ballsRes.body.balls.every((b) => b.seq > sinceSeq)).toBe(true);

    // Ask the Match: supported stats question
    const askScore = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'Who is the top scorer?' });
    expect(askScore.status).toBe(200);
    expect(typeof askScore.body.answer).toBe('string');
    expect(askScore.body.answer.length).toBeGreaterThan(5);

    // Ask the Match: unsupported question refusal
    const askUnsupported = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'What will the stock market do tomorrow?' });
    expect(askUnsupported.status).toBe(200);
    expect(askUnsupported.body.answer).toBe(
      "I don't have enough verified match data to answer that question yet."
    );
  }, 15000);

  it('marks match completed with result when Innings 2 finishes and starts a new cycle on resume', async () => {
    const slug = `test-sim-complete-${Date.now()}`;
    const { withTransaction } = await import('../src/db/pool.js');
    const { createNewMatchCycle } = await import('../src/services/matchInitService.js');
    await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO matches (slug, team_a, team_b, format, status, current_innings, last_seq)
         VALUES ($1, 'India', 'Australia', 'T20', 'live', 1, 0)
         RETURNING *`,
        [slug]
      );
      await createNewMatchCycle(client, rows[0]);
    });

    // End Innings 1 with 10 wickets (10 balls, 10 runs total)
    let res;
    for (let i = 0; i < 10; i += 1) {
      res = await processDelivery(slug, {
        batRuns: 0,
        extras: 0,
        totalRuns: 0,
        extraType: 'none',
        isLegal: true,
        isWicket: true,
        wicketType: 'bowled',
      });
    }
    expect(res.cycleTransition?.type).toBe('innings_change');
    expect(res.cycleTransition?.targetRuns).toBe(1);

    // End Innings 2 by chasing target with 4 runs
    const winRes = await processDelivery(slug, {
      batRuns: 4,
      extras: 0,
      totalRuns: 4,
      extraType: 'none',
      isLegal: true,
      isWicket: false,
      wicketType: null,
    });
    expect(winRes.cycleTransition?.type).toBe('match_completed');
    expect(winRes.cycleTransition?.resultSummary).toContain('won by 10 wickets');

    // Verify GET /api/matches/:slug shows completed status and resultSummary
    const detail = await request(app).get(`/api/matches/${slug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.match.status).toBe('completed');
    expect(detail.body.match.resultSummary).toContain('won by 10 wickets');

    // Resuming delivery starts Cycle #2 cleanly without deleting Cycle #1
    const nextCycleBall = await processDelivery(slug);
    expect(nextCycleBall.ballEvent.cycleNumber).toBe(2);
    const detail2 = await request(app).get(`/api/matches/${slug}`);
    expect(detail2.body.match.status).toBe('live');
    expect(detail2.body.match.previousCycles.length).toBe(1);
  });

  it('delivers ball events to 50 simultaneous WebSocket clients within 1 second', async () => {
    const clients = await Promise.all(
      Array.from({ length: 50 }, () => connectWs(`${wsBaseUrl}?matchId=demo`))
    );

    await Promise.all(
      clients.map((c) =>
        waitForCondition(() => c.messages.some((m) => m.type === 'sync_complete'))
      )
    );

    const startTime = Date.now();
    const delivery = await processDelivery('demo');
    await eventBus.publish(delivery.matchSlug, delivery.ballEvent);
    const targetSeq = delivery.ballEvent.seq;

    await Promise.all(
      clients.map((c) =>
        waitForCondition(
          () => c.messages.some((m) => m.type === 'ball' && m.seq === targetSeq),
          1000
        )
      )
    );
    const elapsedMs = Date.now() - startTime;
    expect(elapsedMs).toBeLessThan(1000);

    for (const c of clients) {
      c.ws.close();
    }
  });
});
