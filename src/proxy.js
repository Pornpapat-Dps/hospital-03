import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';

export function proxy(request) {
  const token = request.cookies.get('token')?.value;
  let authorized = false;
  try {
    if (token && process.env.JWT_SECRET) {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      authorized = payload.authMethod === 'otp';
    }
  } catch { /* Expired or invalid token. */ }
  if (authorized) return NextResponse.next();
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
  }
  const login = new URL('/auth/login', request.url);
  login.searchParams.set('next', request.nextUrl.pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ['/PatientMonitor/:path*', '/admin/:path*'],
};
