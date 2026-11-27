-- Apply to an existing PostgreSQL volume without resetting data.
ALTER TABLE device ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE device ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
