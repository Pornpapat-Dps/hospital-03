-- Apply once to an existing PostgreSQL volume without resetting patient history.
ALTER TABLE patient ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE patient ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
