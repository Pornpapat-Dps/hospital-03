"use client";

import { useCallback, useEffect, useState } from 'react';
import { Pencil, Search, PauseCircle, RotateCcw, X } from 'lucide-react';
import SweetAlertDialog from '../../SweetAlertDialog';
import DateTimePicker from '@/components/DateTimePicker';
import NativeSelectField from '@/components/NativeSelectField';
import { confirmAction } from '@/lib/sweetalert';

const emptyForm = { hn: '', name: '', lastname: '', gender: '', date_of_birth: '' };
const inputClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-[#101828] outline-none focus:ring-2 focus:ring-[#1B2A4A]';

export default function PatientManagerModal({ isOpen, onClose, onReopen, onChanged, createOnly = false }) {
  const [patients, setPatients] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingHn, setEditingHn] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/patients', { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'โหลดรายชื่อผู้ป่วยไม่สำเร็จ');
      setPatients(result.data || []);
      setError('');
    } catch (cause) { setError(cause.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { if (isOpen && !createOnly) loadPatients(); }, [isOpen, createOnly, loadPatients]);
  if (!isOpen) return null;

  const reset = () => { setEditingHn(null); setForm(emptyForm); };
  const save = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(editingHn ? `/api/patients/${encodeURIComponent(editingHn)}` : '/api/patients', {
        method: editingHn ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'บันทึกข้อมูลผู้ป่วยไม่สำเร็จ');
      setMessage(editingHn ? 'แก้ไขข้อมูลผู้ป่วยแล้ว' : 'เพิ่มผู้ป่วยแล้ว สามารถกำหนดเซนเซอร์ได้');
      reset();
      if (!createOnly) await loadPatients();
      await onChanged();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };
  const pauseTracking = async (patient) => {
    const devices = patient.active_devices?.length || 0;
    onClose();
    await new Promise((resolve) => setTimeout(resolve, 180));
    if (!await confirmAction(`พักการติดตาม ${patient.name} (HN: ${patient.hn})?`, `${devices ? `เซนเซอร์ที่ผูกอยู่ ${devices} เครื่องจะถูกปลด ` : ''}ข้อมูลและประวัติจะยังอยู่ สามารถเปิดกลับมาใช้ HN เดิมได้`, 'พักการติดตาม')) { onReopen(); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/patients/${encodeURIComponent(patient.hn)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'pause' }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'พักการติดตามไม่สำเร็จ');
      setMessage('พักการติดตามแล้ว สามารถเปิดกลับมาใช้ HN เดิมได้');
      if (editingHn === patient.hn) reset();
      await loadPatients();
      await onChanged();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); onReopen(); }
  };
  const resumeTracking = async (patient) => {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/patients/${encodeURIComponent(patient.hn)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'resume' }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'เปิดกลับมาติดตามไม่สำเร็จ');
      setMessage('เปิดกลับมาติดตามแล้ว สามารถกำหนดเซนเซอร์ให้ HN เดิมได้');
      await loadPatients();
      await onChanged();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };
  const visible = patients
    .filter((patient) => `${patient.hn} ${patient.name} ${patient.lastname || ''}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
    .sort((a, b) => Number(b.active) - Number(a.active) || Number(Boolean(b.active_devices?.length)) - Number(Boolean(a.active_devices?.length)) || a.hn.localeCompare(b.hn, undefined, { numeric: true }));

  return <SweetAlertDialog isOpen={isOpen} onClose={onClose} width="52rem">
    <div aria-labelledby="patient-manager-title" className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-8">
      <div className="mb-5 flex items-start justify-between gap-3"><div><h2 id="patient-manager-title" className="text-2xl font-semibold text-[#101828]">{createOnly ? 'เพิ่มผู้ป่วย' : 'จัดการข้อมูลผู้ป่วย'}</h2><p className="mt-1 text-sm text-slate-600">{createOnly ? 'กรอก HN และชื่อผู้ป่วยเพื่อบันทึกข้อมูล' : 'เพิ่มหรือแก้ไขข้อมูลเพียงครั้งเดียว แล้วเลือก HN ตอนกำหนดเซนเซอร์'}</p></div><button type="button" aria-label="ปิด" onClick={onClose} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-[#E6EDF5] focus:ring-2 focus:ring-[#1B2A4A]"><X size={20} /></button></div>
      <form onSubmit={save} className="grid gap-3 rounded-2xl bg-[#E6EDF5] p-4 sm:grid-cols-2">
        <div><label htmlFor="patient-hn" className="mb-1 block text-sm font-medium">HN *</label><input id="patient-hn" required pattern="[A-Za-z0-9_-]{2,50}" maxLength={50} disabled={Boolean(editingHn)} value={form.hn} onChange={(event) => setForm({ ...form, hn: event.target.value })} placeholder="HN001" className={inputClass} /></div>
        <div><label htmlFor="patient-name" className="mb-1 block text-sm font-medium">ชื่อ *</label><input id="patient-name" required maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className={inputClass} /></div>
        <div><label htmlFor="patient-lastname" className="mb-1 block text-sm font-medium">นามสกุล</label><input id="patient-lastname" maxLength={100} value={form.lastname} onChange={(event) => setForm({ ...form, lastname: event.target.value })} className={inputClass} /></div>
        <NativeSelectField id="patient-gender" label="เพศ" value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="">ไม่ระบุ</option><option value="ชาย">ชาย</option><option value="หญิง">หญิง</option></NativeSelectField>
        <DateTimePicker id="patient-dob" label="วันเกิด" dateOnly value={form.date_of_birth} onChange={(value) => setForm({ ...form, date_of_birth: value })} maxDate={new Date()} />
        <div className="flex items-end gap-2"><button disabled={busy} className="rounded-xl bg-[#1B2A4A] px-5 py-2.5 font-semibold text-white hover:bg-[#263d69] disabled:opacity-50">{editingHn ? 'บันทึกการแก้ไข' : 'เพิ่มผู้ป่วย'}</button>{editingHn && <button type="button" onClick={reset} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-[#1B2A4A]">ยกเลิก</button>}</div>
      </form>
      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}{message && <p role="status" className="mt-4 text-sm text-emerald-800">{message}</p>}
      {!createOnly && <><div className="mt-6 flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold text-[#101828]">ผู้ป่วยในรายการ ({patients.length})</h3><div className="relative w-full sm:w-64"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input aria-label="ค้นหาผู้ป่วย" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ค้นหาชื่อหรือ HN" className={`${inputClass} pl-9`} /></div></div>
      <div className="mt-3 space-y-2">{loading ? <p className="text-sm text-slate-600">กำลังโหลด...</p> : visible.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-600">{search ? 'ไม่พบผู้ป่วยที่ค้นหา' : 'ยังไม่มีข้อมูลผู้ป่วย'}</p> : visible.map((patient) => <div key={patient.hn} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><p className="font-semibold text-[#101828]">{patient.name} {patient.lastname || ''} <span className="font-normal text-slate-500">· {patient.hn}</span></p><p className="text-sm text-slate-600">{patient.active ? patient.active_devices?.length ? `กำลังใช้ ${patient.active_devices.join(', ')}` : 'พร้อมติดตาม · ยังไม่ผูกเซนเซอร์' : 'พักการติดตาม · ใช้ HN เดิมเมื่อกลับมา'}</p></div><div className="flex flex-wrap gap-2"><button disabled={busy} type="button" onClick={() => { setEditingHn(patient.hn); setForm({ hn: patient.hn, name: patient.name, lastname: patient.lastname || '', gender: patient.gender || '', date_of_birth: patient.date_of_birth?.slice(0, 10) || '' }); setError(''); setMessage(''); }} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#1B2A4A] hover:bg-slate-50 disabled:opacity-50"><Pencil size={14} /> แก้ไข</button>{patient.active ? <button disabled={busy} type="button" onClick={() => pauseTracking(patient)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-amber-300 px-3 py-2 text-sm text-amber-900 hover:bg-amber-50 disabled:opacity-50"><PauseCircle size={16} /> พักการติดตาม</button> : <button disabled={busy} type="button" onClick={() => resumeTracking(patient)} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-emerald-300 px-3 py-2 text-sm text-emerald-900 hover:bg-emerald-50 disabled:opacity-50"><RotateCcw size={16} /> กลับมาติดตาม</button>}</div></div>)}</div></>}
    </div>
  </SweetAlertDialog>;
}
