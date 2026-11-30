// Demo alert thresholds. A stale reading is never evaluated as a current vital sign.
import { staleAfterMs, staleAfterSeconds } from './sensor-timing.js';
export function getSensorAlerts(sensor, now = Date.now()) {
  if (!sensor.assigned) return [];
  if (!sensor.hasReading) {
    const waitingMs = sensor.assigned_at ? now - Date.parse(sensor.assigned_at) : Infinity;
    return waitingMs > staleAfterMs ? [{ severity: 'warning', message: `ยังไม่ได้รับข้อมูลจากเซนเซอร์เกิน ${staleAfterSeconds} วินาที` }] : [];
  }
  if (sensor.timestamp && now - Date.parse(sensor.timestamp) > staleAfterMs) {
    return [{ severity: 'warning', message: `ข้อมูลเซนเซอร์เก่ากว่า ${staleAfterSeconds} วินาที` }];
  }
  const alerts = [];
  const heartRate = Number(sensor.heartRate);
  const temperature = Number(sensor.temperature);
  const battery = Number(sensor.batteryPercent);
  if (Number.isFinite(heartRate) && (heartRate < 60 || heartRate > 100)) alerts.push({ severity: 'critical', message: `ชีพจร ${heartRate} bpm นอกช่วงจำลอง 60–100 bpm` });
  if (Number.isFinite(temperature) && (temperature < 35.5 || temperature > 37.8)) alerts.push({ severity: 'critical', message: `อุณหภูมิ ${temperature} °C นอกช่วงจำลอง 35.5–37.8 °C` });
  if (Number(sensor.posture) === 3) alerts.push({ severity: 'critical', message: 'เซนเซอร์ระบุท่าทางล้ม' });
  if (Number.isFinite(battery) && battery < 20) alerts.push({ severity: 'warning', message: `แบตเตอรี่เหลือ ${battery}%` });
  return alerts;
}
