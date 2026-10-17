import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { authenticateMerchant } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const requestedMerchantId = req.nextUrl.searchParams.get('merchantId') || auth.merchantId;

    const merchant = await prisma.merchant.findUnique({
      where: { id: requestedMerchantId },
      include: {
        users: {
          select: { id: true, name: true, email: true, role: true },
        },
        bankAccounts: true,
      },
    });

    if (!merchant) {
      return NextResponse.json({ error: 'Comercio no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ merchant });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const { merchantId, name, webhookUrl, webhookSecret } = body;
    const targetId = merchantId || auth.merchantId;

    const updated = await prisma.merchant.update({
      where: { id: targetId },
      data: {
        ...(name ? { name: name.trim() } : {}),
        ...(webhookUrl !== undefined ? { webhookUrl: webhookUrl.trim() } : {}),
        ...(webhookSecret !== undefined ? { webhookSecret: webhookSecret.trim() } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Configuración actualizada exitosamente',
      merchant: updated,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
