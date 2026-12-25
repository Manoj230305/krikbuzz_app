# Krikbuzz Live — Live Cricket Match Centre with AI

Krikbuzz Live is a real-time T20 cricket web application built with **React + Vite + Tailwind CSS**, **Node.js + Express**, **PostgreSQL**, **Native WebSockets (`ws`)**, **Google Gemini AI**, and optional **Redis Pub/Sub**.

Fans can watch live ball-by-ball updates, predict runs for upcoming overs, compete on a live leaderboard, chat with AI moderation, and ask AI questions backed strictly by verified database stats.

---

## Live Links & Demo Access

| Environment | Normal Fan App | Quick Admin Login | Admin Console |
| --- | --- | --- | --- |
| **Production (Vercel)** | https://krikbuzz-app.vercel.app | https://krikbuzz-app.vercel.app/admin/login | https://krikbuzz-app.vercel.app/admin |
| **Local Development** | http://localhost:5173 | http://localhost:5173/admin/login | http://localhost:5173/admin |

> **Note for Live Hosting (Render Free Tier):** If the backend has been idle for 15+ minutes, the first request may take ~30–50 seconds while Render wakes up the server. Wait a few seconds and refresh once.

---

## Complete Application Walkthrough (Start Here)

Follow these steps from start to finish to run and test the entire application:

### Step 1: Open the Admin Login Link & Sign In
1. Open the Admin Login link:
   - Production: **`https://krikbuzz-app.vercel.app/admin/login`**
   - Local: **`http://localhost:5173/admin/login`**
2. The pre-seeded admin credentials are **already filled in** on this page:
   - **Email**: `admin@krikbuzz.live`
   - **Password**: `Admin@12345`
3. Click **Login as Admin** — you will be logged in with JWT authentication and redirected automatically to the **Admin Console** (`/admin`).

### Step 2: Start (or Restart) the Demo Match as Admin
1. Inside `/admin` (**Admin Control Centre**), you can see:
   - **Demo Match Score**, **Simulator Status** (`PAUSED` or `RUNNING`), **Registered Users**, **Live Users** (active WebSocket connections), and **Recent Delivery History**.
2. *(Optional)* To start from a fresh `0/0` match with a new coin toss:
   - Click **Restart Match Cycle** — the backend flips a coin for the **Toss** (e.g., *India won the toss and opted to bat*), resets the score to `0/0` in `PAUSED` mode, and waits for you to start.
3. Click **Start** (or **Start New Match** if a match is `Completed`) — the backend simulator begins generating weighted T20 deliveries every ~2.5 seconds (`Bowl 1 Ball` also lets you bowl one delivery at a time).

### Step 3: Open the Normal Fan Link & Watch Live
1. Now open the normal application link in the same browser or a separate normal/incognito window:
   - Production: **`https://krikbuzz-app.vercel.app`**
   - Local: **`http://localhost:5173`**
2. On the **Home / Live Match Centre**, watch everything update automatically in real time over WebSockets (`/ws`):
   - Top navbar pill switches to **`Live`** (`India vs Australia • T20I`).
   - Scoreboard updates runs, wickets, overs, current run rate (`RR`), toss decision, striker/non-striker & bowler figures, and the last 6 delivery pills every ~2.5 seconds.
   - Notice that regular fans **cannot** see or access the Admin Start/Stop/Restart controls.

### Step 4: Sign Up or Log In as a Fan
1. Click **Sign Up** (`/signup`) or **Login** (`/login`) in the top-right corner to enter as a normal fan (`fan` role).
2. Public signups always receive the `fan` role so fans can participate in predictions, chat, and Ask AI while admin operations remain server-protected.

### Step 5: Test All Interactive Fan Features
- **Live Commentary & Scorecard Tabs**: View real-time ball events alongside asynchronous Gemini AI commentary lines (non-blocking) and full batting/bowling/partnership tables.
- **Next-Over Predictions (`Predict Next Over`)**: Choose `0–5`, `6–10`, or `11+` runs before the next over starts. Predictions lock on the first ball of that over and automatically award **`10` pts** (exact) or **`3` pts** (adjacent) when the over ends.
- **Live Leaderboard**: Watch fan points and rankings update automatically from PostgreSQL (`Krikbuzz Admin` and admin accounts are excluded from the fan leaderboard).
- **AI-Moderated Fan Chat**: Send cricket messages in real time; abusive messages are blocked by Gemini moderation with HTTP `422`, and sending more than 5 messages within 10 seconds triggers rate limiting.
- **Ask the Match (Grounded AI)**: Ask match questions (e.g., *"Who is the top scorer?"*, *"How many runs has Virat Kohli scored?"*, *"Who is bowling right now?"*, *"What happened in the last over?"*) — all facts come strictly from PostgreSQL, while unrelated/future questions (e.g., *"What will the stock market do tomorrow?"*) are safely refused.
- **All Matches (`/matches`), Profile (`/profile`) & Theme Toggle**: Browse Live, Completed (`MI vs CSK`, `ENG vs SA`), and Upcoming fixtures, check your prediction accuracy on **Profile**, and switch **Light / Dark mode** at the top right.

### Step 6: Match Completion & Stopping the Demo
- When Innings 1 finishes (10 wickets or 20 overs), Innings 2 begins automatically with the calculated **Target** and **Required Run Rate (`RRR`)**.
- When Innings 2 finishes, the match marks itself **`Completed`** and displays the final match result banner (e.g., *India won by 4 runs*).
- Return to **`/admin`** as admin and click **Stop** whenever you finish testing to pause the simulator and save free-tier Gemini API quota.

---

## Why Demo Start / Stop Is Admin-Controlled

- Every simulated delivery triggers asynchronous **Google Gemini AI** ball-by-ball commentary (plus **Ask the Match** and **Fan Chat Moderation**).
- Because this project runs on the **free tier of the Gemini API**, leaving the simulator running nonstop 24/7 would quickly burn through free-tier API quota/credits.
- To protect free-tier API usage:
  - **The match stays paused by default (`SIMULATOR_AUTO_START=false`) when the backend starts** and will not generate balls automatically until an admin clicks **Start**.
  - **Only an Admin can Start, Stop, or Restart** the live `demo` match (protected server-side by JWT + `admin` role middleware).
  - Once Innings 2 finishes, the match marks itself **`completed`** and displays the final result instead of restarting endlessly, until an admin clicks **Start New Match** or **Restart Match Cycle**.
  - Simulator controls are visible **only inside the Admin Console** (`/admin`), never to regular users.

---

## Pre-Seeded Accounts & Sample Data (For Testing)

When the backend starts (or when you run `npm run seed`), it automatically migrates PostgreSQL and seeds:
- **Admin account**: `admin@krikbuzz.live` / `Admin@12345` (pre-filled at `/admin/login`).
- **Live `demo` match**: `India vs Australia` (T20) with coin-toss winner/decision.
- **Additional fixtures**: Completed (`MI vs CSK`, `ENG vs SA`) and upcoming (`RCB vs KKR`, `NZ vs PAK`) matches visible on `/matches`.
- **Sample fans, leaderboard scores & chat messages**: Pre-populated fan leaderboard standings and fan chat messages so the UI is immediately active on first load.

---

## Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Axios, Context API, Lucide Icons
- **Backend**: Node.js, Express.js, JWT (`jsonwebtoken`), `bcryptjs`, `ws` (native WebSockets), `@google/genai`
- **Database & Scaling**: PostgreSQL 16 (UUID PKs, foreign keys, check/unique constraints, ACID transactions), Redis 7 (optional Pub/Sub)
- **Testing**: Vitest, Supertest

---

## Local Setup Guide

### Prerequisites
- **Node.js** `v20+` (verified on `v22.23.2`)
- **PostgreSQL** `15+` (or **Docker Desktop** using `docker-compose.yml`, or **Neon PostgreSQL**)
- Optional: **Redis** `7+` and a **Google Gemini API key** (`GEMINI_API_KEY`)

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

Then follow the **Complete Application Walkthrough** above starting at `http://localhost:5173/admin/login` -> click **Login as Admin** -> click **Start** -> open `http://localhost:5173`.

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
- [Application Walkthrough Video](docs/Application_Walkthrough.mp4)
