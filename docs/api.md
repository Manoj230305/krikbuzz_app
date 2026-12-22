# Krikbuzz Live — REST & WebSocket API Reference

Base URL: `http://localhost:5000`

## Health
### `GET /api/health`
Returns `{ "status": "ok" }`.

## Authentication
### `POST /api/auth/signup`
Public registration (always assigns `role: "fan"`).
- Request: `{ "name": "User", "email": "user@example.com", "password": "password123" }`
- Response (`201`): `{ "token": "<JWT>", "user": { "id", "name", "email", "role" } }`

### `POST /api/auth/login`
- Request: `{ "email": "user@example.com", "password": "password123" }`
- Response (`200`): `{ "token": "<JWT>", "user": { "id", "name", "email", "role" } }`

### `GET /api/auth/me`
- Headers: `Authorization: Bearer <JWT>`
- Response (`200`): `{ "user": { ... } }`

## Matches & Deliveries
### `GET /api/matches`
Returns all matches with live scoreboard, recent balls, and simulator status.

### `GET /api/matches/:id`
Returns detailed match state for `demo` (slug or UUID), including active innings batting/bowling tables and partnerships.

### `GET /api/matches/:id/balls?since=<seq>`
Returns `{ "matchId": "demo", "since": <seq>, "lastSeq": <seq>, "balls": [...] }` in ascending `seq` order.

## WebSocket Endpoint
### `WS /ws?matchId=demo&since=<seq>`
- Replays all deliveries with `seq > since` in ascending order, transitions seamlessly to live mode (`sync_complete` event), and streams:
  - `ball`: `{ "type": "ball", "seq", "matchId", "innings", "over", "ball", "runs", "wicket", ... }`
  - `commentary`: `{ "type": "commentary", "seq", "matchId", "text" }`
  - `chat`: `{ "type": "chat", "matchId", "message": { ... } }`
  - `leaderboard`: `{ "type": "leaderboard", "matchId", "innings", "over", "actualRuns" }`
  - `match_state`: `{ "type": "match_state", "matchId", "transition": { ... } }`

## Predictions & Leaderboard
### `POST /api/matches/:id/predictions` (Authenticated)
- Request: `{ "innings": 1, "over": 12, "bucket": "6-10" }` (`0-5`, `6-10`, `11+`)
- Enforces lock once over starts (`409`) and one prediction per fan per over per cycle (`409`).
- Scoring: `10` pts exact bucket, `3` pts adjacent bucket, `0` pts otherwise.

### `GET /api/matches/:id/predictions` (Authenticated)
Returns the current user's prediction history.

### `GET /api/matches/:id/leaderboard`
Returns PostgreSQL-computed standings sorted by `totalPoints DESC`.

## Fan Chat
### `GET /api/matches/:id/chat`
Returns recent approved messages.

### `POST /api/matches/:id/chat` (Authenticated)
- Request: `{ "text": "What a great over!" }`
- Rate limit: max 5 messages per 10s rolling window (`429`).
- AI Moderation: abusive/hateful messages rejected with HTTP `422` and neither saved nor broadcast.

## Ask the Match (Grounded AI)
### `POST /api/matches/:id/ask` (Authenticated)
- Request: `{ "question": "Who is the top scorer?" }`
- Response (`200`): `{ "answer": "...", "intent": "top_scorer", "grounded": true }`

## Admin Operations (Admin JWT Required)
### `POST /api/matches/:id/simulate`
- Request: `{ "action": "start" | "stop" | "restart" | "step" }`
- Returns `403` for non-admin users.

### `GET /api/admin/status`
Returns live match telemetry, simulator status, connected WebSocket fan count, and AI commentary queue counts.
