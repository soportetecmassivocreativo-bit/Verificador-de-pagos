import type { Metadata } from 'next';
import './globals.css';
import { cookies, headers } from 'next/headers';
import LogoutButton from '@/components/LogoutButton';
import { verifySessionToken, COOKIE_NAME } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'Verificador de Pagos y Operaciones',
  description: 'Plataforma de verificación automática de Pago Móvil y Transferencias Bancarias en Venezuela',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = cookies();
  const headerStore = headers();
  const host = headerStore.get('host') || '';
  const isTenantPortal = host.startsWith('tenant-') || host.startsWith('tenant.');
  const isDevPortal = host.startsWith('dev-') || host.startsWith('dev.');

  const token = cookieStore.get(COOKIE_NAME)?.value;
  const session = token ? verifySessionToken(token) : null;

  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <header
          className={`border-b shadow-sm sticky top-0 z-50 ${
            isTenantPortal ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <a href="/" className="flex items-center space-x-3">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-sm ${
                    isTenantPortal ? 'bg-indigo-600' : isDevPortal ? 'bg-amber-600' : 'bg-blue-600'
                  }`}
                >
                  {isTenantPortal ? 'TM' : 'VPO'}
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-bold text-lg tracking-tight leading-tight ${
                        isTenantPortal ? 'text-white' : 'text-slate-800'
                      }`}
                    >
                      {isTenantPortal
                        ? 'Consola Maestra del Tenant'
                        : 'Verificador de Pagos y Operaciones'}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        isTenantPortal
                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30'
                          : isDevPortal
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {isTenantPortal ? 'Master Tenant' : isDevPortal ? 'Entorno Dev' : 'Producción'}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-mono ${
                      isTenantPortal ? 'text-indigo-300' : 'text-blue-600'
                    }`}
                  >
                    {isTenantPortal
                      ? 'tenant.verificador-pagos-operaciones.com'
                      : isDevPortal
                      ? 'dev.verificador-pagos-operaciones.com'
                      : 'verificador-pagos-operaciones.com'}
                  </span>
                </div>
              </a>
            </div>
            <nav
              className={`flex items-center space-x-5 text-sm font-medium ${
                isTenantPortal ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              {isTenantPortal ? (
                <>
                  <a href="/" className="hover:text-white transition-colors">
                    Consola Global
                  </a>
                  <a href="/tenants" className="hover:text-white transition-colors">
                    Empresas
                  </a>
                  <a href="/configuracion" className="hover:text-white transition-colors">
                    Personalizar Sistema
                  </a>
                </>
              ) : (
                <>
                  <a href="/" className="hover:text-blue-600 transition-colors">
                    Mi Panel
                  </a>
                  <a href="/verificar" className="hover:text-blue-600 transition-colors">
                    Verificar Pago
                  </a>
                  <a href="/configuracion" className="hover:text-blue-600 transition-colors">
                    Personalizar Empresa
                  </a>
                </>
              )}
              <div
                className={`h-4 w-px mx-1 ${
                  isTenantPortal ? 'bg-slate-700' : 'bg-slate-200'
                }`}
              ></div>
              {session ? (
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs px-2 py-1 rounded-md font-mono ${
                      isTenantPortal
                        ? 'bg-slate-800 text-indigo-300'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                    title={session.email}
                  >
                    {session.email.split('@')[0]}
                  </span>
                  <LogoutButton />
                </div>
              ) : (
                <>
                  <a
                    href="/login"
                    className={
                      isTenantPortal
                        ? 'hover:text-white transition-colors'
                        : 'hover:text-blue-600 transition-colors'
                    }
                  >
                    Ingresar
                  </a>
                  <a
                    href="/registro"
                    className={`${
                      isTenantPortal
                        ? 'bg-indigo-600 hover:bg-indigo-500'
                        : 'bg-blue-600 hover:bg-blue-700'
                    } text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shadow-sm`}
                  >
                    + Registro
                  </a>
                </>
              )}
            </nav>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
