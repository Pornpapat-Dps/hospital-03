import { NextResponse } from 'next/server';
import { createHmac, randomInt } from 'node:crypto';
import nodemailer from 'nodemailer';
import pool from '@/lib/db';

export const runtime = 'nodejs';
const generic = { message: 'หากอีเมลนี้เปิดใช้งานอยู่ ระบบจะส่งรหัส OTP ไปให้' };
export async function POST(request) {
  try {
    const { email } = await request.json();
    const normalized = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 150) return NextResponse.json({ error: 'อีเมลไม่ถูกต้อง' }, { status: 400 });
    const found = await pool.query('SELECT id FROM users WHERE lower(email) = $1 AND is_active = true', [normalized]);
    if (!found.rowCount) return NextResponse.json({ code: 'ACCOUNT_NOT_APPROVED', error: 'อีเมลนี้ยังไม่ได้รับสิทธิ์เข้าใช้งาน กรุณาติดต่อแอดมิน' }, { status: 403 });
    const localMailpit = process.env.SMTP_HOST === 'mailpit';
    if (!localMailpit && (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD)) return NextResponse.json({ error: 'ระบบส่งอีเมลยังไม่ได้ตั้งค่า กรุณาติดต่อผู้ดูแลระบบ' }, { status: 503 });
    const userId = found.rows[0].id;
    const code = String(randomInt(0, 1000000)).padStart(6, '0');
    const hash = createHmac('sha256', process.env.JWT_SECRET).update(`${userId}:${code}`).digest('hex');
    const issued = await pool.query("INSERT INTO login_otp (user_id, code_hash, expires_at) VALUES ($1, $2, NOW() + INTERVAL '5 minutes') ON CONFLICT (user_id) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, requested_at = NOW(), attempts = 0 WHERE login_otp.requested_at <= NOW() - INTERVAL '60 seconds' RETURNING user_id", [userId, hash]);
    if (!issued.rowCount) return NextResponse.json(generic);
    const port = Number(process.env.SMTP_PORT || (localMailpit ? 1025 : 465));
    const mail = nodemailer.createTransport({ host: process.env.SMTP_HOST || 'smtp.gmail.com', port, secure: !localMailpit && port === 465, requireTLS: !localMailpit && port === 587, ...(localMailpit ? {} : { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } }) });
    try {
      await mail.sendMail({ from: localMailpit ? 'Smart Ward <no-reply@smartward.local>' : process.env.SMTP_USER, to: normalized, subject: 'รหัสเข้าสู่ระบบ Smart Ward', text: `รหัส OTP ของคุณคือ ${code}\nรหัสนี้ใช้ได้ 5 นาที และใช้ได้ครั้งเดียว` });
    } catch {
      await pool.query('DELETE FROM login_otp WHERE user_id = $1 AND code_hash = $2', [userId, hash]);
      return NextResponse.json({ error: 'ส่งอีเมลไม่สำเร็จ กรุณาตรวจสอบการตั้งค่า SMTP' }, { status: 503 });
    }
    return NextResponse.json(generic);
  } catch (error) {
    console.error('OTP request failed:', error?.message);
    return NextResponse.json({ error: 'ส่งรหัสไม่สำเร็จ กรุณาลองอีกครั้ง' }, { status: 500 });
  }
}
