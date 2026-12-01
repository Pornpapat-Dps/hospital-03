-- Optional cloud mode. Apply after init.sql and 02-auth.sql on a fresh Supabase project.
CREATE TABLE IF NOT EXISTS sensor_reading (
  device_id VARCHAR(100) NOT NULL REFERENCES device(device_id) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  heart_rate INTEGER NOT NULL,
  temperature DOUBLE PRECISION NOT NULL,
  battery_percent INTEGER NOT NULL,
  posture INTEGER NOT NULL,
  PRIMARY KEY (device_id, recorded_at)
);

CREATE INDEX IF NOT EXISTS sensor_reading_time_idx ON sensor_reading (recorded_at DESC);

-- The application connects server-side over PostgreSQL. No browser Data API
-- role needs access to these tables.
ALTER TABLE sensor_reading ENABLE ROW LEVEL SECURITY;

-- Supabase Cron calls this every minute. Four explicitly paired demo devices show
-- normal, slow, fast, and fall scenarios; other devices keep normal demo values.
-- This simulator is fictional and must not be used for care.
CREATE OR REPLACE FUNCTION generate_demo_readings() RETURNS void
LANGUAGE sql SET search_path = public AS $$
  INSERT INTO sensor_reading (device_id, recorded_at, heart_rate, temperature, battery_percent, posture)
  SELECT d.device_id, date_trunc('minute', now()),
         CASE
           WHEN d.device_id = 'sensor-002' AND a.hn = 'DEMO-002' THEN 48 + floor(random() * 8)::integer
           WHEN d.device_id = 'sensor-003' AND a.hn = 'DEMO-003' THEN 112 + floor(random() * 14)::integer
           ELSE 72 + floor(random() * 13)::integer
         END,
         round((36.4 + random() * 0.7)::numeric, 1)::double precision,
         55 + floor(random() * 41)::integer,
         CASE
           WHEN d.device_id = 'sensor-004' AND a.hn = 'DEMO-004' THEN 3
           WHEN d.device_id = 'sensor-003' AND a.hn = 'DEMO-003' THEN 2
           WHEN d.device_id = 'sensor-002' AND a.hn = 'DEMO-002' THEN 0
           ELSE floor(random() * 3)::integer
         END
  FROM device d
  JOIN assign_device a ON a.device_id = d.device_id AND a.status = 'active'
  JOIN patient p ON p.hn = a.hn AND p.active = true
  WHERE d.active = true
  ON CONFLICT (device_id, recorded_at) DO NOTHING;
$$;
REVOKE ALL ON FUNCTION generate_demo_readings() FROM PUBLIC;

-- Run separately in Supabase SQL Editor after enabling Cron:
-- SELECT cron.schedule('demo-readings', '* * * * *', 'SELECT public.generate_demo_readings()');
-- Optional retention: SELECT cron.schedule('demo-retention', '0 2 * * *',
--   $$DELETE FROM public.sensor_reading WHERE recorded_at < now() - interval '30 days'$$);
