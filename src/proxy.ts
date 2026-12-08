import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/session';

function getRoleHome(role: string): string {
  if (role === 'PLATFORM_OWNER') return '/platform-admin';
  if (role === 'HR_ADMIN') return '/admin/live';
  if (role === 'OUTLET_MANAGER') return '/manager';
  return '/app';
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  // Jika sudah login, arahkan langsung dari Home ('/') ke portal masing-masing
  if (pathname === '/') {
    if (session) {
      return NextResponse.redirect(new URL(getRoleHome(session.role), req.url));
    }
    return NextResponse.next();
  }

  const isProtected =
    pathname.startsWith('/app') ||
    pathname.startsWith('/manager') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/platform-admin');

  if (!isProtected) return NextResponse.next();

  if (!session) {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Strict 1-to-1 Role Isolation
  if (pathname.startsWith('/platform-admin') && session.role !== 'PLATFORM_OWNER') {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    loginUrl.searchParams.set('required', 'PLATFORM_OWNER');
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith('/admin') && session.role !== 'HR_ADMIN') {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    loginUrl.searchParams.set('required', 'HR_ADMIN');
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith('/manager') && session.role !== 'OUTLET_MANAGER') {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    loginUrl.searchParams.set('required', 'OUTLET_MANAGER');
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith('/app') && session.role !== 'EMPLOYEE') {
    const loginUrl = new URL('/login', req.url);
    loginUrl.searchParams.set('redirect', pathname);
    loginUrl.searchParams.set('required', 'EMPLOYEE');
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/app/:path*', '/manager/:path*', '/admin/:path*', '/platform-admin/:path*'],
};
