"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Activity, Loader2, WifiOff, AlertCircle, Plus,
  Search, Filter, Clock, BellRing, LayoutGrid, List, RefreshCw
} from "lucide-react";
import SensorCard from "../_components/moitor/SensorCard/page.jsx";
import AssignSensorModal from "../_components/moitor/AssignSensorModal/page.jsx";
import DeviceManagerModal from '../_components/moitor/DeviceManagerModal/page.jsx';
import PatientManagerModal from '../_components/moitor/PatientManagerModal/page.jsx';
import DateTimePicker from '@/components/DateTimePicker';
import NativeSelectField from '@/components/NativeSelectField';
import { useRouter } from 'next/navigation';
import Swal from 'sweetalert2';
import { getSensorAlerts } from '@/lib/sensor-alerts';
import { staleAfterMs } from '@/lib/sensor-timing';

export default function PatientMonitor() {
  const router = useRouter();
  const [sensors, setSensors] = useState([]);
  const [viewer, setViewer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeviceManagerOpen, setIsDeviceManagerOpen] = useState(false);
  const [isPatientManagerOpen, setIsPatientManagerOpen] = useState(false);
  const [selectedAt, setSelectedAt] = useState(null);
  const [historyInput, setHistoryInput] = useState('');
  const [timeError, setTimeError] = useState('');
  const [refreshOption, setRefreshOption] = useState(staleAfterMs > 30000 ? '60' : '5');
  const [customSeconds, setCustomSeconds] = useState('15');
  const [lastUpdated, setLastUpdated] = useState(null);
  const requestIdRef = useRef(0);

  useEffect(() => { fetch('/api/Auth/Me').then(r => r.ok ? r.json() : null).then(data => setViewer(data?.user || null)); }, []);

  // UX State
  const [currentTime, setCurrentTime] = useState(new Date());
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("all"); // all, critical, active, available

  // --- 1. Logic & Data Fetching (คงเดิมแต่จัดระเบียบ) ---
  const fetchSensors = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    try {
      // setLoading(true); // ไม่ต้อง set true ทุกครั้งที่ refresh เพื่อไม่ให้จอกระพริบ
      const response = await fetch(`/api/assign-device${selectedAt ? `?at=${encodeURIComponent(selectedAt)}` : ''}`, { cache: 'no-store' });

      if (!response.ok) throw new Error('Failed');

      const result = await response.json();
      if (requestId !== requestIdRef.current) return;

      if (!result.success || !result.data) {
        setSensors([]);
        setError(true);
        return;
      }

      const formattedSensors = result.data.map((device) => {
        const sensorData = device.sensor_data || {};
        let status = 'available';

        if (device.assignment_status === 'active' || (selectedAt && device.assignment_id)) {
          const heartRate = sensorData.heart_rate || 0;
          if (heartRate === 0) status = 'inactive';
          else if (heartRate > 100 || heartRate < 60) status = 'critical';
          else status = 'active';
          if (!selectedAt && (!sensorData.last_seen || Date.now() - Date.parse(sensorData.last_seen) > staleAfterMs)) status = 'stale';
        }

        const sensor = {
          id: device.device_id,
          status: status,
          assigned: Boolean(device.assignment_id),
          hasReading: Boolean(sensorData.last_seen),
          staleReading: Boolean(!selectedAt && sensorData.last_seen && Date.now() - Date.parse(sensorData.last_seen) > staleAfterMs),
          patientName: device.patient_name || 'ว่าง',
          hn: device.hn || '-',
          heartRate: sensorData.heart_rate || 0,
          temperature: sensorData.temperature || 0,
          batteryPercent: sensorData.battery_percent || 0,
          posture: sensorData.posture || 0,
          sequence: device.sequence || 0,
          timestamp: sensorData.last_seen || null,
          location: device.location || '-',
          model: device.model || '-',
          gender: device.gender || '-',
          date_of_birth: device.date_of_birth || '-',
          assigned_at: device.assigned_at || null,
        };
        sensor.alerts = selectedAt ? [] : getSensorAlerts(sensor);
        if (sensor.alerts.some(alert => alert.severity === 'critical')) sensor.status = 'critical';
        return sensor;
      });

      setSensors(formattedSensors);
      setError(false);
      setLastUpdated(new Date());
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error("Error:", err);
      setError(true);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [selectedAt]);

  const handleAssign = async (assignData) => {
    // ... (Code เดิมสำหรับการ Assign) ...
    try {
      const response = await fetch('/api/assign-device', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
           device_id: assignData.deviceId,
           hn: assignData.hn,
           patient_name: assignData.patientName,
           patient_lastname: assignData.patientLastname,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'กำหนดผู้ป่วยไม่สำเร็จ');
      await fetchSensors();
      return result;
    } catch (error) {
      throw error;
    }
  };

  // --- 2. Effects ---
  const refreshSeconds = refreshOption === 'manual' ? 0 : refreshOption === 'custom' ? Number(customSeconds) : Number(refreshOption);
  useEffect(() => {
    let stopped = false;
    let timer;
    const poll = async () => {
      await fetchSensors();
      if (!stopped && !selectedAt && Number.isInteger(refreshSeconds) && refreshSeconds >= 2 && refreshSeconds <= 300) {
        timer = setTimeout(poll, refreshSeconds * 1000);
      }
    };
    poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [fetchSensors, selectedAt, refreshSeconds]);

  useEffect(() => {
    const clockInterval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(clockInterval);
  }, []);

  const showHistory = () => {
    const date = new Date(historyInput);
    if (!historyInput || !Number.isFinite(date.getTime()) || date.getTime() > Date.now() || Date.now() - date.getTime() > 30 * 24 * 60 * 60 * 1000) {
      setTimeError('เลือกเวลาในช่วง 30 วันที่ผ่านมา');
      return;
    }
    setTimeError('');
    setLoading(true);
    setSelectedAt(date.toISOString());
  };

  // --- 3. Memoized Calculations & Filter ---
  const stats = useMemo(() => {
    return {
      total: sensors.filter(s => s.status !== 'available').length,
      critical: sensors.filter(s => s.status === 'critical').length,
      available: sensors.filter(s => s.status === 'available').length
    };
  }, [sensors]);
  const alertSensors = useMemo(() => sensors.filter(sensor => sensor.alerts?.length), [sensors]);
  const criticalSensors = useMemo(() => alertSensors.filter(sensor => sensor.alerts.some(alert => alert.severity === 'critical')), [alertSensors]);

  const showAlerts = (deviceId) => {
    const items = deviceId ? alertSensors.filter(sensor => sensor.id === deviceId) : alertSensors;
    const content = document.createElement('div');
    content.className = 'space-y-3 text-left';
    if (!items.length) {
      content.textContent = selectedAt ? 'การแจ้งเตือนแสดงเฉพาะข้อมูลปัจจุบัน' : 'ยังไม่มีการแจ้งเตือนในขณะนี้';
    } else {
      for (const sensor of items) {
        const section = document.createElement('section');
        section.className = 'rounded-xl border border-slate-200 p-3';
        const heading = document.createElement('strong');
        heading.textContent = `${sensor.id} · ${sensor.patientName}`;
        section.append(heading);
        const list = document.createElement('ul');
        list.className = 'mt-2 list-disc space-y-1 pl-5 text-sm';
        for (const alert of sensor.alerts) {
          const row = document.createElement('li');
          row.textContent = alert.message;
          row.className = alert.severity === 'critical' ? 'text-red-700' : 'text-amber-800';
          list.append(row);
        }
        section.append(list);
        content.append(section);
      }
    }
    Swal.fire({ title: 'การแจ้งเตือนเซนเซอร์', html: content, icon: items.length ? 'warning' : 'info', confirmButtonText: 'ปิด', confirmButtonColor: '#1B2A4A', width: 560 });
  };

  const filteredSensors = useMemo(() => {
    return sensors.filter(sensor => {
      // Filter by Search
      const searchLower = searchTerm.toLowerCase();
      const matchSearch =
        sensor.id.toLowerCase().includes(searchLower) ||
        sensor.patientName.toLowerCase().includes(searchLower) ||
        sensor.hn.includes(searchLower) ||
        sensor.location.toLowerCase().includes(searchLower);

      // Filter by Tab
      let matchTab = true;
      if (activeTab === 'critical') matchTab = sensor.status === 'critical';
      if (activeTab === 'active') matchTab = sensor.status === 'active' || sensor.status === 'critical';
      if (activeTab === 'available') matchTab = sensor.status === 'available';

      return matchSearch && matchTab;
    });
  }, [sensors, searchTerm, activeTab]);

  // --- 4. Render UI ---
  return (
    <div className="min-h-dvh bg-[#E6EDF5] text-[#101828]">

      {/* Top Navigation Bar */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
        <div className="px-4 py-4 sm:px-6 flex flex-wrap justify-between items-center gap-4">

          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${error ? 'bg-red-50 text-red-500' : 'bg-[#1B2A4A] text-white'}`}>
               {error ? <WifiOff size={24} /> : <Activity size={24} />}
            </div>
            <div>
              <a href="/" target="_blank" rel="noopener noreferrer">
                <h1 className="text-xl font-semibold text-[#1B2A4A] leading-tight ">Smart Ward Monitor</h1>
              </a>
              <p className="text-xs text-slate-500 font-medium">หอผู้ป่วยตัวอย่าง · ข้อมูลจำลอง</p>
            </div>
          </div>

          {/* Stats Summary Widget */}
          <div className="flex bg-slate-100 p-1.5 rounded-xl gap-1">
             <StatBadge label="ติดตาม" value={stats.total} color="bg-white text-[#1B2A4A] shadow-sm" />
             <StatBadge
                label="ตรวจสอบ"
                value={stats.critical}
                color={stats.critical > 0 ? "bg-red-100 text-red-800" : "text-slate-600"}
                icon={stats.critical > 0 ? <BellRing size={12} /> : null}
             />
             <StatBadge label="ว่าง" value={stats.available} color="text-slate-500" />
          </div>

          {/* Clock & User */}
          <div className="flex items-center gap-4">
          <button type="button" onClick={() => showAlerts()} aria-label={`การแจ้งเตือน ${alertSensors.length} อุปกรณ์`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-[#1B2A4A] hover:bg-[#E6EDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]">
            <BellRing size={18} /><span>แจ้งเตือน</span>{alertSensors.length > 0 && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">{alertSensors.length}</span>}
          </button>
          <div className="text-right hidden md:block">
            <div className="flex items-center justify-end gap-2 text-slate-700 font-mono text-xl font-bold">
              <Clock size={20} className="text-[#1B2A4A]" />
              {currentTime.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
            </div>
            <p className="text-xs text-slate-400">
              {currentTime.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
          </div>
          <button type="button" onClick={async () => { await fetch('/api/Auth/Logout', { method: 'POST' }); router.replace('/auth/login'); router.refresh(); }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]">ออกจากระบบ</button>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="p-4 sm:p-6 max-w-[1600px] mx-auto">
        {!selectedAt && criticalSensors.length > 0 && (
          <section role="alert" aria-label="อุปกรณ์ที่ต้องให้ผู้ดูแลตรวจ" className="mb-6 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-red-950 shadow-sm">
            <div className="flex items-start gap-3">
              <BellRing className="mt-0.5 shrink-0 text-red-700" size={22} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold">พบข้อมูลผิดปกติ {criticalSensors.length} อุปกรณ์ · ให้ผู้ดูแลตรวจสอบ</h2>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {criticalSensors.map(sensor => (
                    <li key={sensor.id} className="rounded-xl border border-red-200 bg-white p-3 text-sm">
                      <span className="font-semibold">{sensor.patientName} · {sensor.id}</span>
                      <span className="mt-1 block">{sensor.alerts.filter(alert => alert.severity === 'critical').map(alert => alert.message).join(' · ')}</span>
                      <a href={`/PatientMonitor/${sensor.id}`} className="mt-2 inline-flex min-h-11 items-center font-semibold text-red-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800">ดูข้อมูลเซนเซอร์</a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}
        <section aria-label="เลือกเวลาข้อมูล" className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <button type="button" onClick={() => { setSelectedAt(null); setTimeError(''); }} className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${!selectedAt ? 'bg-[#1B2A4A] text-white' : 'bg-[#E6EDF5] text-[#1B2A4A]'}`}>ข้อมูลปัจจุบัน</button>
          <DateTimePicker id="history-at" label="ดูข้อมูลย้อนหลัง ณ เวลา" value={historyInput} onChange={setHistoryInput} minDate={new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)} maxDate={new Date()} />
          <button type="button" onClick={showHistory} className="rounded-xl bg-[#E6EDF5] px-4 py-2.5 text-sm font-semibold text-[#1B2A4A] hover:bg-slate-200">ดูย้อนหลัง</button>
          <div className="flex flex-wrap items-end gap-2">
            <NativeSelectField id="refresh-frequency" label="ความถี่การอัปเดต" value={refreshOption} onChange={(event) => setRefreshOption(event.target.value)} disabled={Boolean(selectedAt)} className="w-full sm:w-48"><option value="5">ทุก 5 วินาที</option><option value="10">ทุก 10 วินาที</option><option value="30">ทุก 30 วินาที</option><option value="60">ทุก 1 นาที</option><option value="custom">กำหนดเอง</option><option value="manual">กดรีเฟรชเอง</option></NativeSelectField>
            {refreshOption === 'custom' && <div className="flex flex-col gap-1"><label htmlFor="custom-refresh-seconds" className="text-sm font-medium text-[#1B2A4A]">ทุกกี่วินาที (2–300)</label><input id="custom-refresh-seconds" type="number" min="2" max="300" step="1" value={customSeconds} disabled={Boolean(selectedAt)} onChange={(event) => setCustomSeconds(event.target.value)} className="w-32 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#101828] focus:outline-none focus:ring-2 focus:ring-[#1B2A4A] disabled:opacity-50" /></div>}
            <button type="button" onClick={fetchSensors} className="inline-flex items-center gap-2 rounded-xl border border-[#1B2A4A] bg-white px-3 py-2 text-sm font-medium text-[#1B2A4A] hover:bg-[#E6EDF5] focus:outline-none focus:ring-2 focus:ring-[#1B2A4A]"><RefreshCw size={16} /> รีเฟรชตอนนี้</button>
          </div>
          <p className="text-sm text-slate-600">{selectedAt ? `ข้อมูลถึง ${new Date(selectedAt).toLocaleString('th-TH')} · ข้อมูลย้อนหลังไม่อัปเดตอัตโนมัติ` : refreshOption === 'manual' ? 'โหมดรีเฟรชเอง' : refreshOption === 'custom' && !(Number.isInteger(refreshSeconds) && refreshSeconds >= 2 && refreshSeconds <= 300) ? 'กรอกจำนวนเต็ม 2–300 วินาที' : `อัปเดตทุก ${refreshSeconds} วินาที`}{lastUpdated && ` · อัปเดตล่าสุด ${lastUpdated.toLocaleTimeString('th-TH')}`}</p>
          {timeError && <p role="alert" className="w-full text-sm text-red-700">{timeError}</p>}
        </section>

        {/* Controls Toolbar */}
        <div className="mb-8 flex flex-col items-stretch justify-between gap-4 lg:flex-row lg:items-center">

          {/* Tabs */}
          <div role="group" aria-label="กรองอุปกรณ์" className="flex w-full gap-2 overflow-x-auto rounded-lg border border-slate-200 bg-white p-1 shadow-sm lg:w-auto">
            <TabButton active={activeTab === 'all'} onClick={() => setActiveTab('all')} label="ทั้งหมด" count={sensors.length} />
            <TabButton active={activeTab === 'critical'} onClick={() => setActiveTab('critical')} label="ตรวจสอบ" count={stats.critical} isDanger />
            <TabButton active={activeTab === 'available'} onClick={() => setActiveTab('available')} label="ว่าง" count={stats.available} />
          </div>

          {/* Search & Actions */}
          <div className="flex w-full min-w-0 flex-col gap-3 lg:w-auto lg:flex-row lg:items-center">
            <div className="relative w-full lg:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                aria-label="ค้นหาอุปกรณ์ ผู้ป่วย หรือ HN"
                placeholder="ค้นหาชื่อผู้ป่วย HN หรืออุปกรณ์"
                className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1B2A4A] shadow-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {viewer?.role === 'admin' && <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1B2A4A] px-3 py-2.5 text-sm font-medium text-white hover:bg-[#263d69] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A] sm:px-4"
            >
              <Plus size={18} />
              <span>กำหนดผู้ป่วย</span>
            </button>}
            {viewer?.role === 'admin' && <button type="button" onClick={() => setIsPatientManagerOpen(true)} className="flex min-h-11 items-center justify-center rounded-lg border border-[#1B2A4A] bg-white px-3 py-2.5 text-sm font-medium text-[#1B2A4A] hover:bg-[#E6EDF5] sm:px-4">จัดการผู้ป่วย</button>}
            {viewer?.role === 'admin' && <button type="button" onClick={() => setIsDeviceManagerOpen(true)} className="flex min-h-11 items-center justify-center rounded-lg border border-[#1B2A4A] bg-white px-3 py-2.5 text-sm font-medium text-[#1B2A4A] hover:bg-[#E6EDF5] sm:px-4">จัดการอุปกรณ์</button>}
            {viewer?.role === 'staff' && <button type="button" onClick={() => setIsPatientManagerOpen(true)} className="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1B2A4A] px-4 font-medium text-white hover:bg-[#263d69]"><Plus size={18} /> เพิ่มผู้ป่วย</button>}
            {viewer?.role === 'admin' && <a href="/admin" className="flex min-h-11 items-center justify-center rounded-lg border border-[#1B2A4A] px-3 text-sm font-medium text-[#1B2A4A] hover:bg-[#E6EDF5] sm:px-4">จัดการทีม</a>}
            </div>
          </div>
        </div>

        {/* Content Grid */}
        {loading && sensors.length === 0 ? (
           <div className="flex flex-col items-center justify-center h-96 text-slate-400">
             <Loader2 className="w-12 h-12 animate-spin mb-4 text-[#1B2A4A]" />
             <p className="font-medium animate-pulse">กำลังโหลดข้อมูลเซนเซอร์...</p>
           </div>
        ) : error ? (
           <div className="bg-red-50 border border-red-100 rounded-2xl p-8 text-center max-w-lg mx-auto mt-12">
             <WifiOff className="w-16 h-16 text-red-400 mx-auto mb-4" />
             <h3 className="text-lg font-bold text-red-600">เชื่อมต่อข้อมูลไม่สำเร็จ</h3>
             <p className="text-red-500 mb-6">ตรวจสอบการเชื่อมต่อของบริการแล้วลองอีกครั้ง</p>
             <button onClick={fetchSensors} className="bg-red-100 hover:bg-red-200 text-red-700 px-6 py-2 rounded-full font-medium transition-colors">
               ลองใหม่
             </button>
           </div>
        ) : filteredSensors.length === 0 ? (
           <div className="flex flex-col items-center justify-center h-64 text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
             <Filter className="w-10 h-10 mb-2 opacity-50" />
             <p>ไม่พบอุปกรณ์ตามคำค้นหาหรือตัวกรอง</p>
           </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
             {filteredSensors.map((sensor) => (
                <div key={sensor.id} className="min-w-0">
                   <SensorCard {...sensor} onShowAlerts={showAlerts} />
                </div>
             ))}
          </div>
        )}
      </main>

      {/* Modal */}
      <AssignSensorModal
        devices={sensors}
        onAssign={handleAssign}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
      <DeviceManagerModal isOpen={isDeviceManagerOpen} onClose={() => setIsDeviceManagerOpen(false)} onReopen={() => setIsDeviceManagerOpen(true)} onChanged={fetchSensors} />
      <PatientManagerModal isOpen={isPatientManagerOpen} createOnly={viewer?.role === 'staff'} onClose={() => setIsPatientManagerOpen(false)} onReopen={() => setIsPatientManagerOpen(true)} onChanged={fetchSensors} />
    </div>
  );
}

// --- Sub Components for cleaner JSX ---

function StatBadge({ label, value, color, icon }) {
  return (
    <div className={`px-4 py-2 rounded-lg flex flex-col items-center min-w-[90px] ${color}`}>
      <span className="text-xs font-medium flex items-center gap-1">
        {icon} {label}
      </span>
      <span className="text-xl font-bold leading-none mt-1">{value}</span>
    </div>
  );
}

function TabButton({ active, onClick, label, count, isDanger }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`
        min-h-11 px-4 py-2 rounded-md text-sm font-medium flex items-center gap-2 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]
        ${active
          ? (isDanger ? 'bg-red-100 text-red-700' : 'bg-[#E6EDF5] text-[#1B2A4A] shadow-sm')
          : 'text-slate-500 hover:bg-slate-50'
        }
      `}
    >
      {label}
      <span className={`text-xs px-1.5 py-0.5 rounded-full ${active ? 'bg-white/50' : 'bg-slate-100'}`}>
        {count}
      </span>
    </button>
  );
}
