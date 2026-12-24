ALTER TABLE match_cycles
  ADD COLUMN IF NOT EXISTS toss_winner VARCHAR(100),
  ADD COLUMN IF NOT EXISTS toss_decision VARCHAR(10) CHECK (toss_decision IN ('bat', 'bowl')),
  ADD COLUMN IF NOT EXISTS toss_summary TEXT;
