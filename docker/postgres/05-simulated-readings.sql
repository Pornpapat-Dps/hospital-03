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

-- Supabase Cron can call this function every minute. It writes only for active,
-- assigned devices. The simulator is fictional and must not be used for care.
CREATE OR REPLACE FUNCTION generate_demo_readings() RETURNS void
LANGUAGE sql SET search_path = public AS $$
  INSERT INTO sensor_reading (device_id, recorded_at, heart_rate, temperature, battery_percent, posture)
  SELECT d.device_id, date_trunc('minute', now()),
         65 + floor(random() * 36)::integer,
         round((36 + random() * 1.8)::numeric, 1)::double precision,
         20 + floor(random() * 81)::integer,
         CASE WHEN random() < 0.005 THEN 3 ELSE floor(random() * 3)::integer END
  FROM device d
  JOIN assign_device a ON a.device_id = d.device_id AND a.status = 'active'
  WHERE d.active = true
  ON CONFLICT (device_id, recorded_at) DO NOTHING;
$$;
REVOKE ALL ON FUNCTION generate_demo_readings() FROM PUBLIC;

-- Run separately in Supabase SQL Editor after enabling Cron:
-- SELECT cron.schedule('demo-readings', '* * * * *', 'SELECT public.generate_demo_readings()');
-- Optional retention: SELECT cron.schedule('demo-retention', '0 2 * * *',
--   $$DELETE FROM public.sensor_reading WHERE recorded_at < now() - interval '30 days'$$);
