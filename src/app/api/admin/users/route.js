import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { authError, currentUser } from '@/lib/require-auth';

export async function GET(request) {
  const denied = await authError(request, 'admin'); if (denied) return denied;
  const [users, devices] = await Promise.all([
    pool.query("SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.is_active, COALESCE(array_agg(s.device_id) FILTER (WHERE s.device_id IS NOT NULL), '{}') AS device_ids FROM users u LEFT JOIN staff_device_access s ON s.user_id = u.id GROUP BY u.id ORDER BY u.created_at DESC"),
    pool.query('SELECT device_id, location, active FROM device ORDER BY device_id'),
  ]);
  return NextResponse.json({ users: users.rows, devices: devices.rows });
}

export async function POST(request) {
  const denied = await authError(request, 'admin'); if (denied) return denied;
  const actor = await currentUser(request);
  const body = await request.json();
  const email = String(body.email || '').trim().toLowerCase();
  const firstName = String(body.first_name || '').trim();
  const lastName = String(body.last_name || '').trim();
  const role = body.role;
  const deviceIds = body.device_ids;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150 || !firstName || firstName.length > 100 || lastName.length > 100 || !['staff', 'admin'].includes(role) || !Array.isArray(deviceIds) || deviceIds.some(id => typeof id !== 'string')) return NextResponse.json({ error: 'ข้อมูลบัญชีไม่ถูกต้อง' }, { status: 400 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('INSERT INTO users (username, email, first_name, last_name, role) VALUES ($1,$1,$2,$3,$4) RETURNING id', [email, firstName, lastName || null, role]);
    const userId = result.rows[0].id;
    if (role === 'staff') for (const id of [...new Set(deviceIds)]) await client.query('INSERT INTO staff_device_access (user_id, device_id) VALUES ($1,$2)', [userId, id]);
    await client.query('INSERT INTO admin_audit (actor_id,target_id,action) VALUES ($1,$2,$3)', [actor.id, userId, 'create']);
    await client.query('COMMIT');
    return NextResponse.json({ success: true, id: userId }, { status: 201 });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return NextResponse.json({ error: 'อีเมลนี้มีบัญชีแล้ว' }, { status: 409 });
    if (error.code === '23503') return NextResponse.json({ error: 'ไม่พบอุปกรณ์ที่เลือก' }, { status: 400 });
    console.error('Create user failed:', error); return NextResponse.json({ error: 'สร้างบัญชีไม่สำเร็จ' }, { status: 500 });
  } finally { client.release(); }
}
