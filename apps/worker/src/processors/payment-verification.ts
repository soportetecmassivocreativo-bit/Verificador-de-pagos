import { Job } from 'bullmq';
import { prisma } from '@verificador/db';
import { VerificationEngine, decryptPayload, BankErrorCode } from '@verificador/core';
import { createBankRegistry } from '@verificador/banks';
import type { PaymentVerificationJobData } from '../queues/definitions.js';
import { webhookDispatchQueue } from '../queues/definitions.js';

// Instanciar registro bancario y motor de verificación para el worker
const registry = createBankRegistry(process.env.NODE_ENV !== 'production');
const verificationEngine = new VerificationEngine(registry);

export async function processPaymentVerificationJob(job: Job<PaymentVerificationJobData>): Promise<{
  status: string;
  orderId: string;
  reason?: string;
}> {
  const { orderId, merchantId } = job.data;

  // 1. Obtener la orden de pago con su cuenta receptora y credenciales
  const order = await prisma.paymentOrder.findFirst({
    where: { id: orderId, merchantId },
    include: {
      bankAccount: {
        include: {
          credentials: true,
        },
      },
      merchant: true,
    },
  });

  if (!order) {
    return { status: 'SKIPPED', orderId, reason: 'Orden no encontrada' };
  }

  // Idempotencia: Si ya está confirmada o cancelada, no volver a verificar
  if (order.status === 'CONFIRMED' || order.status === 'CANCELLED' || order.status === 'EXPIRED') {
    return { status: 'SKIPPED', orderId, reason: `Orden ya en estado terminal: ${order.status}` };
  }

  // Comprobar si ha expirado
  if (new Date() > order.expiresAt) {
    await prisma.paymentOrder.update({
      where: { id: order.id },
      data: { status: 'EXPIRED' },
    });
    return { status: 'EXPIRED', orderId, reason: 'Orden expirada' };
  }

  const bankAccount = order.bankAccount;
  if (!bankAccount) {
    return { status: 'PENDING', orderId, reason: 'Cuenta bancaria aún no asignada a la orden' };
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

      if (typeof payload === 'string') {
        decryptedCreds[cred.credentialType] = payload;
      } else if (typeof payload === 'object' && payload !== null) {
        Object.assign(decryptedCreds, payload);
      }
    } catch {
      // Si falla la desencripción se usará modo sandbox / defaults
    }
  }

  // 3. Determinar canal de pago esperado y ejecutar verificación
  const isTransfer = !!order.expectedReferenceLast6 && !!order.expectedPayerDocument;
  let verificationResult;

  if (isTransfer) {
    verificationResult = await verificationEngine.verifyTransfer(
      {
        merchantId,
        bankAccountId: bankAccount.id,
        receiverBankCode: bankAccount.bankCode,
        referenceLast6: order.expectedReferenceLast6 || '000000',
        originBankCode: order.expectedOriginBank || '0102',
        amount: order.amount,
        payerDocument: order.expectedPayerDocument || '',
        paymentDate: order.createdAt,
        toleranceAmount: order.amountTolerance,
        timeWindowMinutes: order.timeWindowMinutes,
        paymentOrderId: order.id,
      },
      decryptedCreds
    );
  } else {
    // Por defecto verificar vía Pago Móvil (4 dígitos + teléfono)
    verificationResult = await verificationEngine.verifyMobilePayment(
      {
        merchantId,
        bankAccountId: bankAccount.id,
        receiverBankCode: bankAccount.bankCode,
        referenceLast4: order.expectedReferenceLast4 || '0000',
        originBankCode: order.expectedOriginBank || '0102',
        amount: order.amount,
        payerPhone: order.expectedPayerPhone || '04140000000',
        paymentDate: order.createdAt,
        toleranceAmount: order.amountTolerance,
        timeWindowMinutes: order.timeWindowMinutes,
        paymentOrderId: order.id,
      },
      decryptedCreds
    );
  }

  // 4. Registrar la verificación en la bitácora de auditoría inmutable
  await prisma.verification.create({
    data: {
      merchantId,
      paymentOrderId: order.id,
      bankAccountId: bankAccount.id,
      method: 'ON_DEMAND_QUERY',
      result: verificationResult.status,
      errorCode: verificationResult.errorCode,
      errorMessage: verificationResult.errorMessage,
      inputReference: isTransfer ? (order.expectedReferenceLast6 || '') : (order.expectedReferenceLast4 || ''),
      inputReferenceLast4: order.expectedReferenceLast4,
      inputReferenceLast6: order.expectedReferenceLast6,
      inputAmount: order.amount,
      inputOriginBank: order.expectedOriginBank || '0102',
      inputPayerPhone: order.expectedPayerPhone,
      inputPayerDocument: order.expectedPayerDocument,
      inputDate: order.createdAt,
      adapterCode: verificationResult.adapterCode,
      executionTimeMs: verificationResult.executionTimeMs,
      rawSanitizedResponse: verificationResult.rawResponse ? JSON.stringify(verificationResult.rawResponse) : null,
    },
  });

  // 5. Manejar resultado del banco
  if (verificationResult.status === 'CONFIRMED' && verificationResult.matchedMovement) {
    const mov = verificationResult.matchedMovement;

    // Regla de IDEMPOTENCIA: Guardar o asociar movimiento bancario garantizando unicidad
    let bankMovement = await prisma.bankMovement.findFirst({
      where: {
        bankAccountId: bankAccount.id,
        bankReference: mov.reference,
        movementDate: mov.movementDate,
      },
    });

    if (!bankMovement) {
      bankMovement = await prisma.bankMovement.create({
        data: {
          bankAccountId: bankAccount.id,
          bankReference: mov.reference,
          bankReferenceLast4: mov.referenceLast4,
          bankReferenceLast6: mov.referenceLast6,
          rawReference: mov.reference,
          originBankCode: mov.originBankCode,
          payerPhone: mov.payerPhone,
          payerDocument: mov.payerDocument,
          amount: mov.amount,
          currency: mov.currency,
          channel: mov.channel,
          movementDate: mov.movementDate,
          status: 'MATCHED',
          rawPayload: JSON.stringify(mov.rawPayload),
        },
      });
    }

    // Actualizar orden de pago a CONFIRMED vinculada al movimiento
    await prisma.paymentOrder.update({
      where: { id: order.id },
      data: {
        status: 'CONFIRMED',
        confirmedAt: new Date(),
        matchedMovementId: bankMovement.id,
      },
    });

    // Encolar despacho de webhook al comercio si tiene configurada la URL
    if (order.merchant.webhookUrl && webhookDispatchQueue) {
      const webhookEvent = await prisma.webhookEvent.create({
        data: {
          merchantId: order.merchantId,
          direction: 'OUTGOING_MERCHANT',
          eventType: 'PAYMENT_CONFIRMED',
          payload: JSON.stringify({
            event: 'PAYMENT_CONFIRMED',
            orderId: order.id,
            externalId: order.externalId,
            amount: order.amount,
            currency: order.currency,
            reference: mov.reference,
            confirmedAt: new Date().toISOString(),
          }),
          status: 'RECEIVED',
        },
      });

      await webhookDispatchQueue.add('dispatch-order-webhook', {
        webhookEventId: webhookEvent.id,
        merchantId: order.merchantId,
        targetUrl: order.merchant.webhookUrl,
        payload: {
          event: 'PAYMENT_CONFIRMED',
          orderId: order.id,
          externalId: order.externalId,
          amount: order.amount,
          reference: mov.reference,
        },
        secret: order.merchant.webhookSecret || undefined,
      });
    }

    return { status: 'CONFIRMED', orderId };
  }

  // Si no se encontró y el error es reintentable (ej: banco demorado o timeout), relanzar error para que BullMQ aplique backoff
  if (verificationResult.status === 'NOT_FOUND' || verificationResult.errorCode === BankErrorCode.BANK_TIMEOUT) {
    const currentAttempt = job.attemptsMade;
    if (currentAttempt < (job.opts.attempts || 4)) {
      throw new Error(`Pago no encontrado aún o timeout bancario (intento ${currentAttempt + 1}). Reintentando con backoff...`);
    }
  }

  return { status: verificationResult.status, orderId, reason: verificationResult.errorMessage };
}
