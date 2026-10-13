import { cookies } from 'next/headers';
import { prisma } from '@verificador/db';
import { BcvService, VENEZUELAN_BANKS } from '@verificador/core';
import { formatVes } from '@/lib/utils';
import { verifySessionToken, COOKIE_NAME } from '@/lib/auth';

const bcvService = new BcvService();

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const cookieStore = cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  const session = token ? verifySessionToken(token) : null;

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

  return (
    <div className="space-y-8">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {merchant ? merchant.name : 'Bienvenido al Verificador'}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            RIF: {merchant ? merchant.rif : 'N/A'} • Multi-Tenant ID: <span className="font-mono text-xs bg-slate-100 p-1 rounded">{merchant?.id}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2 rounded-lg text-sm flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Tasa BCV Oficial: <strong>{bcvRate > 0 ? `${bcvRate.toFixed(2)} VES/USD` : 'Consultando...'}</strong></span>
          </div>
          <a
            href="/verificar"
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg text-sm transition-colors shadow-sm"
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
          <p className="text-xs text-slate-400 mt-1">Registradas en el sistema</p>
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
        {/* Cuentas Receptoras */}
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

        {/* Órdenes Recientes */}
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
