import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { CreatePaymentOrderSchema, BcvService, extractMobilePaymentReference, extractTransferReference } from '@verificador/core';
import { authenticateMerchant } from '@/lib/auth';

const bcvService = new BcvService();

export async function POST(req: NextRequest) {
  try {
    const merchant = await authenticateMerchant(req);
    if (!merchant) {
      return NextResponse.json({ error: 'No autorizado o comercio no encontrado' }, { status: 401 });
    }

    const body = await req.json();
    const parsed = CreatePaymentOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Datos de entrada inválidos', details: parsed.error.format() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Idempotencia: Verificar si ya existe una orden con ese externalId para este comercio
    const existing = await prisma.paymentOrder.findUnique({
      where: {
        merchantId_externalId: {
          merchantId: merchant.merchantId,
          externalId: data.externalId,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { message: 'Orden existente recuperada (idempotencia)', order: existing },
        { status: 200 }
      );
    }

    // Obtener tasa BCV oficial
    let bcvRate: string | null = null;
    try {
      const bcv = await bcvService.getOfficialRate();
      bcvRate = bcv.rate.toFixed(4);
    } catch {
      // Si la consulta externa falla se deja nulo
    }

    // Asignar cuenta bancaria receptora
    let bankAccountId = data.bankAccountId;
    if (!bankAccountId) {
      const defaultAccount = await prisma.bankAccount.findFirst({
        where: { merchantId: merchant.merchantId, status: 'ACTIVE' },
      });
      bankAccountId = defaultAccount?.id;
    }

    const expiresAt = new Date(Date.now() + (data.expiresInMinutes || 60) * 60 * 1000);

    const order = await prisma.paymentOrder.create({
      data: {
        merchantId: merchant.merchantId,
        bankAccountId,
        externalId: data.externalId,
        amount: data.amount,
        currency: data.currency || 'VES',
        bcvRate,
        status: 'PENDING',
        expectedOriginBank: data.expectedOriginBank,
        expectedPayerPhone: data.expectedPayerPhone,
        expectedPayerDocument: data.expectedPayerDocument,
        expectedReference: data.expectedReference,
        expectedReferenceLast4: data.expectedReference ? extractMobilePaymentReference(data.expectedReference) : undefined,
        expectedReferenceLast6: data.expectedReference ? extractTransferReference(data.expectedReference) : undefined,
        amountTolerance: data.amountTolerance || '0.00',
        timeWindowMinutes: data.timeWindowMinutes || 1440,
        expiresAt,
        metadata: data.metadata ? JSON.stringify(data.metadata) : null,
      },
    });

    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
