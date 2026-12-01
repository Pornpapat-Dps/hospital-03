'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { notify } from '@/lib/sweetalert';

export default function LoginPage() {
  const router = useRouter();
  const [email,setEmail] = useState('');
  const [code,setCode] = useState('');
  const [step,setStep] = useState('email');
  const [busy,setBusy] = useState(false);
  const [accountNotice,setAccountNotice] = useState('');
  async function submit(event) {
    event.preventDefault(); setBusy(true); setAccountNotice('');
    try {
      const response = await fetch(step === 'email' ? '/api/Auth/Login' : '/api/Auth/Verify', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(step === 'email' ? {email} : {email,code}) });
      const result = await response.json();
      if (!response.ok) {
        if (result.code === 'ACCOUNT_NOT_APPROVED') {
          setAccountNotice(`อีเมล ${email.trim().toLowerCase()} ของท่านยังไม่ได้รับสิทธิ์เข้าใช้งาน โปรดติดต่อแอดมินเพื่อเพิ่มบัญชี`);
          return;
        }
        throw new Error(result.error || 'ดำเนินการไม่สำเร็จ');
      }
      if (step === 'email') { setStep('code'); await notify('ส่งรหัส OTP ไปทางอีเมลแล้ว', 'success'); }
      else { const next = new URLSearchParams(window.location.search).get('next'); router.replace(next?.startsWith('/PatientMonitor') || next?.startsWith('/admin') ? next : '/PatientMonitor'); router.refresh(); }
    } catch (error) { await notify(error.message, 'error'); } finally { setBusy(false); }
  }
  return <main className="flex min-h-dvh items-center justify-center bg-[#E6EDF5] p-4"><section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-sm sm:p-8"><p className="text-sm font-semibold text-[#1B2A4A]">Smart Ward Monitor</p><h1 className="mt-2 text-3xl font-semibold text-[#101828]">เข้าสู่ระบบ</h1><p className="mt-2 text-slate-600">รับรหัสใช้ครั้งเดียวทางอีเมล</p><form onSubmit={submit} className="mt-8 flex flex-col gap-5"><div><label htmlFor="email" className="mb-2 block font-medium">อีเมล</label><input id="email" type="email" autoComplete="email" required disabled={step === 'code'} value={email} onChange={event=>{setEmail(event.target.value);setAccountNotice('');}} className="min-h-11 w-full rounded-xl border border-slate-300 px-4 text-[#101828] focus-visible:outline-2 focus-visible:outline-[#1B2A4A]" /></div>{accountNotice && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{accountNotice}</p>}{step === 'code' && <div><label htmlFor="code" className="mb-2 block font-medium">รหัส OTP 6 หลัก</label><input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,''))} className="min-h-11 w-full rounded-xl border border-slate-300 px-4 tracking-[.25em] text-[#101828] focus-visible:outline-2 focus-visible:outline-[#1B2A4A]" /><p className="mt-2 text-sm text-slate-600">รหัสหมดอายุใน 5 นาที โปรดตรวจสอบกล่องจดหมายและโฟลเดอร์สแปม</p></div>}<button disabled={busy} className="min-h-11 rounded-xl bg-[#1B2A4A] px-4 font-semibold text-white disabled:opacity-50">{busy ? 'กำลังดำเนินการ...' : step === 'email' ? 'ส่งรหัส OTP' : 'ยืนยันและเข้าสู่ระบบ'}</button></form>{step === 'code' && <button className="mt-4 text-sm font-medium text-[#1B2A4A] underline" onClick={()=>{setStep('email');setCode('');}}>เปลี่ยนอีเมลหรือขอรหัสใหม่</button>}<p className="mt-6 text-sm text-slate-600">ต้องการบัญชีผู้ใช้? <span className="font-semibold text-[#1B2A4A]">กรุณาติดต่อ admin</span></p></section></main>;
}
