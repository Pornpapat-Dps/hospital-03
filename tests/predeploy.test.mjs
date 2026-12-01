import test from 'node:test';
import assert from 'node:assert/strict';
import { getSensorAlerts } from '../src/lib/sensor-alerts.js';
import { staleAfterMs } from '../src/lib/sensor-timing.js';
import { validatePatientInput } from '../src/lib/patient-input.js';

const now = Date.parse('2026-01-01T00:00:00.000Z');
const current = {
  assigned: true,
  hasReading: true,
  timestamp: new Date(now - 5_000).toISOString(),
  heartRate: 80,
  temperature: 36.8,
  batteryPercent: 75,
  posture: 0,
};

test('alerts ignore an unassigned sensor and do not treat stale vitals as live', () => {
  assert.deepEqual(getSensorAlerts({ ...current, assigned: false, heartRate: 130 }, now), []);
  const stale = getSensorAlerts({ ...current, timestamp: new Date(now - staleAfterMs - 1_000).toISOString(), heartRate: 130 }, now);
  assert.equal(stale.length, 1);
  assert.equal(stale[0].severity, 'warning');
  assert.match(stale[0].message, /เก่ากว่า/);
});

test('alerts detect critical readings and low battery at the documented boundaries', () => {
  assert.deepEqual(getSensorAlerts({ ...current, heartRate: 60, temperature: 37.8, batteryPercent: 20 }, now), []);
  const alerts = getSensorAlerts({ ...current, heartRate: 101, temperature: 37.9, batteryPercent: 19, posture: 3 }, now);
  assert.equal(alerts.filter((alert) => alert.severity === 'critical').length, 3);
  assert.equal(alerts.filter((alert) => alert.severity === 'warning').length, 1);
});

test('demo scenarios distinguish movement from slow pulse, fast pulse, and fall', () => {
  assert.deepEqual(getSensorAlerts({ ...current, posture: 2 }, now), []);
  assert.match(getSensorAlerts({ ...current, heartRate: 52, posture: 0 }, now)[0].message, /ชีพจร 52/);
  assert.match(getSensorAlerts({ ...current, heartRate: 118, posture: 2 }, now)[0].message, /ชีพจร 118/);
  const fall = getSensorAlerts({ ...current, posture: 3 }, now);
  assert.equal(fall.length, 1);
  assert.equal(fall[0].severity, 'critical');
  assert.match(fall[0].message, /ล้ม/);
});

test('patient input rejects malformed identifiers and impossible birth dates', () => {
  assert.ok(validatePatientInput({ hn: '../bad', name: 'Demo' }, true).error);
  assert.ok(validatePatientInput({ hn: 'HN001', name: 'Demo', date_of_birth: '2025-02-30' }, true).error);
  assert.deepEqual(validatePatientInput({ hn: ' HN001 ', name: ' Demo ', lastname: '' }, true).value, {
    hn: 'HN001', name: 'Demo', lastname: null, gender: null, date_of_birth: null,
  });
});
