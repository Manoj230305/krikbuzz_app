# Krikbuzz Live — Live Cricket Match Centre with AI

Krikbuzz Live is a real-time T20 cricket web application built with **React + Vite + Tailwind CSS**, **Node.js + Express**, **PostgreSQL**, **Native WebSockets (`ws`)**, **Google Gemini AI**, and optional **Redis Pub/Sub**.

Fans can watch live ball-by-ball updates, predict runs for upcoming overs, compete on a live leaderboard, chat with AI moderation, and ask AI questions backed strictly by verified database stats.

---

## Why Demo Start / Stop Is Admin-Controlled

- Every simulated delivery triggers asynchronous **Google Gemini AI** ball-by-ball commentary (plus **Ask the Match** and **Fan Chat Moderation**).
- Because this project runs on the **free tier of the Gemini API**, leaving the simulator running nonstop 24/7 would quickly burn through the free-tier API quota/credits.
- To protect free-tier API usage:
  - **The match stays paused by default (`SIMULATOR_AUTO_START=false`) when the backend starts** and will not generate balls automatically until an admin clicks **Start**.
  - **Only an Admin can Start, Stop, or Restart** the live `demo` match (protected server-side by JWT + `admin` role middleware).
  - Once Innings 2 finishes, the match marks itself **`completed`** and displays the final match result instead of restarting endlessly, until an admin clicks **New Match / Start** (or **Restart**).
  - Controls are available directly in the top navigation bar (**Demo Start / Stop**) and in the **Admin Console** (`/admin`).

---

## Pre-Seeded Admin Account (For Testing & Demo)

When the backend starts (or when you run `npm run seed`), a default **Admin** account and sample matches (`demo` India vs Australia, plus completed/upcoming IPL & International fixtures) are automatically seeded into PostgreSQL so you can test every feature right away.

| Field | Value |
| --- | --- |
| **Quick Admin Login URL** | `http://localhost:5173/admin/login` |
| **Admin Email** | `admin@krikbuzz.live` |
| **Admin Password** | `Admin@12345` |
| **Admin Console** | `http://localhost:5173/admin` |

> **Easy Testing Tip:** Open **`/admin/login`** in your browser — the pre-seeded admin credentials are already filled in, so you only need to click **Login as Admin** to sign in and control the live demo simulator or view **Live Users** and **Registered Users** counts in `/admin`.
>
> Normal fans can register at `/signup` (public signups always receive the `fan` role).

---

## Core Features

- **Live Match Centre (`demo`)**: Weighted T20 ball simulator (~2.5s per ball) with full cricket rules (legal balls vs wides/no-balls, strike rotation, wickets, overs, run rate, target, innings break, and final result).
- **Real-Time WebSocket Replay (`/ws?matchId=demo&since=<seq>`)**: Race-free buffered replay-to-live handoff so reconnecting fans never miss or duplicate deliveries.
- **Over Predictions & Leaderboard**: Fans predict `0-5`, `6-10`, or `11+` runs before each over locks; scored transactionally (`10` exact, `3` adjacent, `0` miss).
- **AI-Moderated Fan Chat**: Enforces 5 messages per 10-second rolling window and Gemini moderation (blocks abuse with HTTP `422`).
- **Ask the Match (Grounded AI)**: Maps questions to predefined PostgreSQL queries so Gemini only answers from verified match data and refuses unsupported questions.
- **All Matches & Themes**: View Live, Completed, and Upcoming IPL & International matches (`/matches`) with Light and Dark mode support.

---

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Axios, Context API, Lucide Icons
- **Backend**: Node.js, Express.js, JWT (`jsonwebtoken`), `bcryptjs`, `ws` (native WebSockets), `@google/genai`
- **Database & Scaling**: PostgreSQL 16 (UUID PKs, foreign keys, check/unique constraints, ACID transactions), Redis 7 (optional Pub/Sub)
- **Testing**: Vitest, Supertest

---

## Prerequisites

- **Node.js** `v20+` (verified on `v22.23.2`)
- **PostgreSQL** `15+` (or **Docker Desktop** using the included `docker-compose.yml`)
- Optional: **Redis** `7+` and a **Google Gemini API key** (`GEMINI_API_KEY`)

---

## Quick Start

### 1. Start PostgreSQL & Redis (Docker)
Make sure Docker Desktop is running, then run from the project root:
```powershell
docker compose up -d
```

### 2. Configure Backend Environment
Review `backend/.env` (template at `backend/.env.example`):
```env
PORT=5000
NODE_ENV=development
DATABASE_URL=postgresql://krikbuzz:krikbuzz_password@localhost:5432/krikbuzz_live
JWT_SECRET=change_this_to_a_long_secure_random_secret_in_production
ADMIN_NAME=Krikbuzz Admin
ADMIN_EMAIL=admin@krikbuzz.live
ADMIN_PASSWORD=Admin@12345
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
SIMULATOR_INTERVAL_MS=2500
SIMULATOR_AUTO_START=false
FRONTEND_ORIGIN=http://localhost:5173
```

### 3. Install Dependencies, Migrate, Seed & Start Backend
```powershell
cd backend
npm install
npm run migrate
npm run seed
npm run dev
```

### 4. Start Frontend (Second Terminal)
```powershell
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.
To start/stop the live demo match, open **`http://localhost:5173/admin/login`**, click **Login as Admin**, and use the **Demo Start / Stop** button in the top navigation bar or the **Admin Console** (`/admin`).

---

## Running Tests

Make sure Docker PostgreSQL (`docker compose up -d`) is running, then run:
```powershell
cd backend
npm test
```
- `tests/unit.test.js` & `tests/aiAndReplay.test.js`: Cricket rules, AI grounding, moderation, and replay ordering unit tests.
- `tests/integration.test.js`: Full API, Auth/RBAC, Predictions, Chat rate limits & 422 moderation, WebSocket `?since=<seq>` replay, match completion/new cycle, and 50-client simultaneous WebSocket load tests against PostgreSQL.

Frontend production build check:
```powershell
cd frontend
npm run build
```

---

## Documentation & Diagrams

All system diagrams (architecture, database schema, and workflow) along with their detailed explanations and technical walkthroughs are available in the [`docs/`](docs/) folder:

- [System Architecture & Explanations](docs/architecture.md)
- [API Reference](docs/api.md)
- [Technical Walkthrough & Scaling Q&A](docs/walkthrough.md)
- [System Architecture Diagram](docs/Architecture_Diagram.png)
- [Database Schema (ERD) Diagram](docs/database_scheme_diagram.png)
- [Workflow Diagram](docs/Workflow_Diagram.png)
