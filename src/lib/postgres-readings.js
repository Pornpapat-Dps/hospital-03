import pool from '@/lib/db';

export const usesPostgresReadings = () => process.env.SENSOR_BACKEND === 'postgres';

const selectFields = `recorded_at AS _time, heart_rate, temperature,
  battery_percent AS "BatteryPercent", posture`;

export async function latestReadings({ stop, start }) {
  const result = await pool.query(`
    SELECT DISTINCT ON (device_id) device_id AS _measurement, ${selectFields}
    FROM sensor_reading
    WHERE recorded_at >= $1 AND recorded_at <= $2
    ORDER BY device_id, recorded_at DESC
  `, [start, stop]);
  return result.rows;
}

export async function deviceReadings(deviceId, start, stop, descending = false) {
  const result = await pool.query(`
    SELECT ${selectFields} FROM sensor_reading
    WHERE device_id = $1 AND recorded_at >= $2 AND recorded_at < $3
    ORDER BY recorded_at ${descending ? 'DESC' : 'ASC'}
  `, [deviceId, start, stop]);
  return result.rows;
}

export function relativeStart(range) {
  const match = /^-([1-9]\d*)([smhd])$/.exec(range);
  if (!match) throw new Error('Invalid range');
  const units = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return new Date(Date.now() - Number(match[1]) * units[match[2]]).toISOString();
}
