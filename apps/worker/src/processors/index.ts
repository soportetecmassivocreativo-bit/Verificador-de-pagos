import { Worker } from 'bullmq';
import { getRedisConnection } from '../config/redis.js';
import { QUEUE_NAMES } from '../queues/definitions.js';
import { processPaymentVerificationJob } from '../processors/payment-verification.js';
import { processBankReconciliationJob } from '../processors/bank-reconciliation.js';
import { processWebhookDispatchJob } from '../processors/webhook-dispatch.js';

export interface WorkerInstances {
  paymentVerificationWorker: Worker;
  bankReconciliationWorker: Worker;
  webhookDispatchWorker: Worker;
}

export function startWorkers(): WorkerInstances {
  const connection = getRedisConnection();

  const paymentVerificationWorker = new Worker(
    QUEUE_NAMES.PAYMENT_VERIFICATION,
    async (job) => processPaymentVerificationJob(job),
    {
      connection,
      concurrency: 5, // Hasta 5 verificaciones concurrentes
    }
  );

  const bankReconciliationWorker = new Worker(
    QUEUE_NAMES.BANK_RECONCILIATION,
    async (job) => processBankReconciliationJob(job),
    {
      connection,
      concurrency: 2, // 2 conciliaciones bancarias en paralelo
    }
  );

  const webhookDispatchWorker = new Worker(
    QUEUE_NAMES.WEBHOOK_DISPATCH,
    async (job) => processWebhookDispatchJob(job),
    {
      connection,
      concurrency: 10, // Despacho concurrente de webhooks
    }
  );

  paymentVerificationWorker.on('completed', (job) => {
    console.log(`[Job Completado] ${job.queueName} - ID: ${job.id}`);
  });

  paymentVerificationWorker.on('failed', (job, err) => {
    console.warn(`[Job Fallido] ${job?.queueName} - ID: ${job?.id}: ${err.message}`);
  });

  return {
    paymentVerificationWorker,
    bankReconciliationWorker,
    webhookDispatchWorker,
  };
}
