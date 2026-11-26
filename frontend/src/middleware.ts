import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

export const config = {
  matcher: ['/admin/:path*', '/professor/:path*', '/verify/:path*', '/student/:path*', '/register/:path*', '/login'],
};

function getRoleHome(role?: string): string {
  if (role === 'admin') return '/admin';
  if (role === 'professor') return '/professor';
  if (role === 'student') return '/student';
  return '/login';
}

export async function middleware(request: NextRequest) {
  const token = request.cookies.get('access_token')?.value;
  const { pathname } = request.nextUrl;
  const isLoginPage = pathname === '/login';

  let role: string | null = null;

  if (token) {
    try {
      const jwtSecret = process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production';
      const secret = new TextEncoder().encode(jwtSecret);
      const { payload } = await jwtVerify(token, secret, {
        algorithms: ['HS256'],
      });
      if (typeof payload.role === 'string') {
        role = payload.role;
      }
    } catch {
      role = null;
    }
  }

  // No token or invalid token
  if (!role) {
    if (isLoginPage) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const roleHome = getRoleHome(role);

  // Valid token accessing /login -> redirect to role home
  if (isLoginPage) {
    return NextResponse.redirect(new URL(roleHome, request.url));
  }

  // Check role permissions on protected paths
  if ((pathname.startsWith('/admin') || pathname.startsWith('/register')) && role !== 'admin') {
    return NextResponse.redirect(new URL(roleHome, request.url));
  }
  if (pathname.startsWith('/professor') && role !== 'professor') {
    return NextResponse.redirect(new URL(roleHome, request.url));
  }
  if (pathname.startsWith('/verify') && role !== 'professor' && role !== 'admin') {
    return NextResponse.redirect(new URL(roleHome, request.url));
  }
  if (pathname.startsWith('/student') && role !== 'student') {
    return NextResponse.redirect(new URL(roleHome, request.url));
  }

  return NextResponse.next();
}

