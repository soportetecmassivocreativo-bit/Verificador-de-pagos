import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Verificador de Pagos y Operaciones',
  description: 'Plataforma de verificación automática de Pago Móvil y Transferencias Bancarias en Venezuela',
};

import { cookies } from 'next/headers';
import LogoutButton from '@/components/LogoutButton';
import { verifySessionToken, COOKIE_NAME } from '@/lib/auth';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const session = token ? verifySessionToken(token) : null;

  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <header className="border-b bg-white shadow-sm sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <a href="/" className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
                  VPO
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-lg tracking-tight text-slate-800 leading-tight">
                    Verificador de Pagos y Operaciones
                  </span>
                  <span className="text-xs text-blue-600 font-mono">
                    verificador-pagos-operaciones.com
                  </span>
                </div>
              </a>
            </div>
            <nav className="flex items-center space-x-5 text-sm font-medium text-slate-600">
              <a href="/" className="hover:text-blue-600 transition-colors">Panel</a>
              <a href="/verificar" className="hover:text-blue-600 transition-colors">Verificar</a>
              <a href="/tenants" className="hover:text-blue-600 transition-colors">Tenants</a>
              <a href="/configuracion" className="hover:text-blue-600 transition-colors">Personalizar</a>
              <div className="h-4 w-px bg-slate-200 mx-1"></div>
              {session ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded-md font-mono" title={session.email}>
                    {session.email.split('@')[0]}
                  </span>
                  <LogoutButton />
                </div>
              ) : (
                <>
                  <a href="/login" className="hover:text-blue-600 transition-colors">Ingresar</a>
                  <a
                    href="/registro"
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shadow-sm"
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
