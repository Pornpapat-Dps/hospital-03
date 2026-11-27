import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { authError } from '@/lib/require-auth';

export async function PATCH(request, { params }) {
  const denied = await authError(request, 'admin');
  if (denied) return denied;
  const { id } = await params;
  try {
    const body = await request.json();
    const location = String(body.location || '').trim();
    const model = String(body.model || '').trim();
    if (!location || !model || location.length > 100 || model.length > 100) {
      return NextResponse.json({ success: false, error: 'กรอกตำแหน่งและรุ่นอุปกรณ์' }, { status: 400 });
    }
    const result = await pool.query('UPDATE device SET location = $1, model = $2 WHERE device_id = $3 RETURNING device_id, location, model, active', [location, model, id]);
    if (!result.rows.length) return NextResponse.json({ success: false, error: 'ไม่พบอุปกรณ์' }, { status: 404 });
    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Device registry PATCH failed:', error);
    return NextResponse.json({ success: false, error: 'แก้ไขอุปกรณ์ไม่สำเร็จ' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const denied = await authError(request, 'admin');
  if (denied) return denied;
  const { id } = await params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('UPDATE device SET active = false, archived_at = NOW() WHERE device_id = $1 AND active = true RETURNING device_id', [id]);
    if (!result.rows.length) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'ไม่พบอุปกรณ์' }, { status: 404 });
    }
    await client.query('UPDATE device_active_period SET ended_at = NOW() WHERE device_id = $1 AND ended_at IS NULL', [id]);
    await client.query("UPDATE assign_device SET status = 'discharged', discharged_at = NOW() WHERE device_id = $1 AND status = 'active'", [id]);
    await client.query('COMMIT');
    return NextResponse.json({ success: true, message: 'หยุดใช้งานอุปกรณ์แล้ว' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Device registry DELETE failed:', error);
    return NextResponse.json({ success: false, error: 'หยุดใช้งานอุปกรณ์ไม่สำเร็จ' }, { status: 500 });
  } finally { client.release(); }
}

export async function PUT(request, { params }) {
  const denied = await authError(request, 'admin');
  if (denied) return denied;
  const { id } = await params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('UPDATE device SET active = true, archived_at = NULL WHERE device_id = $1 AND active = false RETURNING device_id, location, model, active', [id]);
    if (!result.rows.length) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'ไม่พบอุปกรณ์ที่หยุดใช้งาน' }, { status: 404 });
    }
    await client.query('INSERT INTO device_active_period (device_id, started_at) VALUES ($1, NOW())', [id]);
    await client.query('COMMIT');
    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Device registry PUT failed:', error);
    return NextResponse.json({ success: false, error: 'เปิดใช้งานอุปกรณ์ไม่สำเร็จ' }, { status: 500 });
  } finally { client.release(); }
}
