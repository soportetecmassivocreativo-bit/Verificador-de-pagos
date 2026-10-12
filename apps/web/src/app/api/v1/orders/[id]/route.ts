import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { authenticateMerchant } from '@/lib/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const merchant = await authenticateMerchant(req);
    if (!merchant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const order = await prisma.paymentOrder.findFirst({
      where: {
        id: params.id,
        merchantId: merchant.merchantId, // Aislamiento multi-tenant
      },
      include: {
        matchedMovement: true,
        bankAccount: {
          select: {
            bankCode: true,
            accountNumber: true,
            alias: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Orden no encontrada' }, { status: 404 });
    }

    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
