"use client";

import { useCallback, useEffect, useState } from 'react';
import { X, Pencil, Pause, Play } from 'lucide-react';
import SweetAlertDialog from '../../SweetAlertDialog';
import { confirmAction } from '@/lib/sweetalert';

export default function DeviceManagerModal({ isOpen, onClose, onReopen, onChanged }) {
  const [devices, setDevices] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ device_id: '', location: '', model: 'Simulated Sensor' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const loadDevices = useCallback(async () => {
    try {
      const response = await fetch('/api/device-registry', { cache: 'no-store' });
      if (!response.ok) throw new Error('โหลดรายการอุปกรณ์ไม่สำเร็จ');
      const result = await response.json();
      setDevices([...(result.data || [])].sort((a, b) =>
        Number(b.active) - Number(a.active) || a.device_id.localeCompare(b.device_id, undefined, { numeric: true })
      ));
    } catch (cause) { setError(cause.message); }
  }, []);
  useEffect(() => { if (isOpen) loadDevices(); }, [isOpen, loadDevices]);
  if (!isOpen) return null;

  const reset = () => { setEditingId(null); setForm({ device_id: '', location: '', model: 'Simulated Sensor' }); };
  const save = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const path = editingId ? `/api/device-registry/${encodeURIComponent(editingId)}` : '/api/device-registry';
      const response = await fetch(path, { method: editingId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'บันทึกอุปกรณ์ไม่สำเร็จ');
      setMessage(editingId ? 'แก้ไขอุปกรณ์แล้ว' : 'เพิ่มอุปกรณ์แล้ว Node-RED จะเริ่มจำลองข้อมูลภายในไม่กี่วินาที');
      reset(); await onChanged(); await loadDevices();
    } catch (cause) { setError(cause.message); } finally { setBusy(false); }
  };
  const toggle = async (device) => {
    if (device.active) {
      onClose();
      await new Promise((resolve) => setTimeout(resolve, 180));
      if (!await confirmAction(`หยุดใช้งาน ${device.device_id}?`, 'เซนเซอร์จะหยุดจำลองข้อมูลและปลดผู้ป่วยที่ผูกอยู่ ประวัติเดิมยังอยู่', 'หยุดใช้งาน')) { onReopen(); return; }
    }
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/device-registry/${encodeURIComponent(device.device_id)}`, { method: device.active ? 'DELETE' : 'PUT' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'เปลี่ยนสถานะอุปกรณ์ไม่สำเร็จ');
      setMessage(device.active ? 'หยุดใช้งานอุปกรณ์แล้ว' : 'เปิดใช้งานอุปกรณ์แล้ว Node-RED จะเริ่มจำลองข้อมูลอีกครั้ง');
      if (editingId === device.device_id && device.active) reset();
      await onChanged(); await loadDevices();
    } catch (cause) { setError(cause.message); } finally { setBusy(false); if (device.active) onReopen(); }
  };
  const field = 'w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-[#101828] focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]';
  return <SweetAlertDialog isOpen={isOpen} onClose={onClose} width="48rem"><div aria-labelledby="device-manager-title" className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"><div className="mb-6 flex items-start justify-between gap-4"><div><h2 id="device-manager-title" className="text-2xl font-semibold text-[#101828]">จัดการอุปกรณ์</h2><p className="mt-1 text-sm text-slate-600">หยุดและเปิดอุปกรณ์อีกครั้งได้โดยใช้รหัสเดิม ประวัติข้อมูลยังอยู่</p></div><button type="button" aria-label="ปิด" onClick={onClose} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"><X size={20} /></button></div><form onSubmit={save} className="grid gap-3 rounded-2xl bg-[#E6EDF5] p-4 sm:grid-cols-3"><div><label htmlFor="device-id" className="mb-1 block text-sm font-medium">รหัสอุปกรณ์</label><input id="device-id" required pattern="[A-Za-z0-9_-]{3,64}" disabled={Boolean(editingId)} value={form.device_id} onChange={(event) => setForm({ ...form, device_id: event.target.value })} placeholder="sensor-004" className={field} /></div><div><label htmlFor="device-location" className="mb-1 block text-sm font-medium">ตำแหน่ง</label><input id="device-location" required maxLength={100} value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="ห้อง 4" className={field} /></div><div><label htmlFor="device-model" className="mb-1 block text-sm font-medium">รุ่น</label><input id="device-model" required maxLength={100} value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} className={field} /></div><div className="flex gap-2 sm:col-span-3"><button disabled={busy} className="rounded-xl bg-[#1B2A4A] px-5 py-2.5 font-semibold text-white disabled:opacity-50">{editingId ? 'บันทึกการแก้ไข' : 'เพิ่มอุปกรณ์'}</button>{editingId && <button type="button" onClick={reset} className="rounded-xl border border-slate-300 px-4 py-2.5 text-slate-700">ยกเลิก</button>}</div></form>{error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}{message && <p role="status" className="mt-4 text-sm text-emerald-800">{message}</p>}<div className="mt-6 space-y-2"><h3 className="font-semibold text-[#101828]">อุปกรณ์ทั้งหมด ({devices.filter((device) => device.active).length} ใช้งาน · {devices.filter((device) => !device.active).length} หยุด)</h3>{devices.map((device) => <div key={device.device_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><p className="font-semibold text-[#101828]">{device.device_id} <span className={`ml-1 rounded-full px-2 py-1 text-xs ${device.active ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-700"}`}>{device.active ? "กำลังใช้งาน" : "หยุดใช้งาน"}</span></p><p className="text-sm text-slate-600">{device.location} · {device.model}</p></div><div className="flex gap-2"><button disabled={busy} type="button" onClick={() => { setEditingId(device.device_id); setForm({ device_id: device.device_id, location: device.location === '-' ? '' : device.location, model: device.model === '-' ? '' : device.model }); setError(''); setMessage(''); }} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#1B2A4A] hover:bg-slate-50"><Pencil size={14} /> แก้ไข</button><button disabled={busy} type="button" onClick={() => toggle(device)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#1B2A4A] hover:bg-slate-50">{device.active ? <Pause size={14} /> : <Play size={14} />} {device.active ? "หยุดใช้งาน" : "เปิดใช้งาน"}</button></div></div>)}</div></div></SweetAlertDialog>;
}
