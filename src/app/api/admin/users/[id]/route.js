import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { authError, currentUser } from '@/lib/require-auth';

export async function PATCH(request, { params }) {
  const denied = await authError(request, 'admin'); if (denied) return denied;
  const actor = await currentUser(request);
  const { id } = await params;
  const body = await request.json();
  const email = String(body.email || '').trim().toLowerCase();
  const firstName = String(body.first_name || '').trim();
  const lastName = String(body.last_name || '').trim();
  const role = body.role;
  const active = body.is_active;
  const deviceIds = body.device_ids;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150 || !firstName || firstName.length > 100 || lastName.length > 100 || !['staff', 'admin'].includes(role) || typeof active !== 'boolean' || !Array.isArray(deviceIds) || deviceIds.some(item => typeof item !== 'string')) return NextResponse.json({ error: 'ข้อมูลบัญชีไม่ถูกต้อง' }, { status: 400 });
  if (id === actor.id && (!active || role !== 'admin')) return NextResponse.json({ error: 'ไม่สามารถปิดหรือลดสิทธิ์บัญชีของตนเอง' }, { status: 400 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');
    const existing = await client.query('SELECT role, is_active FROM users WHERE id = $1', [id]);
    if (!existing.rowCount) { await client.query('ROLLBACK'); return NextResponse.json({ error: 'ไม่พบบัญชี' }, { status: 404 }); }
    if (existing.rows[0].role === 'admin' && existing.rows[0].is_active && (!active || role !== 'admin')) {
      const count = await client.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND is_active = true");
      if (count.rows[0].count <= 1) { await client.query('ROLLBACK'); return NextResponse.json({ error: 'ต้องมี admin ที่เปิดใช้งานอย่างน้อยหนึ่งคน' }, { status: 400 }); }
    }
    await client.query('UPDATE users SET username=$1,email=$1,first_name=$2,last_name=$3,role=$4,is_active=$5,updated_at=NOW() WHERE id=$6', [email, firstName, lastName || null, role, active, id]);
    await client.query('DELETE FROM staff_device_access WHERE user_id=$1', [id]);
    if (role === 'staff') for (const deviceId of [...new Set(deviceIds)]) await client.query('INSERT INTO staff_device_access (user_id,device_id) VALUES ($1,$2)', [id, deviceId]);
    await client.query('INSERT INTO admin_audit (actor_id,target_id,action) VALUES ($1,$2,$3)', [actor.id, id, 'update']);
    await client.query('COMMIT');
    return NextResponse.json({ success: true });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') return NextResponse.json({ error: 'อีเมลนี้มีบัญชีแล้ว' }, { status: 409 });
    if (error.code === '23503') return NextResponse.json({ error: 'ไม่พบอุปกรณ์ที่เลือก' }, { status: 400 });
    console.error('Update user failed:', error); return NextResponse.json({ error: 'แก้ไขบัญชีไม่สำเร็จ' }, { status: 500 });
  } finally { client.release(); }
}
