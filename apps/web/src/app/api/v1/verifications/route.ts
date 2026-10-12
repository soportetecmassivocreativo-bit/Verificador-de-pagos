import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import {
  VerificationEngine,
  VerifyMobilePaymentSchema,
  VerifyTransferSchema,
  decryptPayload,
} from '@verificador/core';
import { createBankRegistry } from '@verificador/banks';
import { authenticateMerchant } from '@/lib/auth';

const registry = createBankRegistry(process.env.NODE_ENV !== 'production');
const verificationEngine = new VerificationEngine(registry);

export async function POST(req: NextRequest) {
  try {
    const merchant = await authenticateMerchant(req);
    if (!merchant) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const type = body.type || 'PAGO_MOVIL'; // PAGO_MOVIL o TRANSFERENCIA

    // 1. Obtener la cuenta receptora seleccionada
    const bankAccount = await prisma.bankAccount.findFirst({
      where: {
        merchantId: merchant.merchantId,
        id: body.bankAccountId,
        status: 'ACTIVE',
      },
      include: { credentials: true },
    });

    if (!bankAccount) {
      return NextResponse.json(
        { error: 'Cuenta bancaria receptora no encontrada o inactiva' },
        { status: 404 }
      );
    }

    // 2. Desencriptar credenciales bancarias
    const decryptedCreds: Record<string, string> = {
      isSandbox: process.env.NODE_ENV !== 'production' ? 'true' : 'false',
    };
    const masterKey = process.env.MASTER_ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    for (const cred of bankAccount.credentials) {
      try {
        const payload = decryptPayload<string | Record<string, unknown>>(
          {
            encryptedPayload: cred.encryptedPayload,
            iv: cred.iv,
            authTag: cred.authTag,
            keyVersion: cred.keyVersion,
          },
          masterKey
        );
        if (typeof payload === 'string') decryptedCreds[cred.credentialType] = payload;
        else if (typeof payload === 'object' && payload !== null) Object.assign(decryptedCreds, payload);
      } catch {
        // Fallback
      }
    }

    // 3. Ejecutar verificación según canal
    let result;
    if (type === 'TRANSFERENCIA') {
      const parsed = VerifyTransferSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Datos de transferencia inválidos', details: parsed.error.format() }, { status: 400 });
      }

      result = await verificationEngine.verifyTransfer(
        {
          merchantId: merchant.merchantId,
          bankAccountId: bankAccount.id,
          receiverBankCode: bankAccount.bankCode,
          referenceLast6: parsed.data.referenceLast6,
          originBankCode: parsed.data.originBankCode,
          amount: parsed.data.amount,
          payerDocument: parsed.data.payerDocument,
          paymentDate: parsed.data.paymentDate,
          toleranceAmount: parsed.data.toleranceAmount,
          timeWindowMinutes: parsed.data.timeWindowMinutes,
        },
        decryptedCreds
      );
    } else {
      const parsed = VerifyMobilePaymentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: 'Datos de pago móvil inválidos', details: parsed.error.format() }, { status: 400 });
      }

      result = await verificationEngine.verifyMobilePayment(
        {
          merchantId: merchant.merchantId,
          bankAccountId: bankAccount.id,
          receiverBankCode: bankAccount.bankCode,
          referenceLast4: parsed.data.referenceLast4,
          originBankCode: parsed.data.originBankCode,
          amount: parsed.data.amount,
          payerPhone: parsed.data.payerPhone,
          paymentDate: parsed.data.paymentDate,
          toleranceAmount: parsed.data.toleranceAmount,
          timeWindowMinutes: parsed.data.timeWindowMinutes,
        },
        decryptedCreds
      );
    }

    // 4. Guardar registro inmutable de verificación
    await prisma.verification.create({
      data: {
        merchantId: merchant.merchantId,
        bankAccountId: bankAccount.id,
        method: 'ON_DEMAND_QUERY',
        result: result.status,
        errorCode: result.errorCode,
        errorMessage: result.errorMessage,
        inputReference: body.reference || body.referenceLast4 || body.referenceLast6 || '',
        inputReferenceLast4: body.referenceLast4,
        inputReferenceLast6: body.referenceLast6,
        inputAmount: body.amount,
        inputOriginBank: body.originBankCode,
        inputPayerPhone: body.payerPhone,
        inputPayerDocument: body.payerDocument,
        inputDate: new Date(body.paymentDate),
        adapterCode: bankAccount.bankCode,
        executionTimeMs: result.executionTimeMs,
        rawSanitizedResponse: result.rawResponse ? JSON.stringify(result.rawResponse) : null,
      },
    });

    return NextResponse.json({ verification: result });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
