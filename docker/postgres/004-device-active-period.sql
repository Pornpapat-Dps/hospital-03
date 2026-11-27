-- Apply to an existing volume before starting the version with pause/resume controls.
CREATE TABLE IF NOT EXISTS device_active_period (
  id BIGSERIAL PRIMARY KEY,
  device_id VARCHAR(100) NOT NULL REFERENCES device(device_id) ON DELETE RESTRICT,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_device_active_period_lookup ON device_active_period(device_id, started_at, ended_at);
INSERT INTO device_active_period (device_id, started_at, ended_at)
SELECT d.device_id, d.created_at, d.archived_at
FROM device d
WHERE NOT EXISTS (SELECT 1 FROM device_active_period p WHERE p.device_id = d.device_id);
