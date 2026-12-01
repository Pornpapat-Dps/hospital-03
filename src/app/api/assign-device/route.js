import { NextResponse } from "next/server";
import { getInfluxDB } from "@/lib/influxdb";
import { usesPostgresReadings, latestReadings, deviceReadings, relativeStart } from '@/lib/postgres-readings';
import pool from "@/lib/db";
import { authError, currentUser, canViewDevice } from '@/lib/require-auth';

// ==========================================
// POST: กำหนดเซนเซอร์ให้กับผู้ป่วย
// ==========================================
export async function POST(request) {
  const denied = await authError(request, 'admin');
  if (denied) return denied;
  const client = await pool.connect();

  try {
    // 1. รับข้อมูลจาก Frontend
    const {
      device_id,
      hn,
      patient_name,
      patient_lastname,
      gender,
      date_of_birth,
    } = await request.json();

    // 2. Validate Required Fields
    if (!device_id) {
      return NextResponse.json(
        { success: false, error: "device_id is required" },
        { status: 400 }
      );
    }

    if (!hn) {
      return NextResponse.json(
        { success: false, error: "hn is required" },
        { status: 400 }
      );
    }

    // The simulator starts writing only after this assignment is saved.
    await client.query("BEGIN");

    try {
      // Existing patients are looked up by HN; assigning a sensor must not erase their details.
      let patientResult = await client.query('SELECT * FROM patient WHERE hn = $1 FOR UPDATE', [hn]);
      if (patientResult.rows[0]?.active === false) {
        const error = new Error('HN นี้พักการติดตามอยู่ กรุณาเปิดกลับมาก่อน');
        error.status = 409;
        throw error;
      }
      if (patientResult.rows.length === 0) {
        if (!patient_name?.trim()) {
          throw new Error('กรุณาระบุชื่อผู้ป่วยใหม่');
        }
        patientResult = await client.query(
          'INSERT INTO patient (hn, name, lastname, gender, date_of_birth) VALUES ($1, $2, $3, $4, $5) RETURNING *',
          [hn, patient_name.trim(), patient_lastname || null, gender || null, date_of_birth || null]
        );
      }
      const patient = patientResult.rows[0];
      const currentAssignment = await client.query(
        "SELECT device_id FROM assign_device WHERE hn = $1 AND status = 'active' LIMIT 1",
        [hn]
      );
      if (currentAssignment.rows.length) {
        const error = new Error(`ผู้ป่วยรายนี้จับคู่กับ ${currentAssignment.rows[0].device_id} แล้ว`);
        error.status = 409;
        throw error;
      }
      console.log(`✅ Patient ${hn} saved`);

      // 4.2 บันทึก/อัปเดต Device
      const deviceResult = await client.query('SELECT * FROM device WHERE device_id = $1 AND active = true', [device_id]);
      if (deviceResult.rows.length === 0) throw new Error(`ไม่พบเซนเซอร์ ${device_id}`);
      console.log(`✅ Device ${device_id} saved`);

      // 4.3 ตรวจสอบว่า Device ถูกใช้งานอยู่หรือไม่
      const checkActiveQuery = `
        SELECT * FROM assign_device 
        WHERE device_id = $1 AND status = 'active'
        LIMIT 1;
      `;
      const activeCheck = await client.query(checkActiveQuery, [device_id]);

      if (activeCheck.rows.length > 0) {
        const existing = activeCheck.rows[0];
        throw new Error(
          `เซนเซอร์ ${device_id} กำลังใช้งานกับ ${existing.patient_name} (HN: ${existing.hn})`
        );
      }

      // 4.4 สร้าง Assignment
      const assignQuery = `
        INSERT INTO assign_device (hn, device_id, patient_name, patient_lastname, status)
        VALUES ($1, $2, $3, $4, 'active')
        RETURNING *;
      `;

      const assignResult = await client.query(assignQuery, [
        hn,
        device_id,
        patient.name,
        patient.lastname,
      ]);
      console.log(`✅ Assignment: ${device_id} → ${patient_name}`);

      // 5. Commit Transaction
      await client.query("COMMIT");

      // 6. ส่งผลลัพธ์
      return NextResponse.json({
        success: true,
        message: `กำหนด "${patient.name}" (HN: ${hn}) ให้ ${device_id} สำเร็จ!`,
        data: {
          patient: patientResult.rows[0],
          device: deviceResult.rows[0],
          assignment: assignResult.rows[0],
        },
      }, { status: 200 });

    } catch (txError) {
      await client.query("ROLLBACK");
      console.error("❌ Transaction Error:", txError.message);
      throw txError;
    }

  } catch (error) {
    console.error("❌ POST API Error:", error);
    const isDev = process.env.NODE_ENV === "development";
    
    return NextResponse.json({
      success: false,
      error: error.status === 409 || isDev ? error.message : "เกิดข้อผิดพลาด กรุณาลองใหม่",
    }, { status: error.status || 500 });

  } finally {
    client.release();
  }
}

// ==========================================
// GET: ดึงข้อมูลเซนเซอร์
// - ไม่ระบุ device_id = Dashboard (ทั้งหมด)
// - ระบุ device_id = Detail Page (ข้อมูลย้อนหลัง)
// ==========================================
export async function GET(request) {
  const denied = await authError(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url);
    const device_id = searchParams.get("device_id");
    const range = searchParams.get("range") || "-1h";
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const at = searchParams.get('at');
    if (device_id && (!/^[A-Za-z0-9_-]{3,64}$/.test(device_id) || !/^-[1-9]\d*[smhd]$/.test(range) || ((start || end) && (!start || !end || !/^\d{4}-\d\d-\d\dT[\d:.+-]+Z?$/.test(start) || !/^\d{4}-\d\d-\d\dT[\d:.+-]+Z?$/.test(end) || !Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end)) || Date.parse(start) >= Date.parse(end))))) {
      return NextResponse.json({ error: 'อุปกรณ์หรือช่วงเวลาไม่ถูกต้อง' }, { status: 400 });
    }

    // ==========================================
    // Mode 1: Dashboard (ดูทั้งหมด)
    // ==========================================
    if (!device_id) {
      if (at && (!Number.isFinite(Date.parse(at)) || Date.parse(at) > Date.now() || Date.now() - Date.parse(at) > 30 * 24 * 60 * 60 * 1000)) {
        return NextResponse.json({ success: false, error: 'เลือกเวลาในช่วง 30 วันที่ผ่านมา' }, { status: 400 });
      }
      return await getDashboardData(at, await currentUser(request));
    }

    // ==========================================
    // Mode 2: Detail Page (ดูข้อมูลเฉพาะตัว)
    // ==========================================
    if (!await canViewDevice(await currentUser(request), device_id)) return NextResponse.json({ error: 'ไม่มีสิทธิ์ดูอุปกรณ์นี้' }, { status: 403 });
    return await getDeviceDetail(device_id, range, start, end);

  } catch (error) {
    console.error("❌ GET API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

// ==========================================
// Helper: ดึงข้อมูล Dashboard
// ==========================================
async function getDashboardData(at, user) {
  const stop = at ? new Date(at).toISOString() : null;
  const assignmentJoin = stop
    ? 'a.assigned_at <= $1 AND (a.discharged_at IS NULL OR a.discharged_at > $1)'
    : "a.status = 'active'";
  const visibleDevice = stop
    ? 'EXISTS (SELECT 1 FROM device_active_period period WHERE period.device_id = d.device_id AND period.started_at <= $1 AND (period.ended_at IS NULL OR period.ended_at > $1))'
    : 'd.active = true';
  // 1. ดึงข้อมูล Device + Assignment จาก PostgreSQL
  const postgresQuery = `
    SELECT 
      d.*,
      a.id as assignment_id,
      a.hn,
      a.patient_name,
      a.patient_lastname,
      a.status as assignment_status,
      a.assigned_at,
      p.gender,
      p.date_of_birth
    FROM device d
    LEFT JOIN assign_device a ON d.device_id = a.device_id AND ${assignmentJoin}
    LEFT JOIN patient p ON a.hn = p.hn
    WHERE ${visibleDevice} AND ($${stop ? 2 : 1}::boolean OR EXISTS (SELECT 1 FROM staff_device_access s WHERE s.user_id = $${stop ? 3 : 2} AND s.device_id = d.device_id))
    ORDER BY d.device_id ASC;
  `;

  // 2. ดึงค่าล่าสุดจาก InfluxDB
  const start = at ? new Date(Date.parse(at) - 24 * 60 * 60 * 1000).toISOString() : null;
  let readingsPromise;
  if (usesPostgresReadings()) {
    readingsPromise = latestReadings({ start: start || relativeStart('-1h'), stop: stop || new Date().toISOString() });
  } else {
    const { queryApi, bucket } = getInfluxDB();
    const timeRange = at ? `range(start: ${start}, stop: ${stop})` : 'range(start: -1h)';
    const fluxQuery = `
    from(bucket: "${bucket}")
      |> ${timeRange}
      |> filter(fn: (r) => 
        r["_field"] == "heart_rate" or 
        r["_field"] == "temperature" or 
        r["_field"] == "BatteryPercent" or
        r["_field"] == "posture"
      )
      |> last()
      |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
      |> group(columns: ["_measurement"])
  `;
    readingsPromise = queryApi.collectRows(fluxQuery);
  }

  const [allDevices, recentReadings] = await Promise.all([
    pool.query(postgresQuery, stop ? [stop, user.role === 'admin', user.id] : [user.role === 'admin', user.id]),
    readingsPromise,
  ]);

  // 3. Merge ข้อมูล
  const readingMap = {};
  recentReadings.forEach((row) => {
    readingMap[row._measurement] = row;
  });

  const mergedData = allDevices.rows.map((device) => {
    const candidate = readingMap[device.device_id] || {};
    const reading = device.assignment_id && candidate._time && Date.parse(candidate._time) >= Date.parse(device.assigned_at) ? candidate : {};
    return {
      ...device,
      sensor_data: {
        heart_rate: reading.heart_rate || 0,
        temperature: reading.temperature || 0,
        battery_percent: reading.BatteryPercent || 0,
        posture: reading.posture || 0,
        last_seen: reading._time || null,
      },
      status: calculateStatus(reading.heart_rate, device.assignment_id ? 'active' : null),
    };
  });

  return NextResponse.json({
    success: true,
    mode: "overview",
    snapshot_at: stop,
    count: mergedData.length,
    data: mergedData,
  });
}

// ==========================================
// Helper: ดึงข้อมูลเฉพาะ Device
// ==========================================
async function getDeviceDetail(device_id, range, start, end) {

  // 2. ดึงข้อมูล Assignment จาก PostgreSQL
  const postgresQuery = `
    SELECT 
      d.*,
      a.id as assignment_id,
      a.hn,
      a.patient_name,
      a.patient_lastname,
      a.status as assignment_status,
      a.assigned_at,
      p.gender,
      p.date_of_birth
    FROM device d
    LEFT JOIN assign_device a ON d.device_id = a.device_id AND a.status = 'active'
    LEFT JOIN patient p ON a.hn = p.hn
    WHERE d.device_id = $1 AND d.active = true;
  `;

  const postgresResult = await pool.query(postgresQuery, [device_id]);
  const isAssigned =
    postgresResult.rows.length > 0 &&
    postgresResult.rows[0].assignment_status === "active";
  if (!postgresResult.rows.length) return NextResponse.json({ error: 'ไม่พบอุปกรณ์' }, { status: 404 });
  if (!isAssigned && !(start && end)) return NextResponse.json({ success: true, device_id, exists_in_influxdb: false, info: postgresResult.rows[0], is_assigned: false, sensor_data: [] });

  let historicalData;
  if (usesPostgresReadings()) {
    historicalData = await deviceReadings(device_id, start || relativeStart(range), end || new Date().toISOString());
  } else {
    const { queryApi, bucket } = getInfluxDB();
    const sanitizedDeviceId = device_id.replace(/["\\]/g, "");
    const timeRange = start && end ? `range(start: ${start}, stop: ${end})` : `range(start: ${range})`;
    const historicalQuery = `
    from(bucket: "${bucket}")
      |> ${timeRange}
      |> filter(fn: (r) => r["_measurement"] == "${sanitizedDeviceId}")
      |> filter(fn: (r) => 
        r["_field"] == "heart_rate" or 
        r["_field"] == "temperature" or 
        r["_field"] == "BatteryPercent" or
        r["_field"] == "posture"
      )
      |> pivot(rowKey:["_time"], columnKey: ["_field"], valueColumn: "_value")
      |> sort(columns: ["_time"])
  `;
    historicalData = await queryApi.collectRows(historicalQuery);
  }
  console.log(`✅ Found ${historicalData.length} data points`);

  // 5. ส่ง Response
  return NextResponse.json({
    success: true,
    device_id: device_id,
    exists_in_influxdb: historicalData.length > 0,
    info: postgresResult.rows.length > 0 ? postgresResult.rows[0] : null,
    is_assigned: isAssigned,
    sensor_data: historicalData.map((row) => ({
      _time: row._time,
      heart_rate: row.heart_rate || 0,
      temperature: row.temperature || 0,
      BatteryPercent: row.BatteryPercent || 0,
      posture: row.posture || 0,
    })),
  });
}

// ==========================================
// Helper: คำนวณ Status
// ==========================================
function calculateStatus(heartRate, assignmentStatus) {
  if (!assignmentStatus || assignmentStatus !== "active") {
    return "available";
  }

  if (!heartRate || heartRate === 0) {
    return "inactive";
  }

  if (heartRate > 100 || heartRate < 60) {
    return "critical";
  }

  return "active";
}
