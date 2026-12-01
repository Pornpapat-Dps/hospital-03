"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Cpu, Search, UserRound, X } from 'lucide-react';
import SweetAlertDialog from '../../SweetAlertDialog';

const inputClass = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-[#101828] outline-none placeholder:text-slate-400 focus:border-[#1B2A4A] focus:ring-2 focus:ring-[#1B2A4A]/20';
const choiceClass = (selected) => `flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A] ${selected ? 'border-[#1B2A4A] bg-[#E6EDF5]' : 'border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50'}`;

export default function AssignSensorModal({ devices, onAssign, isOpen, onClose }) {
  const [patients, setPatients] = useState([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [mode, setMode] = useState('existing');
  const [deviceId, setDeviceId] = useState('');
  const [hn, setHn] = useState('');
  const [name, setName] = useState('');
  const [lastname, setLastname] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const deviceRef = useRef(null);
  const patientRef = useRef(null);
  const hnRef = useRef(null);
  const nameRef = useRef(null);

  const available = useMemo(() => devices.filter((device) => device.status === 'available'), [devices]);
  const device = available.find((item) => item.id === deviceId);
  const patient = patients.find((item) => item.hn === hn);
  const assignedDevice = patient?.active_devices?.[0];
  const visiblePatients = patients.filter((item) => `${item.hn} ${item.name} ${item.lastname || ''}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    setLoadingPatients(true);
    setError('');
    fetch('/api/patients?active=true', { signal: controller.signal, cache: 'no-store' })
      .then((response) => { if (!response.ok) throw new Error('โหลดรายชื่อผู้ป่วยไม่สำเร็จ'); return response.json(); })
      .then((result) => setPatients(result.data || []))
      .catch((cause) => { if (cause.name !== 'AbortError') setError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoadingPatients(false); });
    return () => controller.abort();
  }, [isOpen]);

  if (!isOpen) return null;

  const clearError = (field) => setFieldErrors((current) => ({ ...current, [field]: '' }));
  const switchMode = (next) => { setMode(next); setHn(''); setFieldErrors({}); };
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const missing = {};
    if (!device) missing.device = 'เลือกเซนเซอร์ที่ว่างก่อน';
    if (mode === 'existing' && !patient) missing.patient = 'เลือกผู้ป่วยจากรายการก่อน';
    if (mode === 'existing' && assignedDevice) missing.patient = 'ผู้ป่วยรายนี้จับคู่เซนเซอร์แล้ว';
    if (mode === 'new') {
      if (!/^[A-Za-z0-9_-]{2,50}$/.test(hn.trim())) missing.hn = 'HN ต้องมี 2–50 ตัว ใช้ตัวอักษรอังกฤษ ตัวเลข _ หรือ -';
      if (!name.trim()) missing.name = 'กรอกชื่อผู้ป่วย';
    }
    setFieldErrors(missing);
    if (Object.keys(missing).length) {
      const first = missing.device ? deviceRef : missing.patient ? patientRef : missing.hn ? hnRef : nameRef;
      requestAnimationFrame(() => first.current?.focus());
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onAssign({ deviceId, hn: mode === 'existing' ? patient.hn : hn.trim(), patientName: mode === 'existing' ? patient.name : name.trim(), patientLastname: mode === 'existing' ? patient.lastname : lastname.trim() });
      setDeviceId(''); setHn(''); setName(''); setLastname(''); setSearch('');
      onClose();
    } catch (cause) { setError(cause.message || 'กำหนดผู้ป่วยไม่สำเร็จ'); }
    finally { setBusy(false); }
  };

  return <SweetAlertDialog isOpen={isOpen} onClose={onClose} width="42rem">
    <div aria-labelledby="assign-title" className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-[1.5rem] bg-white text-left text-[#101828] shadow-2xl sm:rounded-[1.75rem]">
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 pb-4 pt-5 sm:px-7 sm:pt-6">
        <div className="min-w-0"><p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#1B2A4A]">จัดการเซนเซอร์</p><h2 id="assign-title" className="text-xl font-semibold tracking-tight sm:text-2xl">กำหนดผู้ป่วยให้เซนเซอร์</h2><p className="mt-1 text-sm leading-relaxed text-slate-600">เลือกเซนเซอร์และผู้ป่วย แล้วบันทึกในขั้นตอนเดียว</p></div>
        <button type="button" onClick={onClose} aria-label="ปิดหน้าต่าง" className="flex size-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-[#E6EDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]"><X size={20} /></button>
      </div>
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-col gap-5 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          <fieldset className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
            <legend className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#1B2A4A]"><span className="flex size-6 items-center justify-center rounded-full bg-[#1B2A4A] text-xs text-white">1</span> เลือกเซนเซอร์ที่ว่าง</legend>
            {available.length ? <div role="group" aria-label="เซนเซอร์ที่ว่าง" className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">{available.map((item, index) => <button key={item.id} ref={index === 0 ? deviceRef : undefined} type="button" aria-pressed={item.id === deviceId} onClick={() => { setDeviceId(item.id); clearError('device'); }} className={`${choiceClass(item.id === deviceId)} min-h-16`}><span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${item.id === deviceId ? 'bg-[#1B2A4A] text-white' : 'bg-slate-100 text-slate-500'}`}><Cpu size={18} /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.id}</span><span className="block truncate text-xs text-slate-600">{item.location && item.location !== '-' ? item.location : 'พร้อมใช้งาน'}</span></span>{item.id === deviceId && <Check aria-hidden="true" size={18} className="shrink-0 text-[#1B2A4A]" />}</button>)}</div> : <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600">ยังไม่มีเซนเซอร์ที่ว่าง</p>}
            {device?.model && device.model !== '-' && <p className="mt-2 text-xs text-slate-600">รุ่นอุปกรณ์: {device.model}</p>}
            {fieldErrors.device && <p role="alert" className="mt-2 text-sm text-red-700">{fieldErrors.device}</p>}
          </fieldset>
          <fieldset className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <legend className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#1B2A4A]"><span className="flex size-6 items-center justify-center rounded-full bg-[#1B2A4A] text-xs text-white">2</span> เลือกผู้ป่วย</legend>
            <div role="group" aria-label="วิธีเลือกผู้ป่วย" className="grid grid-cols-2 gap-1 rounded-xl bg-[#E6EDF5] p-1"><button type="button" aria-pressed={mode === 'existing'} onClick={() => switchMode('existing')} className={`min-h-11 rounded-lg px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A] ${mode === 'existing' ? 'bg-white text-[#1B2A4A] shadow-sm' : 'text-slate-600'}`}>เลือกจากระบบ</button><button type="button" aria-pressed={mode === 'new'} onClick={() => switchMode('new')} className={`min-h-11 rounded-lg px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A] ${mode === 'new' ? 'bg-white text-[#1B2A4A] shadow-sm' : 'text-slate-600'}`}>เพิ่มผู้ป่วยใหม่</button></div>
            {mode === 'existing' ? <div className="mt-4"><label htmlFor="patient-search" className="mb-1.5 block text-sm font-medium">ค้นหาผู้ป่วย</label><div className="relative"><Search aria-hidden="true" size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" /><input ref={patientRef} id="patient-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ชื่อหรือ HN" className={`${inputClass} pl-10`} /></div>{loadingPatients ? <p className="mt-3 text-sm text-slate-600">กำลังโหลดรายชื่อ...</p> : visiblePatients.length ? <div role="group" aria-label="รายชื่อผู้ป่วย" className="mt-2 max-h-44 space-y-2 overflow-y-auto pr-1">{visiblePatients.map((item) => { const paired = Boolean(item.active_devices?.length); return <button key={item.hn} type="button" disabled={paired} aria-pressed={!paired && item.hn === hn} onClick={() => { setHn(item.hn); clearError('patient'); }} className={`${choiceClass(!paired && item.hn === hn)} min-h-14 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-500`}><UserRound size={18} className="shrink-0 text-[#1B2A4A]" /><span className="min-w-0 flex-1 truncate text-sm font-medium">{item.name} {item.lastname || ''}<span className="ml-2 text-slate-500">· {item.hn}</span></span>{paired ? <span className="shrink-0 text-xs font-semibold text-slate-600">เลือกแล้ว · {item.active_devices.join(', ')}</span> : item.hn === hn && <Check aria-hidden="true" size={18} className="shrink-0 text-[#1B2A4A]" />}</button>; })}</div> : <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{search ? 'ไม่พบผู้ป่วยที่ค้นหา' : 'ยังไม่มีผู้ป่วยในระบบ เลือก “เพิ่มผู้ป่วยใหม่”'}</p>}{fieldErrors.patient && <p role="alert" className="mt-2 text-sm text-red-700">{fieldErrors.patient}</p>}</div> : <div className="mt-4 grid gap-3 sm:grid-cols-2"><div><label htmlFor="new-hn" className="mb-1.5 block text-sm font-medium">HN <span className="text-red-700">*</span></label><input ref={hnRef} id="new-hn" value={hn} maxLength={50} aria-invalid={Boolean(fieldErrors.hn)} onChange={(event) => { setHn(event.target.value); clearError('hn'); }} placeholder="เช่น HN001" className={inputClass} />{fieldErrors.hn && <p role="alert" className="mt-1 text-sm text-red-700">{fieldErrors.hn}</p>}</div><div><label htmlFor="new-name" className="mb-1.5 block text-sm font-medium">ชื่อ <span className="text-red-700">*</span></label><input ref={nameRef} id="new-name" value={name} maxLength={100} aria-invalid={Boolean(fieldErrors.name)} onChange={(event) => { setName(event.target.value); clearError('name'); }} placeholder="ชื่อผู้ป่วย" className={inputClass} />{fieldErrors.name && <p role="alert" className="mt-1 text-sm text-red-700">{fieldErrors.name}</p>}</div><div className="sm:col-span-2"><label htmlFor="new-lastname" className="mb-1.5 block text-sm font-medium">นามสกุล <span className="font-normal text-slate-500">(ไม่บังคับ)</span></label><input id="new-lastname" value={lastname} maxLength={100} onChange={(event) => setLastname(event.target.value)} placeholder="นามสกุลผู้ป่วย" className={inputClass} /></div></div>}
          </fieldset>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        </div>
        <div className="border-t border-slate-200 bg-white px-5 py-4 sm:px-7">
          <p className="mb-3 text-sm text-slate-600" aria-live="polite">
            {device ? `${device.id} → ${mode === 'existing' ? patient ? `${patient.name} (${patient.hn})` : 'เลือกผู้ป่วย' : name.trim() && hn.trim() ? `${name.trim()} (${hn.trim()})` : 'กรอกข้อมูลผู้ป่วย'}` : 'เลือกเซนเซอร์และผู้ป่วยเพื่อดำเนินการ'}
          </p>
          <button type="submit" disabled={busy || available.length === 0} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-[#1B2A4A] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#263d69] active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3DD6A6] motion-reduce:transform-none">{busy ? 'กำลังบันทึก...' : 'กำหนดผู้ป่วยให้เซนเซอร์'}</button>
        </div>
      </form>
    </div>
  </SweetAlertDialog>;
}
