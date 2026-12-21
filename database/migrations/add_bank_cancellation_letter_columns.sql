ALTER TABLE applications ADD COLUMN IF NOT EXISTS bank_cancellation_letter      BOOLEAN DEFAULT false;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS bank_cancellation_letter_path TEXT;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS bank_cancellation_letter_name TEXT;
