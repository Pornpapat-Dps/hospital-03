-- Apply once to an existing local Docker PostgreSQL volume.
-- Only fictional DEMO rows are inserted; current assignments are preserved.
INSERT INTO patient (hn, name, lastname) VALUES
  ('DEMO-001', 'ผู้ป่วยตัวอย่าง', 'หนึ่ง'),
  ('DEMO-002', 'ผู้ป่วยตัวอย่าง', 'สอง'),
  ('DEMO-003', 'ผู้ป่วยตัวอย่าง', 'สาม'),
  ('DEMO-004', 'ผู้ป่วยตัวอย่าง', 'สี่')
ON CONFLICT (hn) DO NOTHING;

INSERT INTO device (device_id, location, model) VALUES
  ('sensor-001', 'Demo Bed 1', 'Simulated Sensor'),
  ('sensor-002', 'Demo Bed 2', 'Simulated Sensor'),
  ('sensor-003', 'Demo Bed 3', 'Simulated Sensor'),
  ('sensor-004', 'Demo Bed 4', 'Simulated Sensor')
ON CONFLICT (device_id) DO NOTHING;

INSERT INTO device_active_period (device_id, started_at)
SELECT d.device_id, now()
FROM device d
WHERE d.device_id IN ('sensor-001', 'sensor-002', 'sensor-003', 'sensor-004')
  AND NOT EXISTS (
    SELECT 1 FROM device_active_period period
    WHERE period.device_id = d.device_id AND period.ended_at IS NULL
  );

INSERT INTO assign_device (hn, device_id, patient_name, patient_lastname, status)
SELECT p.hn, d.device_id, p.name, p.lastname, 'active'
FROM (VALUES
  ('DEMO-001', 'sensor-001'), ('DEMO-002', 'sensor-002'),
  ('DEMO-003', 'sensor-003'), ('DEMO-004', 'sensor-004')
) AS demo(hn, device_id)
JOIN patient p ON p.hn = demo.hn AND p.active = true
JOIN device d ON d.device_id = demo.device_id AND d.active = true
WHERE NOT EXISTS (
  SELECT 1 FROM assign_device a WHERE a.device_id = d.device_id AND a.status = 'active'
)
AND NOT EXISTS (
  SELECT 1 FROM assign_device a WHERE a.hn = p.hn AND a.status = 'active'
);
