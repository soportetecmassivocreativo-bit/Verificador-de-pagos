import { NextRequest, NextResponse } from 'next/server';

const COOKIE_NAME = 'vpo_session';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const host = req.headers.get('host') || '';
  const isTenantPortal = host.startsWith('tenant-') || host.startsWith('tenant.');
  const token = req.cookies.get(COOKIE_NAME)?.value;

  // Bloquear cualquier ruta pública de registro y enviarla siempre al login
  if (pathname.startsWith('/registro')) {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  const isProtectedPage =
    pathname === '/' ||
    pathname.startsWith('/verificar') ||
    pathname.startsWith('/configuracion') ||
    pathname.startsWith('/tenants') ||
    pathname.startsWith('/usuarios');

  if (isProtectedPage && !token) {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  // En el portal de empresas no se permite ver el directorio global de tenants ni el gestor global de usuarios
  if (!isTenantPortal && (pathname.startsWith('/tenants') || pathname.startsWith('/usuarios'))) {
    return NextResponse.redirect(new URL('/', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/registro/:path*',
    '/verificar/:path*',
    '/configuracion/:path*',
    '/tenants/:path*',
    '/usuarios/:path*',
  ],
};
