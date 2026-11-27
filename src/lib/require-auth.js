import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import pool from '@/lib/db';

export async function currentUser(request) {
  try {
    const token = request.cookies.get('token')?.value;
    if (!token || !process.env.JWT_SECRET) return null;
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.authMethod !== 'otp') return null;
    const result = await pool.query('SELECT id, email, first_name, last_name, role, is_active FROM users WHERE id = $1', [payload.userId]);
    return result.rows[0]?.is_active ? result.rows[0] : null;
  } catch { return null; }
}

export async function authError(request, role) {
  const user = await currentUser(request);
  if (!user) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
  if (role && !(Array.isArray(role) ? role.includes(user.role) : user.role === role)) return NextResponse.json({ error: 'ไม่มีสิทธิ์ดำเนินการ' }, { status: 403 });
  return null;
}

export async function canViewDevice(user, deviceId) {
  if (user.role === 'admin') return true;
  const result = await pool.query('SELECT 1 FROM staff_device_access WHERE user_id = $1 AND device_id = $2', [user.id, deviceId]);
  return result.rowCount > 0;
}
