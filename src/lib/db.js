// lib/db.js
import { Pool } from 'pg';
//  1. เช็ค Environment: ถ้าเป็น Production ให้ใช้ SSL แบบยอมรับ Self-signed ได้

const isProduction = process.env.NODE_ENV === 'production';

const pool = new Pool({
  host: process.env.DB_HOST ,
  port:  process.env.DB_PORT ,
  user: process.env.DB_USER ,
  password: process.env.DB_PASSWORD,
  database:  process.env.DB_NAME,
  max: process.env.SENSOR_BACKEND === 'postgres' ? 1 : 10,
  idleTimeoutMillis: 30000, // connection idle 30 วิแล้วตัด
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'false' ? false : (isProduction ? { rejectUnauthorized: false } : false)
});

// ทดสอบการเชื่อมต่อ
pool.on('error', (err) => {
  console.error('🔥 PostgreSQL pool error:', err.message);
});


export default pool;
