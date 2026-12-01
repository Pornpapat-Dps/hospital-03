import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import { authError } from '@/lib/require-auth';
import { validatePatientInput } from '@/lib/patient-input';

export async function PATCH(request, { params }) {
  const denied = await authError(request, 'admin');
  if (denied) return denied;
  const { hn } = await params;
  let body;
  try { body = await request.json(); }
  catch { return NextResponse.json({ success: false, error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 }); }

  if (body?.action === 'pause' || body?.action === 'resume') {
    const pause = body.action === 'pause';
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        pause
          ? 'UPDATE patient SET active = false, archived_at = NOW() WHERE hn = $1 AND active = true RETURNING hn, active'
          : 'UPDATE patient SET active = true, archived_at = NULL WHERE hn = $1 AND active = false RETURNING hn, active',
        [hn]
      );
      if (!result.rows.length) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: pause ? 'ไม่พบผู้ป่วยที่กำลังติดตาม' : 'ไม่พบผู้ป่วยที่พักการติดตาม' }, { status: 404 });
      }
      const discharged = pause
        ? await client.query("UPDATE assign_device SET status = 'discharged', discharged_at = NOW() WHERE hn = $1 AND status = 'active' RETURNING device_id", [hn])
        : { rows: [] };
      await client.query('COMMIT');
      return NextResponse.json({ success: true, data: result.rows[0], discharged_devices: discharged.rows.map(row => row.device_id) });
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Could not change patient tracking status:', error);
      return NextResponse.json({ success: false, error: 'เปลี่ยนสถานะผู้ป่วยไม่สำเร็จ' }, { status: 500 });
    } finally { client.release(); }
  }
  let parsed;
  try { parsed = validatePatientInput(body); }
  catch { return NextResponse.json({ success: false, error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 }); }
  if (parsed.error) return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { name, lastname, gender, date_of_birth } = parsed.value;
    const result = await client.query(
      'UPDATE patient SET name = $1, lastname = $2, gender = $3, date_of_birth = $4 WHERE hn = $5 RETURNING hn, name, lastname, gender, date_of_birth',
      [name, lastname, gender, date_of_birth, hn]
    );
    if (!result.rows.length) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'ไม่พบผู้ป่วย' }, { status: 404 });
    }
    await client.query("UPDATE assign_device SET patient_name = $1, patient_lastname = $2 WHERE hn = $3 AND status = 'active'", [name, lastname, hn]);
    await client.query('COMMIT');
    return NextResponse.json({ success: true, data: result.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Could not update patient:', error);
    return NextResponse.json({ success: false, error: 'แก้ไขผู้ป่วยไม่สำเร็จ' }, { status: 500 });
  } finally { client.release(); }
}
