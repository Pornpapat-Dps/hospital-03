import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// ================================
// 1. Configs & Constants
// ================================

const POSTURE_MAP = {
  0: { text: 'นอน/นั่ง', color: '#64748b' },
  1: { text: 'ยืน/เดิน', color: '#10b981' },
  2: { text: 'เดินเร็ว/วิ่ง', color: '#f59e0b' },
  3: { text: 'ล้ม', color: '#dc2626' },
};

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;

// ✅ ตาราง Config ใหม่ ตาม Logic ของคุณ
const CHART_CONFIGS = [
  // --- 1. ระยะสั้น (เน้นข้อมูลละเอียด) ---
  { 
    max: 1 * HOUR,      
    ticks: 12,          
    interval: 5 * MIN,  // (1ชม./12จุด = 5นาที) *แก้ไขจาก 15 เพื่อให้ได้ 12 จุดจริง
    angle: -30          // อ่านง่าย
  },
  { 
    max: 6 * HOUR,      
    ticks: 18,          
    interval: 20 * MIN, 
    angle: -30 
  },
  { 
    max: 24 * HOUR,     
    ticks: 24,          // Ticks เยอะมาก
    interval: 1 * HOUR, 
    angle: -45          // *เอียงเยอะหน่อย กันทับกัน
  },
  { 
    max: 2 * DAY,       
    ticks: 16,          
    interval: 3 * HOUR, 
    angle: -30 
  },

  // --- 2. ระยะกลาง (ยืดหยุ่น) ---
  { 
    max: 7 * DAY,       
    ticks: 7,           // Ticks น้อย
    interval: 1 * DAY,  
    angle: 0            // *แนวนอนเลย อ่านง่ายสุด
  },
  { 
    max: 14 * DAY,      
    ticks: 14,          
    interval: 1 * DAY,  
    angle: -30 
  },
  { 
    max: 31 * DAY,      
    ticks: 15,          
    interval: 2 * DAY,  
    angle: -30 
  },
  { 
    max: 92 * DAY,      
    ticks: 12,          
    interval: 7 * DAY,  // ประมาณ 1 สัปดาห์
    angle: -30 
  },

  // --- 3. ระยะยาว (คงที่ 12 จุด) ---
  // ใช้มุม -45 เพราะมักจะมี ปี พ.ศ. เข้ามาด้วย (ข้อความยาว)
  { max: 183 * DAY,     ticks: 12, interval: 14 * DAY,   angle: -45 }, // 6 เดือน
  { max: 365 * DAY,     ticks: 12, interval: 1 * MONTH,  angle: -45 }, // 1 ปี
  { max: 730 * DAY,     ticks: 12, interval: 2 * MONTH,  angle: -45 }, // 2 ปี
  { max: 1825 * DAY,    ticks: 12, interval: 5 * MONTH,  angle: -45 }, // 5 ปี
  { max: Infinity,      ticks: 12, interval: 10 * MONTH, angle: -45 }, // 10 ปี+
];

// ================================
// 2. Helper Logic (คงเดิม)
// ================================

const getConfig = (data) => {
  if (!data || data.length === 0) return CHART_CONFIGS[0];
  const duration = new Date(data[data.length - 1]._time) - new Date(data[0]._time);
  return CHART_CONFIGS.find(c => duration <= c.max) || CHART_CONFIGS[CHART_CONFIGS.length - 1];
};

const processData = (data, interval) => {
  if (!data || data.length === 0) return [];
  // ถ้า Interval น้อยกว่า 1 ชม. ไม่ต้องย่อข้อมูล (เพื่อความละเอียด)
  if (interval < 1 * HOUR) return data;

  const grouped = [];
  let currentGroup = [];
  let startTime = new Date(data[0]._time).getTime();

  for (const point of data) {
    const time = new Date(point._time).getTime();
    if (time < startTime + interval) {
      currentGroup.push(point);
    } else {
      if (currentGroup.length) grouped.push(averageGroup(currentGroup));
      currentGroup = [point];
      startTime += interval;
      while (time >= startTime + interval) startTime += interval;
    }
  }
  if (currentGroup.length) grouped.push(averageGroup(currentGroup));
  return grouped;
};

const averageGroup = (group) => {
  const count = group.length;
  const sum = group.reduce((acc, cur) => ({
    hr: acc.hr + (cur.heart_rate || 0),
    temp: acc.temp + (cur.temperature || 0),
    bat: acc.bat + (cur.BatteryPercent || 0),
  }), { hr: 0, temp: 0, bat: 0 });

  return {
    _time: group[count - 1]._time,
    heart_rate: Number((sum.hr / count).toFixed(1)),
    temperature: Number((sum.temp / count).toFixed(1)),
    BatteryPercent: Number((sum.bat / count).toFixed(1)),
    posture: group[count - 1].posture 
  };
};

const getTickValues = (data, count) => {
  if (!data.length) return [];
  if (data.length <= count) return data.map(d => d._time);
  
  const step = (data.length - 1) / (count - 1);
  const ticks = [];
  for (let i = 0; i < count; i++) {
    const index = Math.round(i * step);
    if (data[index]) ticks.push(data[index]._time);
  }
  return [...new Set(ticks)];
};

// One axis per panel keeps units and ticks legible on narrow screens.
const METRICS = {
  heart_rate: { title: 'อัตราการเต้นหัวใจ', unit: 'bpm', color: '#B42338', key: 'heart_rate' },
  temperature: { title: 'อุณหภูมิ', unit: '°C', color: '#175CD3', key: 'temperature' },
  battery: { title: 'แบตเตอรี่', unit: '%', color: '#087F5B', key: 'BatteryPercent' },
  posture: { title: 'ท่าทาง', unit: 'ระดับ', color: '#B54708', key: 'posture' },
};

function MetricTooltip({ active, payload, label, metric }) {
  if (!active || !payload?.length) return null;
  const value = payload[0]?.value;
  return <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-lg">
    <p className="text-slate-600">{new Date(label).toLocaleString('th-TH')}</p>
    <p className="font-semibold text-[#101828]">{metric.title}: {metric.key === 'posture' ? POSTURE_MAP[value]?.text || 'ไม่ทราบ' : `${value} ${metric.unit}`}</p>
  </div>;
}

function MetricPanel({ metric, data, formatTime, getYAxisDomain }) {
  const chartRef = useRef(null);
  const [chartWidth, setChartWidth] = useState(320);
  useEffect(() => {
    if (!chartRef.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width);
      setChartWidth((previous) => previous === width ? previous : width);
    });
    observer.observe(chartRef.current);
    return () => observer.disconnect();
  }, []);
  const latest = data[data.length - 1]?.[metric.key];
  const domain = metric.key === 'posture' ? [0, 3] : metric.key === 'BatteryPercent' ? [0, 100] : getYAxisDomain(metric.key);
  const tickCount = chartWidth < 300 ? 2 : chartWidth < 480 ? 3 : chartWidth < 700 ? 4 : 6;
  const ticks = getTickValues(data, Math.min(tickCount, data.length));
  const compactTime = (value) => {
    if (chartWidth >= 480) return formatTime(value);
    const date = new Date(value);
    const span = new Date(data[data.length - 1]._time) - new Date(data[0]._time);
    return span <= 2 * DAY
      ? date.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
      : `${date.getDate()}/${date.getMonth() + 1}`;
  };
  return <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4" aria-label={`กราฟ${metric.title}`}>
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <h4 className="text-sm font-semibold text-[#1B2A4A]">{metric.title}</h4>
      <p className="text-sm font-medium tabular-nums text-[#101828]">{latest == null ? '—' : metric.key === 'posture' ? POSTURE_MAP[latest]?.text || 'ไม่ทราบ' : `${latest} ${metric.unit}`}</p>
    </div>
    <div ref={chartRef} className="h-56 min-w-0 w-full sm:h-64" role="img" aria-label={`แนวโน้ม${metric.title} ${data.length} จุดข้อมูล`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 12 }}>
          <CartesianGrid stroke="#E6EDF5" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="_time" ticks={ticks} tickFormatter={compactTime} tick={{ fontSize: 10, fill: '#475467' }} tickLine={false} axisLine={false} minTickGap={24} height={40} />
          <YAxis domain={domain} ticks={metric.key === 'posture' ? [0, 1, 2, 3] : undefined} width={48} tick={{ fontSize: 10, fill: '#475467' }} tickLine={false} axisLine={false} allowDecimals={metric.key !== 'posture'} />
          <Tooltip content={<MetricTooltip metric={metric} />} />
          <Line type={metric.key === 'posture' ? 'stepAfter' : 'monotone'} dataKey={metric.key} stroke={metric.color} strokeWidth={2} dot={false} connectNulls={false} activeDot={{ r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  </section>;
}

export default function MonitorCharts({ historyData, selectedChart, getYAxisDomain, formatTime }) {
  const config = useMemo(() => getConfig(historyData), [historyData]);
  const processedData = useMemo(() => processData(historyData, config.interval), [historyData, config]);
  if (!processedData.length) {
    return <div className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#E6EDF5]/30 p-6 text-center text-slate-600"><Activity aria-hidden="true" className="mb-3" size={28} /><p>ไม่มีข้อมูลในช่วงเวลานี้</p></div>;
  }
  const metrics = selectedChart === 'all' ? Object.values(METRICS) : [METRICS[selectedChart]].filter(Boolean);
  return <div className={`grid min-w-0 gap-4 ${metrics.length > 1 ? 'lg:grid-cols-2' : ''}`}>
    {metrics.map((metric) => <MetricPanel key={metric.key} metric={metric} data={processedData} formatTime={formatTime} getYAxisDomain={getYAxisDomain} />)}
  </div>;
}
