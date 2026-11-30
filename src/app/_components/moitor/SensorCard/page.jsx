import { Heart, Thermometer, User, Activity, Zap, AlertTriangle, BellRing } from 'lucide-react';
import StatusBadge from '../StatusBadge/page';
import PatientInfo from '../PatientInfo/page';
import VitalSign from '../VitalSign/page';
import BatteryIndicator from '../BatteryIndicator/page';
import { staleAfterSeconds } from '@/lib/sensor-timing';

const statusColorMap = {
  critical: 'border-red-500',
  active: 'border-emerald-500',
  stale: 'border-amber-500',
  inactive: 'border-slate-400',
  available: 'border-gray-300',
};

// ✅ เพิ่ม Posture Mapping
const postureMap = {
  0: { text: 'นอนหรือนั่งพัก', icon: User, color: 'text-blue-600' },
  1: { text: 'ยืนหรือเดินช้า', icon: Activity, color: 'text-green-600' },
  2: { text: 'เดินเร็วหรือวิ่งเบา', icon: Zap, color: 'text-orange-600' },
  3: { text: 'ล้ม', icon: AlertTriangle, color: 'text-red-600' },
};

// ✅ Helper function แปลง posture
const getPostureInfo = (posture) => {
  const postureValue = parseInt(posture);
  return postureMap[postureValue] || { 
    text: 'Unknown', 
    icon: User, 
    color: 'text-gray-400' 
  };
};

export default function SensorCard({ 
  id,
  status = 'available',
  patientName,
  hn,
  heartRate = 0,
  temperature = 0,
  batteryPercent = 0,
  posture,
  timestamp,
  hasReading = false,
  staleReading = false,
  alerts = [],
  onShowAlerts
}) {
  const borderColor = statusColorMap[status] || statusColorMap.available;
  const isAvailable = status === 'available';
  const isCritical = status === 'critical';
  
  // ✅ ดึงข้อมูล posture
  const postureInfo = getPostureInfo(posture);
  const PostureIcon = postureInfo.icon;

  return (
    <div className={`rounded-xl shadow-lg overflow-hidden transition-all duration-300 hover:shadow-xl ${
      isAvailable 
        ? 'bg-white border-2 border-dashed border-gray-300' 
        : `bg-white border-l-8 ${borderColor}`
    }`}>
      
      <div className="p-5">
        
        {/* Header */}
        <div className="flex justify-between items-start mb-3">
          <StatusBadge status={status} />
          {hasReading && <BatteryIndicator percent={batteryPercent} />}
        </div>

        {/* Device ID */}
        <h3 className="text-lg font-bold text-gray-900 mb-2">{id}</h3>
        {alerts.length > 0 && <button type="button" onClick={() => onShowAlerts?.(id)} className={`mb-3 flex min-h-11 w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B2A4A] ${alerts.some(alert => alert.severity === 'critical') ? 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100' : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'}`}><span className="flex items-center gap-2"><BellRing size={17} /> แจ้งเตือนเซนเซอร์</span><span>{alerts.length} รายการ</span></button>}
        {staleReading && !alerts.length && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">ข้อมูลเก่ากว่า {staleAfterSeconds} วินาที ตรวจสอบการเชื่อมต่อ</p>}

        {hasReading ? (
          <>
            {/* Patient Info */}
            {isAvailable ? (
              <p className="mb-3 text-sm text-slate-500">ยังไม่ได้ผูกกับผู้ป่วย · ข้อมูลเซนเซอร์จำลอง</p>
            ) : (
              <div className="mb-3">
                <PatientInfo patientName={patientName} hn={hn} />
              </div>
            )}

            {/* Vital Signs */}
            <div className="grid grid-cols-2 gap-3 mb-3">
              <VitalSign
                icon={Heart}
                label="Heart Rate"
                value={heartRate}
                unit="bpm"
                colorClass={isCritical ? 'red' : 'green'}
              />
              <VitalSign
                icon={Thermometer}
                label="Temp"
                value={temperature}
                unit="°C"
                colorClass="blue"
              />
            </div>

            {/* Footer - แสดง Posture แบบใหม่ */}
            <div className="flex items-center justify-between text-xs pt-2 border-t border-gray-100">
              <div className="flex items-center gap-1.5">
                <PostureIcon className={`w-4 h-4 ${postureInfo.color}`} />
                <span className="font-medium text-gray-500">Posture:</span>
                <span className={`font-semibold ${postureInfo.color}`}>
                  {postureInfo.text}
                </span>
              </div>
              <time className="text-gray-500" dateTime={timestamp} title={new Date(timestamp).toLocaleString('th-TH')}>
                {new Date(timestamp).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </time>
            </div>

            {/* Action Button */}
            {!isAvailable && <a 
              href={`/PatientMonitor/${id}`} 
              className="mt-3 block text-center bg-blue-50 hover:bg-blue-100 text-blue-600 hover:text-blue-800 text-sm font-semibold py-2 rounded-lg transition-colors"
            >
              View Details →
            </a>}
          </>
        ) : (
          <p className="py-12 text-center text-sm text-slate-500">ยังไม่มีข้อมูลจากเซนเซอร์</p>
        )}
      </div>
    </div>
  );
}
