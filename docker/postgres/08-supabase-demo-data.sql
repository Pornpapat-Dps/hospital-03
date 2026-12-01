-- Fictional demo data for the existing hospital-03 Supabase schema.
-- Run in Supabase SQL Editor. Safe to run again; existing assignments are preserved.
BEGIN;

INSERT INTO public.patient (hn, name, lastname, gender, date_of_birth)
VALUES
  ('DEMO-001', 'ผู้ป่วยตัวอย่าง', 'หนึ่ง', 'female', DATE '1990-04-12'),
  ('DEMO-002', 'ผู้ป่วยตัวอย่าง', 'สอง', 'male', DATE '1984-09-23'),
  ('DEMO-003', 'ผู้ป่วยตัวอย่าง', 'สาม', 'female', DATE '1978-02-05'),
  ('DEMO-004', 'ผู้ป่วยตัวอย่าง', 'สี่', 'male', DATE '1993-07-18')
ON CONFLICT (hn) DO NOTHING;

INSERT INTO public.device (device_id, location, model)
VALUES
  ('sensor-001', 'เตียงตัวอย่าง 1', 'Simulated Sensor'),
  ('sensor-002', 'เตียงตัวอย่าง 2', 'Simulated Sensor'),
  ('sensor-003', 'เตียงตัวอย่าง 3', 'Simulated Sensor'),
  ('sensor-004', 'เตียงตัวอย่าง 4', 'Simulated Sensor')
ON CONFLICT (device_id) DO NOTHING;

INSERT INTO public.device_active_period (device_id, started_at)
SELECT d.device_id, now() - interval '25 hours'
FROM public.device d
WHERE d.device_id IN ('sensor-001', 'sensor-002', 'sensor-003', 'sensor-004')
  AND NOT EXISTS (
    SELECT 1 FROM public.device_active_period p
    WHERE p.device_id = d.device_id AND p.ended_at IS NULL
  );

INSERT INTO public.assign_device
  (hn, device_id, patient_name, patient_lastname, status, assigned_at)
SELECT p.hn, d.device_id, p.name, p.lastname, 'active', now() - interval '25 hours'
FROM (VALUES
  ('DEMO-001', 'sensor-001'),
  ('DEMO-002', 'sensor-002'),
  ('DEMO-003', 'sensor-003'),
  ('DEMO-004', 'sensor-004')
) AS pair(hn, device_id)
JOIN public.patient p ON p.hn = pair.hn AND p.active = true
JOIN public.device d ON d.device_id = pair.device_id AND d.active = true
WHERE NOT EXISTS (
  SELECT 1 FROM public.assign_device a
  WHERE a.device_id = d.device_id AND a.status = 'active'
)
AND NOT EXISTS (
  SELECT 1 FROM public.assign_device a
  WHERE a.hn = p.hn AND a.status = 'active'
);

-- One point per minute for the last 24 hours, only for the matching fictional
-- demo assignments. Existing demo readings in this window adopt these scenarios.
INSERT INTO public.sensor_reading
  (device_id, recorded_at, heart_rate, temperature, battery_percent, posture)
SELECT a.device_id, t.recorded_at,
       CASE n.device_id
         WHEN 'sensor-002' THEN 48 + (extract(epoch FROM t.recorded_at)::bigint / 60 % 8)::int
         WHEN 'sensor-003' THEN 112 + (extract(epoch FROM t.recorded_at)::bigint / 60 % 14)::int
         ELSE 72 + (extract(epoch FROM t.recorded_at)::bigint / 60 % 13)::int
       END,
       round((36.4 + (extract(epoch FROM t.recorded_at)::bigint / 60 % 8) * 0.1)::numeric, 1)::double precision,
       55 + (extract(epoch FROM t.recorded_at)::bigint / 3600 % 41)::int,
       CASE n.device_id
         WHEN 'sensor-004' THEN 3
         WHEN 'sensor-003' THEN 2
         WHEN 'sensor-002' THEN 0
         ELSE (extract(epoch FROM t.recorded_at)::bigint / 60 % 3)::int
       END
FROM public.assign_device a
JOIN (VALUES
  ('sensor-001', 'DEMO-001'), ('sensor-002', 'DEMO-002'),
  ('sensor-003', 'DEMO-003'), ('sensor-004', 'DEMO-004')
) AS n(device_id, demo_hn) ON n.device_id = a.device_id AND n.demo_hn = a.hn
JOIN public.device d ON d.device_id = a.device_id AND d.active = true
JOIN public.patient p ON p.hn = a.hn AND p.active = true
CROSS JOIN LATERAL generate_series(
  date_trunc('minute', greatest(a.assigned_at, now() - interval '24 hours')) + interval '1 minute',
  date_trunc('minute', now()),
  interval '1 minute'
) AS t(recorded_at)
WHERE a.status = 'active'
ON CONFLICT (device_id, recorded_at) DO UPDATE SET
  heart_rate = EXCLUDED.heart_rate,
  temperature = EXCLUDED.temperature,
  battery_percent = EXCLUDED.battery_percent,
  posture = EXCLUDED.posture;

-- Replace the minute-by-minute cloud simulator; keep the existing Cron job ID.
CREATE OR REPLACE FUNCTION public.generate_demo_readings() RETURNS void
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
  ON CONFLICT (device_id, recorded_at) DO UPDATE SET
    heart_rate = EXCLUDED.heart_rate,
    temperature = EXCLUDED.temperature,
    battery_percent = EXCLUDED.battery_percent,
    posture = EXCLUDED.posture;
$$;
REVOKE ALL ON FUNCTION public.generate_demo_readings() FROM PUBLIC;

-- Ensure a fresh value appears immediately, then Supabase Cron continues each minute.
SELECT public.generate_demo_readings();
COMMIT;

SELECT d.device_id, d.location, a.hn, a.patient_name,
       count(r.recorded_at) AS readings_24h,
       max(r.recorded_at) AS latest_reading
FROM public.device d
LEFT JOIN public.assign_device a ON a.device_id = d.device_id AND a.status = 'active'
LEFT JOIN public.sensor_reading r ON r.device_id = d.device_id
  AND r.recorded_at >= now() - interval '24 hours'
WHERE d.device_id IN ('sensor-001', 'sensor-002', 'sensor-003', 'sensor-004')
GROUP BY d.device_id, d.location, a.hn, a.patient_name
ORDER BY d.device_id;
