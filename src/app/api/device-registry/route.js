import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import pool from '@/lib/db';
import { authError } from '@/lib/require-auth';

function simulatorAuthorized(request) {
  const expected = process.env.SIMULATOR_KEY;
  const received = request.headers.get('x-simulator-key');
  if (!expected || !received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request) {
  if (!simulatorAuthorized(request)) {
    const denied = await authError(request, 'admin');
    if (denied) return denied;
  }
  try {
    const result = simulatorAuthorized(request)
      ? await pool.query("SELECT d.device_id, d.location, d.model FROM device d WHERE d.active = true AND EXISTS (SELECT 1 FROM assign_device a JOIN patient p ON p.hn = a.hn WHERE a.device_id = d.device_id AND a.status = 'active' AND p.active = true) ORDER BY d.device_id")
      : await pool.query('SELECT device_id, location, model, active FROM device ORDER BY device_id');
    return NextResponse.json({ success: true, data: result.rows }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Device registry GET failed:', error);
    return NextResponse.json({ success: false, error: 'โหลดอุปกรณ์ไม่สำเร็จ' }, { status: 500 });
  }
}

export async function POST(request) {
  const denied = await authError(request, 'admin');
  if (denied) return denied;
  try {
    const body = await request.json();
    const deviceId = String(body.device_id || '').trim();
    const location = String(body.location || '').trim();
    const model = String(body.model || '').trim();
    if (!/^[A-Za-z0-9_-]{3,64}$/.test(deviceId) || !location || !model || location.length > 100 || model.length > 100) {
      return NextResponse.json({ success: false, error: 'กรอกรหัสอุปกรณ์ 3–64 ตัวอักษร ตำแหน่ง และรุ่น' }, { status: 400 });
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query('INSERT INTO device (device_id, location, model) VALUES ($1, $2, $3) RETURNING device_id, location, model, active, created_at', [deviceId, location, model]);
      await client.query('INSERT INTO device_active_period (device_id, started_at) VALUES ($1, $2)', [deviceId, result.rows[0].created_at]);
      await client.query('COMMIT');
      return NextResponse.json({ success: true, data: result.rows[0] }, { status: 201 });
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  } catch (error) {
    if (error.code === '23505') return NextResponse.json({ success: false, error: 'รหัสอุปกรณ์นี้มีอยู่แล้ว' }, { status: 409 });
    console.error('Device registry POST failed:', error);
    return NextResponse.json({ success: false, error: 'เพิ่มอุปกรณ์ไม่สำเร็จ' }, { status: 500 });
  }
}
