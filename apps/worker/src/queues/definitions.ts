import { Queue, QueueOptions } from 'bullmq';
import { getRedisConnection } from '../config/redis.js';

export const QUEUE_NAMES = {
  PAYMENT_VERIFICATION: 'payment-verification',
  BANK_RECONCILIATION: 'bank-reconciliation',
  WEBHOOK_DISPATCH: 'webhook-dispatch',
} as const;

export interface PaymentVerificationJobData {
  orderId: string;
  merchantId: string;
  attemptNumber?: number;
}

export interface BankReconciliationJobData {
  bankAccountId: string;
  merchantId: string;
  startDateIso: string;
  endDateIso: string;
}

export interface WebhookDispatchJobData {
  webhookEventId: string;
  merchantId: string;
  targetUrl: string;
  payload: Record<string, unknown>;
  secret?: string;
}

function createQueue<T>(name: string, defaultBackoffOptions?: QueueOptions['defaultJobOptions']): Queue<T> {
  const connection = getRedisConnection();
  return new Queue<T>(name, {
    connection,
    defaultJobOptions: {
      removeOnComplete: 100, // Mantener últimos 100 completados
      removeOnFail: 500,     // Mantener últimos 500 fallidos para auditoría
      attempts: 5,
      backoff: {
        type: 'exponential',
        delay: 5000,         // 5s, 10s, 20s, 40s, 80s
      },
      ...defaultBackoffOptions,
    },
  });
}

export let paymentVerificationQueue: Queue<PaymentVerificationJobData>;
export let bankReconciliationQueue: Queue<BankReconciliationJobData>;
export let webhookDispatchQueue: Queue<WebhookDispatchJobData>;

export function initQueues(): void {
  paymentVerificationQueue = createQueue<PaymentVerificationJobData>(QUEUE_NAMES.PAYMENT_VERIFICATION, {
    attempts: 4,
    backoff: {
      type: 'exponential',
      delay: 10000, // 10s, 20s, 40s, 80s para consultas bancarias
    },
  });

  bankReconciliationQueue = createQueue<BankReconciliationJobData>(QUEUE_NAMES.BANK_RECONCILIATION, {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 15000,
    },
  });

  webhookDispatchQueue = createQueue<WebhookDispatchJobData>(QUEUE_NAMES.WEBHOOK_DISPATCH, {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
  });
}
