'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { notify } from '@/lib/sweetalert';
export default function RegisterPage() {
    const router = useRouter(); const [email, setEmail] = useState(''); const [name, setName] = useState(''); const [busy, setBusy] = useState(false);
    async function submit(event) { event.preventDefault(); setBusy(true); try { const response = await fetch('/api/Auth/Register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, first_name: name }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error); await notify('สร้างบัญชีแล้ว เข้าสู่ระบบด้วย OTP', 'success'); router.replace('/auth/login'); } catch (error) { await notify(error.message, 'error'); } finally { setBusy(false); } }
    return
    <main className="flex min-h-dvh items-center justify-center bg-[#E6EDF5] p-4">
        <section className="w-full max-w-md rounded-3xl bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-3xl font-semibold text-[#1B2A4A]">
                สร้าง admin คนแรก
            </h1>
            <p className="mt-2 text-slate-600">ใช้ได้เมื่อฐานข้อมูลยังไม่มีบัญชีเท่านั้น</p>
            <form onSubmit={submit} className="mt-8 flex flex-col gap-4">
                <label className="flex flex-col gap-2">ชื่อ
                    <input required value={name} onChange={event => setName(event.target.value)} className="min-h-11 rounded-xl border border-slate-300 px-4" />
                </label>
                <label className="flex flex-col gap-2">อีเมล
                    <input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} className="min-h-11 rounded-xl border border-slate-300 px-4" />
                </label>
                <button disabled={busy} className="min-h-11 rounded-xl bg-[#1B2A4A] font-semibold text-white disabled:opacity-50">สร้างบัญชี</button></form><Link href="/auth/login" className="mt-6 inline-block text-sm font-medium text-[#1B2A4A] underline">
                กลับไปเข้าสู่ระบบ
            </Link>
        </section>
    </main>;
}
