import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { BcvService } from '@verificador/core';
import { authenticateMerchant } from '@/lib/auth';

const bcvService = new BcvService();

export async function GET(req: NextRequest) {
  try {
    const merchant = await authenticateMerchant(req);
    if (!merchant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const [totalOrders, confirmedOrders, pendingOrders, bankAccounts, recentOrders, bcvInfo] = await Promise.all([
      prisma.paymentOrder.count({ where: { merchantId: merchant.merchantId } }),
      prisma.paymentOrder.count({ where: { merchantId: merchant.merchantId, status: 'CONFIRMED' } }),
      prisma.paymentOrder.count({ where: { merchantId: merchant.merchantId, status: 'PENDING' } }),
      prisma.bankAccount.findMany({
        where: { merchantId: merchant.merchantId },
        select: { id: true, bankCode: true, accountNumber: true, alias: true, status: true, phone: true },
      }),
      prisma.paymentOrder.findMany({
        where: { merchantId: merchant.merchantId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { matchedMovement: true },
      }),
      bcvService.getOfficialRate().catch(() => ({ rate: 0, currency: 'USD' })),
    ]);

    return NextResponse.json({
      merchant,
      stats: {
        totalOrders,
        confirmedOrders,
        pendingOrders,
        bcvRate: bcvInfo.rate,
      },
      bankAccounts,
      recentOrders,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
