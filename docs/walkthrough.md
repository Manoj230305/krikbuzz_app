# Krikbuzz Live — Technical Walkthrough Guide

## Question 1: How does a reconnecting fan receive missed balls?
### Architecture & Implementation
1. **Atomic Sequence Allocation**: Every delivery in `backend/src/simulator/matchEngine.js` acquires a row lock on `matches` inside a PostgreSQL transaction and executes:
   ```sql
   UPDATE matches SET last_seq = last_seq + 1 WHERE id = $1 RETURNING last_seq;
   ```
   This guarantees strictly monotonic, gap-free `seq` numbers persisted in `balls (match_id, seq)`.
2. **Client Tracking**: `frontend/src/hooks/useMatchSocket.js` stores `lastSeqRef` for the latest processed ball and automatically reconnects with `/ws?matchId=demo&since=<lastSeq>`.
3. **Race-Free Replay-to-Live Transition** (`backend/src/websocket/replayManager.js`):
   - **Step A**: Register the incoming WebSocket in `state = 'replaying'` with an empty `buffer = []`. Any live ball emitted during replay is pushed into `buffer` instead of sent immediately.
   - **Step B**: Snapshot the committed high-water mark (`highWaterMark = matches.last_seq`).
   - **Step C**: Query PostgreSQL for `seq > since AND seq <= highWaterMark ORDER BY seq ASC` and stream each ball (plus completed AI commentary).
   - **Step D**: Sort and flush any `buffer` events with `seq > highWaterMark` in ascending order, deduplicating against `clientState.lastSentSeq`.
   - **Step E**: Switch `clientState.state = 'live'` and emit `{ type: "sync_complete", lastSeq }`.
   - **Client Deduplication**: The frontend drops any incoming `ball` where `msg.seq <= lastSeqRef.current`.

---

## Question 2: How do you prevent AI from inventing match statistics?
### Architecture & Implementation (`backend/src/ai/askMatch.js` & `commentary.js`)
1. **No Unrestricted SQL Access**: Gemini never receives database credentials or generates SQL queries.
2. **Four-Stage Grounded Pipeline**:
   - **Classify**: `classifyQuestion()` maps the user prompt to an allowlisted intent (`top_scorer`, `team_score`, `wickets_fallen`, `run_rate`, `current_batters`, `current_bowler`, `last_over`, `highest_partnership`, `match_status`, or `unsupported`).
   - **Approved Backend Query**: `fetchVerifiedFacts()` runs parameterized SQL queries against `innings`, `player_innings_stats`, `partnerships`, and `balls`.
   - **Strict Empty/Unsupported Gate**: If the intent is `unsupported` or the DB returns no verified data yet, the backend returns `"I don't have enough verified match data to answer that question yet."` directly.
   - **Controlled Generation**: Only the verified JSON facts are passed to Gemini with strict system instructions prohibiting extrapolation.
3. **Grounded Commentary**: `commentary.js` passes only the single delivery JSON (`batter`, `bowler`, `batRuns`, `extras`, `totalRuns`, `wicket`) so commentary cannot hallucinate scores or player milestones.

---

## Question 3: What breaks first at 100,000 fans?
### Bottlenecks & Scaling Strategy
1. **Single-Process WebSocket Memory & Event Loop (`~10k–30k` sockets)**:
   - *Fix*: Run multiple stateless WebSocket/API instances behind an L7 load balancer (Nginx/ALB) and set `REDIS_URL` so `backend/src/services/eventBus.js` broadcasts `match:*` events across all pods via Redis Pub/Sub.
2. **Duplicate Ball Simulation Across Pods**:
   - *Fix*: Ensure only a single logical simulator leader executes `simulatorWorker.tick()` using a Redis distributed lock or PostgreSQL advisory lock (`pg_try_advisory_lock`).
3. **PostgreSQL Read Storms on Reconnect / Leaderboard**:
   - *Fix*: Use PgBouncer / connection pooling, rely on the composite index `idx_balls_match_seq (match_id, seq ASC)` for fast range scans, and cache `GET /api/matches/:id` and `GET /api/matches/:id/leaderboard` in Redis with 1–2s TTL or event-driven invalidation.
4. **Gemini API Rate Limits (RPM/TPM)**:
   - *Fix*: Generate AI commentary once centrally on the leader/worker (not per fan), cache the single result in `ai_commentary`, and apply per-user throttling + response caching on `Ask the Match` for frequent identical questions.
