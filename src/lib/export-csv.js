const postureLabels = {
  0: 'นอนหรือนั่งพัก',
  1: 'ยืนหรือเดินช้า',
  2: 'เดินเร็วหรือวิ่งเบา',
  3: 'ล้ม',
};

function csvCell(value) {
  const raw = String(value ?? '');
  const safe = /^[\s]*[=+@-]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function generateSensorCsv(readings, { deviceId, patientName, hn }) {
  const header = [
    'timestamp_utc', 'heart_rate_bpm', 'temperature_c', 'battery_percent',
    'posture_code', 'posture', 'patient_name', 'hn', 'device_id',
  ];
  const rows = readings.map((row) => {
    const time = new Date(row._time);
    if (!Number.isFinite(time.getTime())) throw new Error('Invalid reading timestamp');
    const code = Number(row.posture);
    return [
      time.toISOString(), row.heart_rate, row.temperature, row.BatteryPercent,
      code, postureLabels[code] ?? 'ไม่ทราบ', patientName, hn, deviceId,
    ].map(csvCell).join(',');
  });
  return [header.join(','), ...rows].join('\r\n') + '\r\n';
}
