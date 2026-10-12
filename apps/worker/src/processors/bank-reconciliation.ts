import { Job } from 'bullmq';
import { prisma } from '@verificador/db';
import { decryptPayload, isAmountMatching } from '@verificador/core';
import { createBankRegistry } from '@verificador/banks';
import type { BankReconciliationJobData } from '../queues/definitions.js';
import { webhookDispatchQueue } from '../queues/definitions.js';

const registry = createBankRegistry(process.env.NODE_ENV !== 'production');

export async function processBankReconciliationJob(job: Job<BankReconciliationJobData>): Promise<{
  matchedCount: number;
  newMovementsCount: number;
}> {
  const { bankAccountId, merchantId, startDateIso, endDateIso } = job.data;

  // 1. Obtener la cuenta bancaria y sus credenciales
  const bankAccount = await prisma.bankAccount.findFirst({
    where: { id: bankAccountId, merchantId },
    include: { credentials: true },
  });

  if (!bankAccount) {
    return { matchedCount: 0, newMovementsCount: 0 };
  }

  const adapter = registry.resolve(bankAccount.bankCode);

  // 2. Desencriptar credenciales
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
      // Usar defaults
    }
  }

  // 3. Consultar extracto de movimientos en el banco
  const movements = await adapter.fetchMovements(decryptedCreds, {
    startDate: new Date(startDateIso),
    endDate: new Date(endDateIso),
    accountNumber: bankAccount.accountNumber,
  });

  let newMovementsCount = 0;
  let matchedCount = 0;

  // 4. Procesar e importar movimientos con idempotencia estricta
  for (const mov of movements) {
    let savedMovement = await prisma.bankMovement.findFirst({
      where: {
        bankAccountId: bankAccount.id,
        bankReference: mov.reference,
        movementDate: mov.movementDate,
      },
    });

    if (!savedMovement) {
      savedMovement = await prisma.bankMovement.create({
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
          status: 'UNMATCHED',
          rawPayload: JSON.stringify(mov.rawPayload),
        },
      });
      newMovementsCount++;
    }

    // 5. Cruzar con órdenes pendientes (Conciliación automática 1 a 1)
    if (savedMovement.status === 'UNMATCHED') {
      // Buscar orden pendiente que coincida por últimos 4 dígitos (Pago Móvil) o últimos 6 dígitos (Transferencia)
      const isMobile = mov.channel === 'PAGO_MOVIL_P2P' || mov.channel === 'PAGO_MOVIL_C2P';

      const pendingOrder = await prisma.paymentOrder.findFirst({
        where: {
          merchantId,
          bankAccountId: bankAccount.id,
          status: 'PENDING',
          matchedMovementId: null,
          ...(isMobile
            ? { expectedReferenceLast4: mov.referenceLast4 }
            : { expectedReferenceLast6: mov.referenceLast6 }),
        },
        include: { merchant: true },
      });

      if (pendingOrder) {
        // Verificar monto con tolerancia de la orden
        const matchesAmount = isAmountMatching(
          mov.amount,
          pendingOrder.amount,
          pendingOrder.amountTolerance || '0.00'
        );

        if (matchesAmount) {
          // Idempotencia: Asociar 1 a 1
          await prisma.paymentOrder.update({
            where: { id: pendingOrder.id },
            data: {
              status: 'CONFIRMED',
              confirmedAt: new Date(),
              matchedMovementId: savedMovement.id,
            },
          });

          await prisma.bankMovement.update({
            where: { id: savedMovement.id },
            data: { status: 'MATCHED' },
          });

          matchedCount++;

          // Notificar vía Webhook si el comercio tiene URL
          if (pendingOrder.merchant.webhookUrl && webhookDispatchQueue) {
            await webhookDispatchQueue.add('dispatch-order-webhook', {
              webhookEventId: `reconciled-${pendingOrder.id}`,
              merchantId: pendingOrder.merchantId,
              targetUrl: pendingOrder.merchant.webhookUrl,
              payload: {
                event: 'PAYMENT_CONFIRMED',
                orderId: pendingOrder.id,
                externalId: pendingOrder.externalId,
                amount: pendingOrder.amount,
                reference: mov.reference,
                matchedMethod: 'AUTOMATIC_RECONCILIATION',
              },
              secret: pendingOrder.merchant.webhookSecret || undefined,
            });
          }
        }
      }
    }
  }

  return { matchedCount, newMovementsCount };
}
