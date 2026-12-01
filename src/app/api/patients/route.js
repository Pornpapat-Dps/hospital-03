import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { authError } from '@/lib/require-auth';
import { validatePatientInput } from '@/lib/patient-input';

export async function GET(request) {
  const denied = await authError(request, 'admin');
  if (denied) return denied;
  try {
    const activeOnly = new URL(request.url).searchParams.get('active') === 'true';
    const result = await pool.query(`
      SELECT p.hn, p.name, p.lastname, p.gender, p.date_of_birth, p.active, p.archived_at,
        COALESCE(array_agg(a.device_id) FILTER (WHERE a.device_id IS NOT NULL), '{}') AS active_devices
      FROM patient p
      LEFT JOIN assign_device a ON a.hn = p.hn AND a.status = 'active'
      WHERE ($1::boolean = false OR p.active = true)
      GROUP BY p.hn
      ORDER BY p.active DESC, p.hn
    `, [activeOnly]);
    return NextResponse.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Could not load patients:', error);
    return NextResponse.json({ success: false, error: 'ไม่สามารถโหลดรายชื่อผู้ป่วย' }, { status: 500 });
  }
}

export async function POST(request) {
  const denied = await authError(request, ['admin', 'staff']);
  if (denied) return denied;
  try {
    const parsed = validatePatientInput(await request.json(), true);
    if (parsed.error) return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    const { hn, name, lastname, gender, date_of_birth } = parsed.value;
    const result = await pool.query(
      'INSERT INTO patient (hn, name, lastname, gender, date_of_birth) VALUES ($1, $2, $3, $4, $5) RETURNING hn, name, lastname, gender, date_of_birth',
      [hn, name, lastname, gender, date_of_birth]
    );
    return NextResponse.json({ success: true, data: result.rows[0] }, { status: 201 });
  } catch (error) {
    if (error.code === '23505') return NextResponse.json({ success: false, error: 'HN นี้มีอยู่แล้ว หากพักการติดตามไว้ ให้เปิดกลับมาใช้ HN เดิม' }, { status: 409 });
    console.error('Could not create patient:', error);
    return NextResponse.json({ success: false, error: 'เพิ่มผู้ป่วยไม่สำเร็จ' }, { status: 500 });
  }
}
