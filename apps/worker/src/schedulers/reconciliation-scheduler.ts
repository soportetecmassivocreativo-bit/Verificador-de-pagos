import { prisma } from '@verificador/db';
import { bankReconciliationQueue } from '../queues/definitions.js';

let schedulerInterval: NodeJS.Timeout | null = null;

/**
 * Inicia el programador periódico de conciliación automática.
 * Cada 5 minutos (configurable), encola la reconciliación de todas las cuentas bancarias activas.
 */
export function startReconciliationScheduler(intervalMs = 300000): void {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
  }

  schedulerInterval = setInterval(async () => {
    try {
      const activeAccounts = await prisma.bankAccount.findMany({
        where: { status: 'ACTIVE' },
      });

      const now = new Date();
      const past24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      for (const account of activeAccounts) {
        await bankReconciliationQueue.add(
          `periodic-reconcile-${account.id}`,
          {
            bankAccountId: account.id,
            merchantId: account.merchantId,
            startDateIso: past24h.toISOString(),
            endDateIso: now.toISOString(),
          },
          {
            jobId: `reconcile-${account.id}-${now.toISOString().slice(0, 13)}`, // Evita duplicar si ya está en cola la misma hora
          }
        );
      }
    } catch (err) {
      console.error('[Error en programador de conciliación]:', err);
    }
  }, intervalMs);
}

export function stopReconciliationScheduler(): void {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
}
