import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/require-auth';
export async function GET(request) {
  const user = await currentUser(request);
  return user ? NextResponse.json({ user }) : NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
}
