import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@verificador/db';
import { BcvService, VENEZUELAN_BANKS } from '@verificador/core';
import { formatVes } from '@/lib/utils';
import { verifySessionToken, COOKIE_NAME } from '@/lib/auth';

const bcvService = new BcvService();

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const cookieStore = cookies();
  const headerStore = headers();
  const host = headerStore.get('host') || '';
  const isTenantPortal = host.startsWith('tenant-') || host.startsWith('tenant.');

  const token = cookieStore.get(COOKIE_NAME)?.value;
  const session = token ? verifySessionToken(token) : null;

  if (!session) {
    redirect('/login');
  }

  // ============================================================================
  // VISTA 1: CONSOLA MAESTRA DEL TENANT (tenant-verificador-pagos-operaciones)
  // ============================================================================
  if (isTenantPortal) {
    const [allMerchants, totalGlobalOrders, totalGlobalAccounts, totalGlobalUsers, bcv] =
      await Promise.all([
        prisma.merchant.findMany({
          orderBy: { createdAt: 'asc' },
          include: {
            _count: {
              select: { bankAccounts: true, paymentOrders: true, users: true },
            },
          },
        }),
        prisma.paymentOrder.count(),
        prisma.bankAccount.count(),
        prisma.user.count(),
        bcvService.getOfficialRate().catch(() => ({ rate: 0 })),
      ]);

    const master = allMerchants[0];
    const tenantTitle = master?.tenantName || 'Consola Maestra del Tenant — VPO';

    return (
      <div className="space-y-8">
        {/* Encabezado Maestro del Tenant */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-md">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 px-2.5 py-0.5 rounded-full border border-indigo-400/30">
                Administración Central (SuperAdmin)
              </span>
            </div>
            <h1 className="text-2xl font-bold mt-2">{tenantTitle}</h1>
            <p className="text-slate-400 text-sm mt-1">
              Control total de empresas (agregar/eliminar), gestión de usuarios y personalización de marca (nombre, logo, colores y tema)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-slate-800 border border-slate-700 text-emerald-400 px-3.5 py-2 rounded-xl text-xs sm:text-sm flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>
                BCV:{' '}
                <strong>
                  {bcv.rate > 0 ? `${bcv.rate.toFixed(2)} VES/USD` : 'Consultando...'}
                </strong>
              </span>
            </div>
            <a
              href="/configuracion"
              className="bg-slate-800 hover:bg-slate-700 text-white font-medium px-3.5 py-2 rounded-xl text-xs sm:text-sm border border-slate-700 transition-colors"
            >
              🎨 Personalizar Tenant
            </a>
            <a
              href="/usuarios"
              className="bg-slate-800 hover:bg-slate-700 text-white font-medium px-3.5 py-2 rounded-xl text-xs sm:text-sm border border-slate-700 transition-colors"
            >
              👥 Usuarios ({totalGlobalUsers})
            </a>
            <a
              href="/tenants"
              className="brand-bg text-white font-semibold px-4 py-2 rounded-xl text-xs sm:text-sm transition-all shadow-sm"
            >
              + Gestionar Empresas
            </a>
          </div>
        </div>

        {/* Métricas Globales del Tenant */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Empresas Registradas
            </p>
            <p className="text-3xl font-extrabold text-slate-900 mt-2">{allMerchants.length}</p>
            <p className="text-xs text-slate-400 mt-1">Comercios en la plataforma</p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-purple-600">
              Usuarios Totales
            </p>
            <p className="text-3xl font-extrabold text-purple-600 mt-2">{totalGlobalUsers}</p>
            <p className="text-xs text-slate-400 mt-1">Administradores y operadores</p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              Cuentas Receptoras
            </p>
            <p className="text-3xl font-extrabold text-emerald-600 mt-2">{totalGlobalAccounts}</p>
            <p className="text-xs text-slate-400 mt-1">Afiliadas en todos los bancos</p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Transacciones Globales
            </p>
            <p className="text-3xl font-extrabold text-blue-600 mt-2">{totalGlobalOrders}</p>
            <p className="text-xs text-slate-400 mt-1">Órdenes procesadas</p>
          </div>
        </div>

        {/* Lista de Empresas Administradas por el Tenant */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Empresas Clientes en la Plataforma
              </h2>
              <p className="text-xs text-slate-500">
                Administra colores, logos, usuarios o elimina empresas directamente desde el Tenant
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href="/usuarios"
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Gestionar Usuarios
              </a>
              <a
                href="/tenants"
                className="brand-bg px-3.5 py-2 rounded-xl text-xs font-semibold text-white shadow-sm"
              >
                + Agregar / Eliminar Empresas
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {allMerchants.map((t) => (
              <div
                key={t.id}
                className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 hover:border-indigo-300 transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-2.5">
                      {t.logoUrl ? (
                        <img
                          src={t.logoUrl}
                          alt={t.name}
                          className="w-10 h-10 rounded-xl object-cover border border-slate-200 bg-white"
                        />
                      ) : (
                        <div
                          style={{ backgroundColor: t.primaryColor || '#2563eb' }}
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-extrabold text-xs shadow-sm"
                        >
                          {t.logoText || t.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-mono">
                          {t.rif}
                        </span>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {t.themeMode === 'dark' ? '🌙 Oscuro' : '☀️ Claro'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        t.isActive
                          ? 'text-emerald-700 bg-emerald-50'
                          : 'text-red-700 bg-red-50'
                      }`}
                    >
                      {t.isActive ? 'Activo' : 'Suspendido'}
                    </span>
                  </div>
                  <h3 className="font-bold text-base text-slate-900">{t.name}</h3>
                  <p className="text-xs text-slate-400 font-mono mt-1 break-all">ID: {t.id}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-200/70 text-center">
                  <div>
                    <p className="text-[11px] text-slate-400">Cuentas</p>
                    <p className="text-sm font-bold text-slate-700">{t._count.bankAccounts}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Órdenes</p>
                    <p className="text-sm font-bold text-slate-700">{t._count.paymentOrders}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Usuarios</p>
                    <p className="text-sm font-bold text-slate-700">{t._count.users}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`/configuracion?merchantId=${t.id}`}
                    style={{ backgroundColor: t.primaryColor || '#4f46e5' }}
                    className="text-center py-2 px-3 text-white rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 shadow-sm"
                  >
                    Personalizar
                  </a>
                  <a
                    href={`/usuarios?merchantId=${t.id}`}
                    className="text-center py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
                  >
                    Usuarios ({t._count.users})
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VISTA 2: PANEL DE EMPRESA INDIVIDUAL (Producción)
  // ============================================================================
  const merchant = session
    ? await prisma.merchant.findUnique({ where: { id: session.merchantId } })
    : await prisma.merchant.findFirst({ where: { isActive: true } });

  let totalOrders = 0;
  let confirmedOrders = 0;
  let pendingOrders = 0;
  let recentOrders: any[] = [];
  let bankAccounts: any[] = [];
  let bcvRate = 0;

  if (merchant) {
    const [tOrders, cOrders, pOrders, accounts, orders, bcv] = await Promise.all([
      prisma.paymentOrder.count({ where: { merchantId: merchant.id } }),
      prisma.paymentOrder.count({ where: { merchantId: merchant.id, status: 'CONFIRMED' } }),
      prisma.paymentOrder.count({ where: { merchantId: merchant.id, status: 'PENDING' } }),
      prisma.bankAccount.findMany({ where: { merchantId: merchant.id } }),
      prisma.paymentOrder.findMany({
        where: { merchantId: merchant.id },
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: { matchedMovement: true },
      }),
      bcvService.getOfficialRate().catch(() => ({ rate: 0 })),
    ]);

    totalOrders = tOrders;
    confirmedOrders = cOrders;
    pendingOrders = pOrders;
    bankAccounts = accounts;
    recentOrders = orders;
    bcvRate = bcv.rate;
  }

  const companyColor = merchant?.primaryColor || '#2563eb';

  return (
    <div className="space-y-8">
      {/* Encabezado de la Empresa */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-4">
          {merchant?.logoUrl ? (
            <img
              src={merchant.logoUrl}
              alt={merchant.name}
              className="w-12 h-12 rounded-xl object-cover border border-slate-200"
            />
          ) : (
            <div
              style={{ backgroundColor: companyColor }}
              className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-extrabold text-base shadow-sm"
            >
              {merchant?.logoText || (merchant?.name ? merchant.name.slice(0, 2).toUpperCase() : 'VP')}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              {merchant ? merchant.name : 'Panel de Empresa'}
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              RIF: {merchant ? merchant.rif : 'N/A'} • ID Empresa:{' '}
              <span className="font-mono text-xs bg-slate-100 p-1 rounded">{merchant?.id}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2 rounded-lg text-sm flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>
              Tasa BCV Oficial:{' '}
              <strong>{bcvRate > 0 ? `${bcvRate.toFixed(2)} VES/USD` : 'Consultando...'}</strong>
            </span>
          </div>
          <a
            href="/configuracion"
            className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium px-4 py-2 rounded-lg text-sm transition-colors"
          >
            🎨 Personalizar
          </a>
          <a
            href="/verificar"
            style={{ backgroundColor: companyColor }}
            className="text-white font-medium px-4 py-2 rounded-lg text-sm transition-opacity hover:opacity-90 shadow-sm"
          >
            + Nueva Verificación
          </a>
        </div>
      </div>

      {/* Tarjetas de Estadísticas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Órdenes</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">{totalOrders}</p>
          <p className="text-xs text-slate-400 mt-1">Registradas en tu empresa</p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">Pagos Confirmados</p>
          <p className="text-3xl font-extrabold text-emerald-600 mt-2">{confirmedOrders}</p>
          <p className="text-xs text-slate-400 mt-1">Verificados con éxito 1 a 1</p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Pendientes de Conciliar</p>
          <p className="text-3xl font-extrabold text-amber-600 mt-2">{pendingOrders}</p>
          <p className="text-xs text-slate-400 mt-1">En espera de pago o en polling</p>
        </div>
      </div>

      {/* Cuentas Receptoras y Órdenes Recientes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm lg:col-span-1">
          <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center justify-between">
            <span>Cuentas Receptoras</span>
            <span className="text-xs font-normal text-slate-500">{bankAccounts.length} activas</span>
          </h2>
          <div className="space-y-3">
            {bankAccounts.map((acc) => {
              const bankInfo = VENEZUELAN_BANKS[acc.bankCode];
              return (
                <div key={acc.id} className="p-3 bg-slate-50 rounded-lg border border-slate-100 hover:border-slate-200 transition-colors">
                  <div className="flex justify-between items-start">
                    <span className="font-semibold text-sm text-slate-800">{bankInfo?.shortName || acc.alias}</span>
                    <span className="text-xs font-mono bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded">{acc.bankCode}</span>
                  </div>
                  <p className="font-mono text-xs text-slate-500 mt-1">
                    {acc.accountNumber.slice(0, 4)}••••••••{acc.accountNumber.slice(-4)}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Pago Móvil: {acc.phone} • {acc.documentType}-{acc.documentNumber}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm lg:col-span-2">
          <h2 className="text-lg font-bold text-slate-800 mb-4">Órdenes de Pago Recientes</h2>
          {recentOrders.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              No hay órdenes registradas aún. Crea una desde la API o realiza una verificación manual.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs uppercase text-slate-400 font-semibold">
                    <th className="pb-3">Ref. Orden</th>
                    <th className="pb-3">Monto</th>
                    <th className="pb-3">Pago Móvil / Ref</th>
                    <th className="pb-3">Estado</th>
                    <th className="pb-3">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-slate-50">
                      <td className="py-3 font-mono font-medium text-slate-700">{ord.externalId}</td>
                      <td className="py-3 font-semibold text-slate-900">{formatVes(ord.amount)}</td>
                      <td className="py-3 text-slate-600 font-mono text-xs">
                        {ord.matchedMovement ? (
                          <span className="text-emerald-700 font-medium">Ref: {ord.matchedMovement.bankReference}</span>
                        ) : ord.expectedReferenceLast4 ? (
                          <span>4 Díg: ...{ord.expectedReferenceLast4}</span>
                        ) : (
                          'Pendiente'
                        )}
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            ord.status === 'CONFIRMED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {ord.status}
                        </span>
                      </td>
                      <td className="py-3 text-xs text-slate-400">
                        {new Date(ord.createdAt).toLocaleDateString('es-VE', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
