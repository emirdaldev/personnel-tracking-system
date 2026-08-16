import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'default-secret-key-change-in-production'
);

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;

  if (path.startsWith('/yonetici') || path.startsWith('/ik')) {
    return NextResponse.redirect(new URL('/', req.url));
  }

  if (path.startsWith('/takip')) {
    const token = req.cookies.get('app_auth_token')?.value;

    if (!token) {
      return NextResponse.redirect(new URL('/', req.url));
    }

    try {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      const role = String(payload.role);

      if (role !== 'ik' && role !== 'admin') {
        return NextResponse.redirect(new URL('/', req.url));
      }

      return NextResponse.next();

    } catch (error) {
      console.error('Authentication Error:', error);
      const response = NextResponse.redirect(new URL('/', req.url));
      response.cookies.delete('app_auth_token'); 
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/yonetici/:path*', 
    '/ik/:path*', 
    '/takip/:path*'
  ],
};