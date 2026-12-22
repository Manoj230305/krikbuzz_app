# Krikbuzz Live — System Architecture

## 1. Overview
Krikbuzz Live is a modular, real-time T20 cricket match centre built with:
- **Frontend**: React.js, Vite, Tailwind CSS, React Router, Axios, Context API, native browser `WebSocket`.
- **Backend**: Node.js, Express.js, native `ws` WebSocket server, `pg` PostgreSQL driver, `ioredis` (optional Redis Pub/Sub), `@google/genai` (Gemini API).
- **Database**: PostgreSQL with UUID primary keys, strict foreign keys, check constraints, unique indexes, and ACID transactions.

## 2. High-Level Flow
```text
Simulator Worker (every 2.5s)
   │
   ▼
Match Engine (PostgreSQL ACID Transaction)
   ├─► Atomic Sequence Allocation (UPDATE matches SET last_seq = last_seq + 1)
   ├─► Insert Ball + Queue pending ai_commentary row
   ├─► Update Innings, Player Stats & Partnerships
   └─► Handle Over / Innings / Match-Cycle Transitions
   │
   ├──► Immediately Publish `ball` event to EventBus (In-Memory / Redis Pub/Sub)
   │       └──► WebSocket Server (/ws) ──► Connected Fans (<1s latency)
   │
   ├──► Async AI Commentary Worker (Non-blocking Gemini call + retries)
   │       └──► Publish `commentary` event ──► WebSocket Server
   │
   └──► On Over Completion: Prediction Scorer (Idempotent Tx)
           └──► Publish `leaderboard` event ──► WebSocket Server
```

## 3. Architectural Principles
1. **Non-Blocking Real-Time Core**: AI commentary is persisted as `pending` inside the delivery transaction and processed asynchronously by `commentaryWorker.js`. Ball delivery broadcasts never wait on Gemini.
2. **PostgreSQL as Source of Truth**: All scoreboard calculations, sequence numbers, prediction locks, leaderboard standings, and Q&A facts come directly from PostgreSQL.
3. **Race-Free WebSocket Replay**: `replayManager.js` buffers live events while querying missed deliveries up to a committed high-water mark (`matches.last_seq`), streams missed balls in ascending `seq` order, flushes buffered newer events, and transitions to `live` mode.
4. **Horizontal Scaling Ready**: `eventBus.js` supports Redis Pub/Sub (`match:*` channels) via `REDIS_URL`, enabling multiple WebSocket server replicas behind a load balancer.
