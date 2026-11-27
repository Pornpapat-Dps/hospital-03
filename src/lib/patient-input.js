export function validatePatientInput(body, requireHn = false) {
  const hn = String(body?.hn ?? '').trim();
  const name = String(body?.name ?? '').trim();
  const lastname = String(body?.lastname ?? '').trim();
  const gender = String(body?.gender ?? '').trim();
  const dateOfBirth = String(body?.date_of_birth ?? '').trim();
  if (requireHn && !/^[A-Za-z0-9_-]{2,50}$/.test(hn)) return { error: 'HN ต้องมี 2–50 ตัวอักษร ใช้ตัวเลข ตัวอักษร - หรือ _' };
  if (!name || name.length > 255 || lastname.length > 255) return { error: 'กรุณาระบุชื่อผู้ป่วย (ไม่เกิน 255 ตัวอักษร)' };
  if (gender && !['ชาย', 'หญิง', 'ไม่ระบุ'].includes(gender)) return { error: 'ค่าเพศไม่ถูกต้อง' };
  if (dateOfBirth && (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || Number.isNaN(Date.parse(dateOfBirth)) || new Date(dateOfBirth).toISOString().slice(0, 10) !== dateOfBirth || Date.parse(dateOfBirth) > Date.now())) {
    return { error: 'วันเกิดไม่ถูกต้อง' };
  }
  return { value: { hn, name, lastname: lastname || null, gender: gender || null, date_of_birth: dateOfBirth || null } };
}
