ALTER TABLE applications ADD COLUMN IF NOT EXISTS cancel_reason  TEXT;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS discharge_note BOOLEAN DEFAULT false;

UPDATE applications SET status = 'DISCHARGED' WHERE status = 'SETTLED';
