import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import pool from '@/lib/db';

export async function POST(request) {
  const { email, code } = await request.json();
  const normalized = String(email || '').trim().toLowerCase();
  if (!/^\d{6}$/.test(String(code))) return NextResponse.json({ error: 'รหัสไม่ถูกต้อง' }, { status: 400 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('SELECT u.id, u.role, u.is_active, o.code_hash, o.expires_at, o.attempts FROM users u JOIN login_otp o ON o.user_id = u.id WHERE lower(u.email) = $1 FOR UPDATE OF o', [normalized]);
    const row = result.rows[0];
    if (!row || !row.is_active || row.attempts >= 5 || new Date(row.expires_at) < new Date()) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'รหัสไม่ถูกต้องหรือหมดอายุ' }, { status: 401 });
    }
    const expected = Buffer.from(row.code_hash, 'hex');
    const supplied = createHmac('sha256', process.env.JWT_SECRET).update(`${row.id}:${code}`).digest();
    if (!timingSafeEqual(expected, supplied)) {
      await client.query('UPDATE login_otp SET attempts = attempts + 1 WHERE user_id = $1', [row.id]);
      await client.query('COMMIT');
      return NextResponse.json({ error: 'รหัสไม่ถูกต้องหรือหมดอายุ' }, { status: 401 });
    }
    await client.query('DELETE FROM login_otp WHERE user_id = $1', [row.id]);
    await client.query('UPDATE users SET last_login = NOW() WHERE id = $1', [row.id]);
    await client.query('COMMIT');
    const token = jwt.sign({ userId: row.id, authMethod: 'otp' }, process.env.JWT_SECRET, { expiresIn: '8h' });
    const response = NextResponse.json({ success: true, role: row.role });
    response.cookies.set('token', token, { httpOnly: true, secure: request.nextUrl.protocol === 'https:', sameSite: 'strict', maxAge: 28800, path: '/' });
    return response;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('OTP verify failed:', error);
    return NextResponse.json({ error: 'ยืนยันรหัสไม่สำเร็จ' }, { status: 500 });
  } finally { client.release(); }
}
