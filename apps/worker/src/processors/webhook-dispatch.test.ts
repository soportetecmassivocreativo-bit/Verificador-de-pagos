import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processWebhookDispatchJob } from './webhook-dispatch.js';
import type { Job } from 'bullmq';
import type { WebhookDispatchJobData } from '../queues/definitions.js';

describe('Webhook Dispatch Processor', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('despacha webhook con firma HMAC en cabecera exitosamente', async () => {
    let capturedHeaders: Record<string, string> = {};
    let capturedBody = '';

    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async (url, init) => {
      capturedHeaders = init?.headers as Record<string, string>;
      capturedBody = init?.body as string;
      return { ok: true, status: 200 } as Response;
    });

    const mockJob = {
      data: {
        webhookEventId: 'evt-test-1',
        merchantId: 'merchant-1',
        targetUrl: 'https://comercio.test/webhooks/pagos',
        payload: { event: 'PAYMENT_CONFIRMED', amount: '100.00' },
        secret: 'super-secreto-comercio',
      },
      attemptsMade: 0,
      opts: { attempts: 5 },
    } as unknown as Job<WebhookDispatchJobData>;

    const result = await processWebhookDispatchJob(mockJob);

    expect(result.success).toBe(true);
    expect(result.statusCode).toBe(200);
    expect(capturedHeaders['X-Webhook-Signature']).toBeDefined();
    expect(capturedHeaders['Content-Type']).toBe('application/json');
    expect(capturedBody).toContain('"PAYMENT_CONFIRMED"');
  });

  it('relanza error si el servidor de destino responde con código de error HTTP', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 500,
    } as Response);

    const mockJob = {
      data: {
        webhookEventId: 'reconciled-test',
        merchantId: 'merchant-1',
        targetUrl: 'https://comercio.test/webhooks/pagos',
        payload: { event: 'PAYMENT_CONFIRMED' },
      },
      attemptsMade: 1,
      opts: { attempts: 5 },
    } as unknown as Job<WebhookDispatchJobData>;

    await expect(processWebhookDispatchJob(mockJob)).rejects.toThrow(/HTTP 500/);
  });
});
