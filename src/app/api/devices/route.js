import { NextResponse } from 'next/server';
import { getInfluxDB } from '../../../lib/influxdb';
import { usesPostgresReadings, deviceReadings, relativeStart } from '@/lib/postgres-readings';
import { authError, currentUser, canViewDevice } from '@/lib/require-auth';

// จะรับค่า device แทน hospital ทุกๆ 1 ชม
// ทดสอบแบบปกติ (ย้อนหลัง 1 ชม) "http://localhost:3000/api/devices?device=Hospital04"
// ทดสอบด้วย range ที่กำหนด "http://localhost:3000/api/devices?device=Hospital04&range=-24h"
// ทดสอบด้วยช่วงเวลาเจาะจง "http://localhost:3000/api/devices?device=Hospital04&start=2023-11-28T00:00:00Z&stop=2023-11-28T23:59:59Z"
// ทดสอบด้วย fields ที่เลือก "http://localhost:3000/api/devices?device=Hospital04&fields=heart_rate,temperature"
// แสดงผลแบบ JSON สวยๆ "http://localhost:3000/api/devices?device=Hospital04"
export async function GET(request) {
  const denied = await authError(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);

    // 1. รับค่า Params
    const device_id = searchParams.get('device');
    
    // --- จุดที่แก้ไข: เพิ่ม logic การรับค่าเวลา ---
    const startParam = searchParams.get('start'); // รับค่า start (เช่น 2023-11-28T08:00:00Z)
    const stopParam = searchParams.get('stop');   // รับค่า stop (เช่น 2023-11-28T09:00:00Z)
    const relativeRange = searchParams.get('range'); // รับค่า range แบบเดิม (เช่น -1h)

    let rangeQuery = '';

    // Logic: ถ้ามี start ให้ใช้ start/stop, ถ้าไม่มีให้ใช้ relative range
    if (startParam) {
        // กรณีระบุวันเวลาเจาะจง (Custom Date)
        // ถ้ามี stop ก็ใส่ stop ด้วย, ถ้าไม่มี stop ก็เอา start ถึงปัจจุบัน
        const stopString = stopParam ? `, stop: ${stopParam}` : '';
        rangeQuery = `|> range(start: ${startParam}${stopString})`;
    } else if (relativeRange === 'all') {
        rangeQuery = '|> range(start: 1970-01-01T00:00:00Z)';
    } else {
        // กรณีใช้ range ย้อนหลังปกติ (Default: -1h)
        const r = relativeRange || '-1h';
        rangeQuery = `|> range(start: ${r})`;
    }
    // ----------------------------------------

    const defaultFields = 'heart_rate,temperature,BatteryPercent,posture,sequence,timestamp';
    const fieldsParam = searchParams.get('fields') || defaultFields;
    
    if (!device_id) {
      return NextResponse.json({ error: 'Device name (measurement) is required' }, { status: 400 });
    }
    if (!/^[A-Za-z0-9_-]{3,64}$/.test(device_id) || !await canViewDevice(await currentUser(request), device_id)) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ดูอุปกรณ์นี้' }, { status: 403 });
    }
    if ((startParam && (!/^\d{4}-\d\d-\d\dT[\d:.+-]+Z?$/.test(startParam) || !Number.isFinite(Date.parse(startParam)))) ||
        (stopParam && (!startParam || !/^\d{4}-\d\d-\d\dT[\d:.+-]+Z?$/.test(stopParam) || !Number.isFinite(Date.parse(stopParam)) || Date.parse(stopParam) <= Date.parse(startParam))) ||
        (relativeRange && relativeRange !== 'all' && !/^-[1-9]\d*[smhd]$/.test(relativeRange))) {
      return NextResponse.json({ error: 'ช่วงเวลาไม่ถูกต้อง' }, { status: 400 });
    }
    const fields = fieldsParam.split(',');
    if (fields.some(f => !['heart_rate','temperature','BatteryPercent','posture','sequence','timestamp'].includes(f.trim()))) {
      return NextResponse.json({ error: 'ฟิลด์ไม่ถูกต้อง' }, { status: 400 });
    }

    // 2. สร้าง Filter Fields
    const fieldFilter = fields
        .map(f => `r["_field"] == "${f.trim()}"`)
        .join(' or ');

    // 3. Flux Query
    // --- จุดที่แก้ไข: เอา rangeQuery ที่เราสร้างข้างบนมาแปะตรงนี้ ---
    let data;
    if (usesPostgresReadings()) {
      const start = startParam || (relativeRange === 'all' ? '1970-01-01T00:00:00.000Z' : relativeStart(relativeRange || '-1h'));
      data = await deviceReadings(device_id, start, stopParam || new Date().toISOString(), true);
      data = data.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => key === '_time' || fields.map(field => field.trim()).includes(key))));
    } else {
      const { queryApi, bucket } = getInfluxDB();
      const fluxQuery = `
      from(bucket: "${bucket}")
        ${rangeQuery}  
        |> filter(fn: (r) => r["_measurement"] == "${device_id}")
        |> filter(fn: (r) => ${fieldFilter})
        |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
        |> sort(columns: ["_time"], desc: true)
    `;
    // -----------------------------------------------------------

      data = await queryApi.collectRows(fluxQuery);
    }

    return NextResponse.json({ 
      success: true, 
      device: device_id,
      count: data.length, 
      data: data 
    });

  } catch (error) {
    console.error('InfluxDB Error:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch data' }, 
      { status: 500 }
    );
  }
}
