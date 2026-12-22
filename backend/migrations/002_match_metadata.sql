ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS category VARCHAR(30) NOT NULL DEFAULT 'International',
  ADD COLUMN IF NOT EXISTS series_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS venue VARCHAR(150),
  ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS result_summary TEXT;

UPDATE matches
SET category = 'International',
    series_name = COALESCE(series_name, 'Border-Gavaskar T20I Series'),
    venue = COALESCE(venue, 'Melbourne Cricket Ground')
WHERE slug = 'demo';
