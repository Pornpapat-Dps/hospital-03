"use client";

import { useState, useEffect, useCallback, useMemo } from 'react';
import { use } from 'react';
import { ArrowLeft, Activity, AlertTriangle, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { notify } from '@/lib/sweetalert';
import { staleAfterMs, staleAfterSeconds } from '@/lib/sensor-timing';

// Components
import PatientInfoCard from './_components/PatientInfoCard/page';
import DeviceInfoCard from './_components/DeviceInfoCard/page';
import VitalStatsCards from './_components/VitalStatsCards/page';
import ChartControls from './_components/ChartControls/page';
import MonitorCharts from './_components/MonitorCharts/page';
import ExportDataCard from './_components/ExportDataCard/page';

export default function ViewDetailsPage({ params }) {
  const unwrappedParams = use(params);
  const deviceId = unwrappedParams.id;

  // States
  const [deviceInfo, setDeviceInfo] = useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState('-1h');
  const [selectedChart, setSelectedChart] = useState('all');
  const [customMode, setCustomMode] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);

  // ✅ Downsampling Function
  const downsampleData = useCallback((data, maxPoints = 100) => {
    if (data.length <= maxPoints) return data;
    
    const interval = Math.ceil(data.length / maxPoints);
    const sampled = [];
    
    sampled.push(data[0]);
    
    for (let i = interval; i < data.length - interval; i += interval) {
      let maxDiff = 0;
      let selectedPoint = data[i];
      
      for (let j = i; j < Math.min(i + interval, data.length); j++) {
        const hrDiff = Math.abs(
          (data[j].heart_rate || 0) - (data[i - 1]?.heart_rate || 0)
        );
        const tempDiff = Math.abs(
          (data[j].temperature || 0) - (data[i - 1]?.temperature || 0)
        ) * 10;
        const batteryDiff = Math.abs(
          (data[j].BatteryPercent || 0) - (data[i - 1]?.BatteryPercent || 0)
        ) * 0.5;
        const postureDiff = Math.abs(
          (data[j].posture || 0) - (data[i - 1]?.posture || 0)
        ) * 20;
        
        const totalDiff = hrDiff + tempDiff + batteryDiff + postureDiff;
        
        if (totalDiff > maxDiff) {
          maxDiff = totalDiff;
          selectedPoint = data[j];
        }
      }
      
      sampled.push(selectedPoint);
    }
    
    sampled.push(data[data.length - 1]);
    
    return sampled;
  }, []);

  // ✅ คำนวณข้อมูลที่จะแสดงผล
  const displayData = useMemo(() => {
    setIsProcessing(true);
    
    if (historyData.length === 0) {
      setIsProcessing(false);
      return [];
    }
    
    let maxPoints = 100;
    
    if (customMode && startDate && endDate) {
      const daysDiff = (new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24);
      
      if (daysDiff <= 1) maxPoints = 200;
      else if (daysDiff <= 7) maxPoints = 300;
      else if (daysDiff <= 30) maxPoints = 400;
      else if (daysDiff <= 90) maxPoints = 500;
      else if (daysDiff <= 365) maxPoints = 600;
      else maxPoints = 800;
      
    } else {
      const rangeMaxPoints = {
        '-1h': 60,
        '-6h': 100,
        '-24h': 200,
        '-7d': 300,
        '-30d': 400,
        '-90d': 500,
        '-180d': 600,
        '-365d': 700,
        '-730d': 750,
        '-1825d': 800,
        '-3650d': 800
      };
      maxPoints = rangeMaxPoints[range] || 100;
    }
    
    const result = downsampleData(historyData, maxPoints);
    
    setTimeout(() => setIsProcessing(false), 300);
    
    return result;
  }, [historyData, customMode, startDate, endDate, range, downsampleData]);

  // Fetch Data
  const fetchData = useCallback(async () => {
    try {
      let apiUrl = `/api/assign-device?device_id=${deviceId}`;
      
      if (customMode && startDate && endDate) {
        const start = new Date(startDate).toISOString();
        const end = new Date(endDate).toISOString();
        apiUrl += `&start=${start}&end=${end}`;
      } else {
        apiUrl += `&range=${range}`;
      }

      const res = await fetch(apiUrl);
      const json = await res.json();

      if (res.ok && json.success) {
        setDeviceInfo(json.info);
        
        if (Array.isArray(json.sensor_data)) {
          const sortedData = [...json.sensor_data].sort(
            (a, b) => new Date(a._time) - new Date(b._time)
          );
          setHistoryData(sortedData);
          setLastUpdate(new Date());
        }
      }
    } catch (error) {
      console.error("Error fetching details:", error);
    } finally {
      setLoading(false);
    }
  }, [deviceId, range, customMode, startDate, endDate]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, staleAfterMs > 30000 ? 60000 : 5000);
    return () => clearInterval(interval);
  }, [fetchData]);

  // Format Time
  const formatTime = useCallback((timeStr) => {
    const date = new Date(timeStr);
    
    if (historyData.length === 0) {
      return date.toLocaleDateString('th-TH');
    }
    
    const startTime = new Date(historyData[0]._time);
    const endTime = new Date(historyData[historyData.length - 1]._time);
    const daysDiff = (endTime - startTime) / (1000 * 60 * 60 * 24);
    
    if (daysDiff <= 0.25) {
      return date.toLocaleTimeString('th-TH', { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    }
    
    if (daysDiff <= 2) {
      return date.toLocaleString('th-TH', { 
        day: 'numeric', 
        month: 'short', 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    }
    
    if (daysDiff <= 30) {
      return date.toLocaleDateString('th-TH', { 
        day: 'numeric', 
        month: 'short'
      });
    }
    
    if (daysDiff <= 365) {
      return date.toLocaleDateString('th-TH', { 
        month: 'short',
        year: '2-digit'
      });
    }
    
    return date.toLocaleDateString('th-TH', { 
      month: 'short',
      year: 'numeric'
    });
  }, [historyData]);

  // Y-Axis Domain Calculator
  const getYAxisDomain = useCallback((dataKey) => {
    if (displayData.length === 0) return ['auto', 'auto'];

    const values = displayData.map(d => d[dataKey]).filter(v => v && v > 0);
    if (values.length === 0) return ['auto', 'auto'];

    const min = Math.min(...values);
    const max = Math.max(...values);
    const padding = (max - min) * 0.1 || 5;

    switch(dataKey) {
      case 'heart_rate':
        return [
          Math.max(40, Math.floor(min - padding)), 
          Math.min(160, Math.ceil(max + padding))
        ];
      case 'temperature':
        return [
          Math.max(30, (min - padding).toFixed(1)), 
          Math.min(42, (max + padding).toFixed(1))
        ];
      case 'BatteryPercent':
        return [0, 100];
      case 'posture':
        return [0, 3];
      default:
        return ['auto', 'auto'];
    }
  }, [displayData]);

  // Event Handlers
  const handleQuickSelect = useCallback((rangeValue) => {
    setCustomMode(false);
    setRange(rangeValue);
    setStartDate('');
    setEndDate('');
  }, []);

  const handleCustomDateApply = useCallback(() => {
    if (startDate && endDate) {
      setCustomMode(true);
      fetchData();
    } else {
      notify('กรุณาเลือกวันที่เริ่มต้นและสิ้นสุด', 'warning');
    }
  }, [startDate, endDate, fetchData]);

  const handleClearCustom = useCallback(() => {
    setCustomMode(false);
    setStartDate('');
    setEndDate('');
    setRange('-1h');
  }, []);

  // Loading State
  if (loading && !deviceInfo) {
    return (
      <div className="flex flex-col items-center justify-center min-h-dvh bg-[#E6EDF5]">
        <div className="relative">
          <div className="absolute inset-0 bg-[#3DD6A6] blur-2xl opacity-20"></div>
          <div className="relative animate-spin rounded-full h-16 w-16 border-b-4 border-[#1B2A4A]"></div>
          <Activity className="w-8 h-8 text-[#1B2A4A] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>
        <p className="mt-6 text-slate-700 font-semibold text-lg">กำลังโหลดข้อมูลผู้ป่วย...</p>
        <p className="text-slate-500 text-sm mt-1">กรุณารอสักครู่</p>
      </div>
    );
  }

  // Not Found State
  if (!deviceInfo) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/20 to-indigo-50/30 p-8">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-12 max-w-md text-center">
          <div className="inline-flex p-4 bg-red-100 rounded-full mb-6">
            <AlertTriangle className="w-12 h-12 text-red-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-3">
            ไม่พบอุปกรณ์
          </h2>
          <p className="text-slate-600 mb-6">
            ไม่พบอุปกรณ์หมายเลข <span className="font-mono font-semibold text-slate-900">{deviceId}</span>
          </p>
          <Link 
            href="/PatientMonitor" 
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#1B2A4A] text-white font-semibold rounded-xl hover:bg-[#263d69] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>กลับหน้าหลัก</span>
          </Link>
        </div>
      </div>
    );
  }

  // Calculate Critical Status
  const latestVal = historyData.length > 0 ? historyData[historyData.length - 1] : {};
  const readingAt = latestVal._time ? new Date(latestVal._time) : null;
  const hasReading = Boolean(readingAt && Number.isFinite(readingAt.getTime()));
  const historicalView = customMode || range !== '-1h';
  const isStale = hasReading && !historicalView && Date.now() - readingAt.getTime() > staleAfterMs;
  const isCritical = hasReading && (latestVal.heart_rate > 100 || latestVal.heart_rate < 60) && latestVal.heart_rate > 0;
  const status = !hasReading ? { label: 'ไม่มีข้อมูล', style: 'bg-slate-100 text-slate-700' } : historicalView ? { label: 'ข้อมูลย้อนหลัง', style: 'bg-[#E6EDF5] text-[#1B2A4A]' } : isStale ? { label: 'ข้อมูลเก่า', style: 'bg-amber-100 text-amber-900' } : isCritical ? { label: 'ต้องตรวจสอบ', style: 'bg-red-100 text-red-800' } : { label: 'ข้อมูลล่าสุด', style: 'bg-emerald-100 text-emerald-900' };

  // Main Render
  return (
    <div className="min-h-dvh bg-[#E6EDF5] text-[#101828]">
      
      {/* ✨ Enhanced Header Bar */}
      <div className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto max-w-[1600px] px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between">
            
            {/* Left: Back Button + Patient Name */}
            <div className="flex min-w-0 items-center gap-3">
              <Link 
                href="/PatientMonitor" 
                className="group flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-[#1B2A4A] hover:bg-[#E6EDF5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A]"
              >
                <ArrowLeft className="w-4 h-4 text-slate-600 group-hover:text-[#1B2A4A] group-hover:-translate-x-1 transition-all" />
                <span className="font-semibold text-slate-700 group-hover:text-[#1B2A4A] text-sm">
                  กลับหน้าหลัก
                </span>
              </Link>

              <div className="hidden min-w-0 items-center gap-3 border-l border-slate-200 pl-4 sm:flex">
                <div className="w-10 h-10 rounded-xl bg-[#1B2A4A] flex items-center justify-center shadow-lg">
                  <Activity className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h1 className="truncate text-lg font-semibold text-[#1B2A4A]">
                    {deviceInfo?.patient_name || 'ไม่ระบุชื่อ'}
                  </h1>
                  <p className="text-xs text-slate-500">
                    HN: {deviceInfo?.hn || '-'} • Device: {deviceId}
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Status + Last Update */}
            <div className="flex shrink-0 items-center gap-3">
              
              {/* Last Update Time */}
              <div className="hidden items-center gap-2 rounded-lg bg-[#E6EDF5] px-3 py-2 lg:flex">
                <RefreshCw className="h-3.5 w-3.5 text-[#1B2A4A]" />
                <span className="text-xs text-slate-600 font-medium">
                  ตรวจล่าสุด: {lastUpdate ? lastUpdate.toLocaleTimeString('th-TH') : '—'}
                </span>
              </div>

              {/* Status Badge */}
              <div role="status" className={`flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${status.style}`}><Activity aria-hidden="true" size={16} /><span>{status.label}</span></div>
            </div>
          </div>
        </div>
      </div>

      {/* ✨ Main Content */}
      <div className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
        <div className="mb-5 sm:hidden"><h1 className="text-xl font-semibold text-[#1B2A4A]">{deviceInfo?.patient_name || deviceId}</h1><p className="text-sm text-slate-600">{deviceId}</p></div>
        <p className="mb-5 text-sm text-slate-700">{hasReading ? `ค่าล่าสุดจากเซนเซอร์: ${readingAt.toLocaleString('th-TH')}${isStale ? ` · ข้อมูลเก่ากว่า ${staleAfterSeconds} วินาที` : ''}` : 'ยังไม่มีค่าจากเซนเซอร์ในช่วงเวลาที่เลือก'}</p>
        <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-12">
          
          {/* ✨ Left Sidebar - Info Cards (Sticky) */}
          <div className="order-2 space-y-6 xl:order-1 xl:col-span-3">
            <div className="xl:sticky xl:top-24 space-y-6">
              <PatientInfoCard deviceInfo={deviceInfo} />
              <DeviceInfoCard deviceId={deviceId} deviceInfo={deviceInfo} />
              <ExportDataCard deviceInfo={deviceInfo} deviceId={deviceId} />
            </div>
          </div>

          {/* ✨ Right Content - Vitals & Charts */}
          <div className="order-1 min-w-0 space-y-6 xl:order-2 xl:col-span-9">
            
            {/* Vital Stats Cards */}
            <VitalStatsCards latestVal={latestVal} isCritical={isCritical} isStale={isStale} />
            
            {/* Chart Section */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              
              {/* Chart Controls */}
              <div className="border-b border-slate-200 bg-[#E6EDF5]/50 p-3 sm:p-6">
                <ChartControls 
                  selectedChart={selectedChart}
                  setSelectedChart={setSelectedChart}
                  range={range}
                  customMode={customMode}
                  startDate={startDate}
                  endDate={endDate}
                  onQuickSelect={handleQuickSelect}
                  onStartDateChange={setStartDate}
                  onEndDateChange={setEndDate}
                  onCustomApply={handleCustomDateApply}
                  onClearCustom={handleClearCustom}
                  historyDataLength={historyData.length}
                />
              </div>
              
              {/* Chart Container */}
              <div className="relative min-w-0 bg-white p-3 sm:p-6">
                
                {/* Loading Overlay */}
                {isProcessing && (
                  <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex items-center justify-center z-10 rounded-xl">
                    <div className="flex flex-col items-center gap-3">
                      <div className="relative">
                        <div className="absolute inset-0 bg-blue-500 blur-xl opacity-30 animate-pulse"></div>
                        <div className="relative animate-spin rounded-full h-10 w-10 border-b-3 border-[#1B2A4A]"></div>
                      </div>
                      <p className="text-sm text-slate-700 font-semibold">กำลังประมวลผลข้อมูล...</p>
                      <p className="text-xs text-slate-500">
                        {historyData.length.toLocaleString()} data points
                      </p>
                    </div>
                  </div>
                )}
                
                {/* Chart */}
                <MonitorCharts 
                  historyData={displayData}
                  selectedChart={selectedChart}
                  getYAxisDomain={getYAxisDomain}
                  formatTime={formatTime}
                />
                
                {/* Data Info Badge */}
                {!isProcessing && displayData.length > 0 && (
                  <div className="mt-3 text-right text-xs font-medium text-slate-600">
                    แสดง {displayData.length.toLocaleString()} / {historyData.length.toLocaleString()} จุดข้อมูล
                  </div>
                )}
              </div>

            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
