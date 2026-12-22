# Krikbuzz Live — Live Cricket Match Centre with AI

A full-stack, real-time T20 cricket platform built with **React + Vite + Tailwind CSS**, **Node.js + Express**, **PostgreSQL**, **Native WebSockets (`ws`)**, **Google Gemini AI**, and optional **Redis Pub/Sub**.

## Features
- **Always-Live T20 Demo Match (`demo`)**: India vs Australia ball simulator generating weighted deliveries every ~2.5s, handling wides, no-balls, wickets, strike rotation, over/innings transitions, and automatic new-cycle restarts while preserving full history.
- **Race-Free WebSocket Replay (`/ws?matchId=demo&since=<seq>`)**: Monotonic sequence numbers with buffered replay-to-live handoff and client deduplication.
- **Next-Over Predictions & Leaderboard**: Predict `0-5`, `6-10`, or `11+` runs before each over begins; transactional idempotent scoring (`10` exact, `3` adjacent, `0` otherwise) backed by PostgreSQL.
- **AI-Moderated Live Fan Chat**: 5 messages / 10s rolling rate limit + synchronous Gemini moderation rejecting abusive messages with HTTP `422`.
- **Grounded Gemini AI**: Asynchronous non-blocking ball-by-ball commentary + DB-grounded **Ask the Match** Q&A.
- **Admin Control Centre**: Role-protected dashboard for Start / Stop / Restart / Step simulation, connected fan count, and AI commentary queue monitoring.

## Prerequisites
- Node.js `v20+` (verified on `v22.23.2`)
- PostgreSQL `15+` (or Docker with `docker-compose.yml`)
- Optional: Redis `7+` and a Google Gemini API key (`GEMINI_API_KEY`)

## Quick Start

### 1. Start PostgreSQL & Redis (Docker)
```powershell
docker compose up -d
```

### 2. Configure Environment
Review `backend/.env` (created from `backend/.env.example`):
- `DATABASE_URL=postgresql://krikbuzz:krikbuzz_password@localhost:5432/krikbuzz_live`
- `JWT_SECRET=<your-secret>`
- `GEMINI_API_KEY=<your-gemini-api-key>` (optional for local boot; required for live Gemini calls)
- `ADMIN_EMAIL=admin@krikbuzz.live` / `ADMIN_PASSWORD=Admin@12345`

### 3. Install Dependencies, Migrate & Seed
```powershell
cd backend
npm install
npm run migrate
npm run seed
npm run dev
```

In a second terminal:
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Running Tests
```powershell
cd backend
npm test
```
- `tests/unit.test.js` & `tests/aiAndReplay.test.js`: Run without external DB dependencies.
- `tests/integration.test.js`: Runs full API, Auth/RBAC, Prediction, Chat, WebSocket replay, and 50-client load tests against PostgreSQL when `DATABASE_URL` is reachable.

## Documentation
- [System Architecture](docs/architecture.md)
- [API Reference](docs/api.md)
- [Technical Walkthrough](docs/walkthrough.md)
