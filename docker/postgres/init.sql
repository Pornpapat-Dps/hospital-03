-- Runs once when the PostgreSQL volume is first created.
CREATE TABLE patient (
  hn VARCHAR(50) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  lastname VARCHAR(255),
  gender VARCHAR(10),
  date_of_birth DATE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE device (
  device_id VARCHAR(100) PRIMARY KEY,
  location VARCHAR(100),
  model VARCHAR(100),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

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
  ('sensor-004', 'Demo Bed 4', 'Simulated Sensor');

CREATE TABLE device_active_period (
  id BIGSERIAL PRIMARY KEY,
  device_id VARCHAR(100) NOT NULL REFERENCES device(device_id) ON DELETE RESTRICT,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ
);
CREATE INDEX idx_device_active_period_lookup ON device_active_period(device_id, started_at, ended_at);
INSERT INTO device_active_period (device_id, started_at)
SELECT device_id, created_at FROM device;

CREATE TABLE assign_device (
  id SERIAL PRIMARY KEY,
  hn VARCHAR(50) NOT NULL REFERENCES patient(hn) ON UPDATE CASCADE ON DELETE RESTRICT,
  device_id VARCHAR(100) NOT NULL REFERENCES device(device_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  patient_name VARCHAR(255) NOT NULL,
  patient_lastname VARCHAR(255),
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  assigned_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  discharged_at TIMESTAMPTZ
);

-- Fictional scenario beds: normal, slow pulse, fast pulse, and fall.
INSERT INTO assign_device (hn, device_id, patient_name, patient_lastname)
SELECT p.hn, d.device_id, p.name, p.lastname
FROM (VALUES
  ('DEMO-001', 'sensor-001'), ('DEMO-002', 'sensor-002'),
  ('DEMO-003', 'sensor-003'), ('DEMO-004', 'sensor-004')
) AS demo(hn, device_id)
JOIN patient p ON p.hn = demo.hn
JOIN device d ON d.device_id = demo.device_id;

CREATE TYPE user_role AS ENUM ('admin', 'doctor', 'nurse', 'staff');
CREATE TABLE users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  employee_id VARCHAR(20) UNIQUE,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100),
  email VARCHAR(150) UNIQUE,
  role user_role NOT NULL DEFAULT 'nurse',
  department VARCHAR(100),
  ward VARCHAR(100),
  station VARCHAR(100),
  is_active BOOLEAN DEFAULT TRUE,
  last_login TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_employee_id ON users(employee_id);
