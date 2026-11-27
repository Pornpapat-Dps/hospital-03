import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function POST(request) {
  const { email, first_name } = await request.json();
  const normalized = String(email || '').trim().toLowerCase();
  const name = String(first_name || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 150 || !name || name.length > 100) return NextResponse.json({ error: 'กรอกชื่อและอีเมลให้ถูกต้อง' }, { status: 400 });
  if (!process.env.BOOTSTRAP_ADMIN_EMAIL || normalized !== process.env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) return NextResponse.json({ error: 'อีเมลนี้ไม่ได้รับสิทธิ์สร้าง admin คนแรก' }, { status: 403 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('LOCK TABLE users IN EXCLUSIVE MODE');
    const count = await client.query('SELECT COUNT(*)::int AS count FROM users');
    if (count.rows[0].count) { await client.query('ROLLBACK'); return NextResponse.json({ error: 'ปิดการสร้างบัญชีแรกแล้ว' }, { status: 403 }); }
    await client.query("INSERT INTO users (username, email, first_name, role) VALUES ($1, $1, $2, 'admin')", [normalized, name]);
    await client.query('COMMIT');
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Register failed:', error);
    return NextResponse.json({ error: 'สร้างบัญชีไม่สำเร็จ' }, { status: 500 });
  } finally { client.release(); }
}
