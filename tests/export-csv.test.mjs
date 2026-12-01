import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSensorCsv } from '../src/lib/export-csv.js';

test('export CSV keeps machine-readable time and escapes spreadsheet text', () => {
  const csv = generateSensorCsv([
    { _time: '2026-12-01T08:00:00.000Z', heart_rate: 52, temperature: 36.7, BatteryPercent: 80, posture: 0 },
    { _time: '2026-12-01T08:01:00.000Z', heart_rate: 118, temperature: 37.1, BatteryPercent: 79, posture: 3 },
  ], { deviceId: 'sensor-002', patientName: '=SUM(1,2) "demo"', hn: 'DEMO-002' });

  assert.match(csv, /^timestamp_utc,heart_rate_bpm,temperature_c,battery_percent,posture_code,posture,patient_name,hn,device_id\r\n/);
  assert.match(csv, /"2026-12-01T08:00:00.000Z","52","36.7","80","0","นอนหรือนั่งพัก"/);
  assert.match(csv, /"2026-12-01T08:01:00.000Z","118","37.1","79","3","ล้ม"/);
  assert.match(csv, /"'=SUM\(1,2\) ""demo"""/);
  assert.equal(csv.split('\r\n').length, 4);
});
