import { Job } from 'bullmq';
import { prisma } from '@verificador/db';
import { generateHmacSignature } from '@verificador/core';
import type { WebhookDispatchJobData } from '../queues/definitions.js';

export async function processWebhookDispatchJob(job: Job<WebhookDispatchJobData>): Promise<{
  success: boolean;
  statusCode?: number;
}> {
  const { webhookEventId, targetUrl, payload, secret } = job.data;
  const payloadString = JSON.stringify(payload);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'VerificadorPagos-Webhook/1.0',
  };

  if (secret) {
    const signature = generateHmacSignature(payloadString, secret);
    headers['X-Webhook-Signature'] = signature;
  }

  try {
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: payloadString,
      signal: AbortSignal.timeout(10000), // 10 segundos timeout
    });

    if (!response.ok) {
      throw new Error(`Servidor de destino respondió con código HTTP ${response.status}`);
    }

    if (webhookEventId && !webhookEventId.startsWith('reconciled-')) {
      try {
        await prisma.webhookEvent.update({
          where: { id: webhookEventId },
          data: {
            status: 'PROCESSED',
            attempts: job.attemptsMade + 1,
          },
        });
      } catch {
        // En tests o si el registro fue purgado, ignorar fallo de actualización
      }
    }

    return { success: true, statusCode: response.status };
  } catch (err) {
    if (webhookEventId && !webhookEventId.startsWith('reconciled-')) {
      try {
        await prisma.webhookEvent.update({
          where: { id: webhookEventId },
          data: {
            status: job.attemptsMade + 1 >= (job.opts.attempts || 5) ? 'FAILED' : 'RETRYING',
            attempts: job.attemptsMade + 1,
            lastError: (err as Error).message,
          },
        });
      } catch {
        // Ignorar
      }
    }

    throw err; // Relanzar para activar reintento con backoff exponencial
  }
}
