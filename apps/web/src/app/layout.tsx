import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Verificador de Pagos - Venezuela',
  description: 'Plataforma multi-tenant de verificación automática de Pago Móvil y Transferencias Bancarias',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <header className="border-b bg-white shadow-sm sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-lg">
                VP
              </div>
              <span className="font-semibold text-xl tracking-tight text-slate-800">
                Verificador de Pagos <span className="text-xs bg-blue-100 text-blue-700 font-medium px-2 py-0.5 rounded-full ml-1">VE</span>
              </span>
            </div>
            <nav className="flex items-center space-x-6 text-sm font-medium text-slate-600">
              <a href="/" className="hover:text-blue-600 transition-colors">Panel Principal</a>
              <a href="/verificar" className="hover:text-blue-600 transition-colors">Verificación Manual</a>
              <a href="/cuentas" className="hover:text-blue-600 transition-colors">Cuentas Receptoras</a>
              <a href="/api/v1/dashboard" target="_blank" className="text-xs bg-slate-100 px-2 py-1 rounded text-slate-500 hover:text-slate-700">API Status</a>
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
