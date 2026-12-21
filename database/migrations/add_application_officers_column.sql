ALTER TABLE applications ADD COLUMN IF NOT EXISTS officers JSONB DEFAULT '[]'::jsonb;
