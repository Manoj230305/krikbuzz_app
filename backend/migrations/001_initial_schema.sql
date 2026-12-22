CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(100) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'fan' CHECK (role IN ('fan', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(64) NOT NULL UNIQUE,
  team_a VARCHAR(100) NOT NULL,
  team_b VARCHAR(100) NOT NULL,
  format VARCHAR(20) NOT NULL DEFAULT 'T20',
  status VARCHAR(30) NOT NULL DEFAULT 'live' CHECK (status IN ('scheduled', 'live', 'innings_break', 'completed')),
  current_innings INT NOT NULL DEFAULT 1 CHECK (current_innings IN (1, 2)),
  current_cycle_id UUID,
  last_seq BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS match_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  cycle_number INT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'completed')),
  current_innings INT NOT NULL DEFAULT 1 CHECK (current_innings IN (1, 2)),
  target_runs INT,
  winner VARCHAR(100),
  result_summary TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  UNIQUE (match_id, cycle_number)
);

CREATE TABLE IF NOT EXISTS innings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  cycle_id UUID NOT NULL REFERENCES match_cycles(id) ON DELETE CASCADE,
  innings_number INT NOT NULL CHECK (innings_number IN (1, 2)),
  batting_team VARCHAR(100) NOT NULL,
  bowling_team VARCHAR(100) NOT NULL,
  total_runs INT NOT NULL DEFAULT 0 CHECK (total_runs >= 0),
  wickets INT NOT NULL DEFAULT 0 CHECK (wickets BETWEEN 0 AND 10),
  legal_balls INT NOT NULL DEFAULT 0 CHECK (legal_balls BETWEEN 0 AND 120),
  striker_name VARCHAR(100) NOT NULL,
  non_striker_name VARCHAR(100) NOT NULL,
  current_bowler_name VARCHAR(100) NOT NULL,
  last_bowler_name VARCHAR(100),
  next_batter_index INT NOT NULL DEFAULT 2,
  status VARCHAR(20) NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cycle_id, innings_number)
);

CREATE TABLE IF NOT EXISTS player_innings_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  innings_id UUID NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
  player_name VARCHAR(100) NOT NULL,
  team VARCHAR(100) NOT NULL,
  role_type VARCHAR(20) NOT NULL CHECK (role_type IN ('batting', 'bowling')),
  batting_order INT,
  runs INT NOT NULL DEFAULT 0,
  balls_faced INT NOT NULL DEFAULT 0,
  fours INT NOT NULL DEFAULT 0,
  sixes INT NOT NULL DEFAULT 0,
  is_out BOOLEAN NOT NULL DEFAULT FALSE,
  dismissal_type VARCHAR(50),
  legal_balls_bowled INT NOT NULL DEFAULT 0,
  runs_conceded INT NOT NULL DEFAULT 0,
  wickets_taken INT NOT NULL DEFAULT 0,
  UNIQUE (innings_id, player_name, role_type)
);

CREATE TABLE IF NOT EXISTS partnerships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  innings_id UUID NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
  wicket_number INT NOT NULL,
  batter_1 VARCHAR(100) NOT NULL,
  batter_2 VARCHAR(100) NOT NULL,
  runs INT NOT NULL DEFAULT 0,
  balls INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (innings_id, wicket_number)
);

CREATE TABLE IF NOT EXISTS balls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  cycle_id UUID NOT NULL REFERENCES match_cycles(id) ON DELETE CASCADE,
  innings_id UUID NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
  seq BIGINT NOT NULL,
  innings_number INT NOT NULL CHECK (innings_number IN (1, 2)),
  over_number INT NOT NULL CHECK (over_number BETWEEN 1 AND 20),
  ball_number INT NOT NULL CHECK (ball_number BETWEEN 1 AND 6),
  batter VARCHAR(100) NOT NULL,
  bowler VARCHAR(100) NOT NULL,
  bat_runs INT NOT NULL DEFAULT 0 CHECK (bat_runs >= 0),
  extras INT NOT NULL DEFAULT 0 CHECK (extras >= 0),
  total_runs INT NOT NULL DEFAULT 0 CHECK (total_runs >= 0),
  extra_type VARCHAR(20) NOT NULL DEFAULT 'none' CHECK (extra_type IN ('none', 'wide', 'noball')),
  is_legal BOOLEAN NOT NULL,
  is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
  wicket_type VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, seq)
);

CREATE TABLE IF NOT EXISTS ai_commentary (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ball_id UUID NOT NULL UNIQUE REFERENCES balls(id) ON DELETE CASCADE,
  commentary TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  cycle_id UUID NOT NULL REFERENCES match_cycles(id) ON DELETE CASCADE,
  innings INT NOT NULL CHECK (innings IN (1, 2)),
  over INT NOT NULL CHECK (over BETWEEN 1 AND 20),
  bucket VARCHAR(10) NOT NULL CHECK (bucket IN ('0-5', '6-10', '11+')),
  points INT CHECK (points IN (0, 3, 10)),
  actual_runs INT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scored')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  scored_at TIMESTAMPTZ,
  UNIQUE (user_id, match_id, cycle_id, innings, over)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  moderation_status VARCHAR(20) NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls (match_id, seq ASC);
CREATE INDEX IF NOT EXISTS idx_balls_innings_over ON balls (innings_id, over_number);
CREATE INDEX IF NOT EXISTS idx_ai_commentary_status ON ai_commentary (status, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_predictions_cycle_innings_over ON predictions (match_id, cycle_id, innings, over, status);
CREATE INDEX IF NOT EXISTS idx_predictions_leaderboard ON predictions (match_id, user_id, status);
CREATE INDEX IF NOT EXISTS idx_chat_match_created ON chat_messages (match_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_rate_limit ON chat_messages (user_id, match_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_player_stats_innings ON player_innings_stats (innings_id, role_type);
