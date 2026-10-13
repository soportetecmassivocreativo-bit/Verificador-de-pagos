import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { authenticateMerchant } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const merchants = await prisma.merchant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            bankAccounts: true,
            paymentOrders: true,
            users: true,
          },
        },
      },
    });

    return NextResponse.json({
      tenants: merchants.map((m) => ({
        id: m.id,
        name: m.name,
        rif: m.rif,
        isActive: m.isActive,
        webhookUrl: m.webhookUrl,
        createdAt: m.createdAt,
        stats: {
          accounts: m._count.bankAccounts,
          orders: m._count.paymentOrders,
          users: m._count.users,
        },
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
