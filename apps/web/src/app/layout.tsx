import type { Metadata } from 'next';
import './globals.css';
import { cookies, headers } from 'next/headers';
import { prisma } from '@verificador/db';
import { verifySessionToken, COOKIE_NAME } from '@/lib/auth';
import BrandHeader from '@/components/BrandHeader';

export const metadata: Metadata = {
  title: 'Verificador de Pagos y Operaciones',
  description: 'Plataforma de verificación automática de Pago Móvil y Transferencias Bancarias en Venezuela',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = cookies();
  const headerStore = headers();
  const host = headerStore.get('host') || '';
  const isTenantPortal = host.startsWith('tenant-') || host.startsWith('tenant.');

  const token = cookieStore.get(COOKIE_NAME)?.value;
  const session = token ? verifySessionToken(token) : null;

  let initialBrand = isTenantPortal
    ? {
        title: 'Consola Maestra del Tenant',
        subtitle: 'tenant.verificador-pagos-operaciones.com',
        logoUrl: '',
        logoText: 'TM',
        primaryColor: '#4f46e5',
        themeMode: 'dark',
      }
    : {
        title: 'Verificador de Pagos y Operaciones',
        subtitle: 'verificador-pagos-operaciones.com',
        logoUrl: '',
        logoText: 'VPO',
        primaryColor: '#2563eb',
        themeMode: 'light',
      };

  try {
    if (isTenantPortal) {
      const master = await prisma.merchant.findFirst({ orderBy: { createdAt: 'asc' } });
      if (master) {
        initialBrand = {
          title: master.tenantName || 'Consola Maestra del Tenant',
          subtitle: master.tenantSubtitle || 'tenant.verificador-pagos-operaciones.com',
          logoUrl: master.tenantLogoUrl || '',
          logoText: master.tenantLogoText || 'TM',
          primaryColor: master.tenantPrimaryColor || '#4f46e5',
          themeMode: master.tenantThemeMode || 'dark',
        };
      }
    } else if (session?.merchantId) {
      const company = await prisma.merchant.findUnique({ where: { id: session.merchantId } });
      if (company) {
        initialBrand = {
          title: company.name || 'Verificador de Pagos y Operaciones',
          subtitle: company.subtitle || 'verificador-pagos-operaciones.com',
          logoUrl: company.logoUrl || '',
          logoText: company.logoText || company.name.slice(0, 2).toUpperCase(),
          primaryColor: company.primaryColor || '#2563eb',
          themeMode: company.themeMode || 'light',
        };
      }
    }
  } catch {}

  return (
    <html lang="es" className={initialBrand.themeMode === 'dark' ? 'dark' : ''}>
      <body
        style={{ '--brand-color': initialBrand.primaryColor } as React.CSSProperties}
        className="min-h-screen bg-slate-50 text-slate-900 antialiased"
      >
        <BrandHeader
          isTenantPortal={isTenantPortal}
          sessionEmail={session?.email || null}
          initialBrand={initialBrand}
        />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
