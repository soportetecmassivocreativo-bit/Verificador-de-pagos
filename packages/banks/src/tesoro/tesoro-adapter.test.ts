import { describe, it, expect, beforeEach } from 'vitest';
import { TesoroAdapter } from './tesoro-adapter.js';

describe('TesoroAdapter (Banco del Tesoro - 0163)', () => {
  let adapter: TesoroAdapter;
  const creds = { isSandbox: 'true' };

  beforeEach(() => {
    adapter = new TesoroAdapter();
  });

  it('verifica Pago Móvil por últimos 4 dígitos y teléfono', async () => {
    const result = await adapter.verifyMobilePayment(creds, {
      referenceLast4: '7766',
      originBankCode: '0134',
      amount: '200.00',
      payerPhone: '04141112233',
      paymentDate: new Date(),
    });

    expect(result.status).toBe('CONFIRMED');
    expect(result.matchedMovement?.referenceLast4).toBe('7766');
  });

  it('procesa cobro C2P inmediato generando referencia', async () => {
    const charge = await adapter.requestC2PCharge(creds, {
      originBankCode: '0163',
      payerPhone: '04141112233',
      payerDocument: 'V-33445566',
      otp: '667788',
      amount: '200.00',
    });

    expect(charge.isSuccessful).toBe(true);
    expect(charge.reference).toMatch(/^TES/);
  });

  it('health check reporta Tesoro conectado', async () => {
    const health = await adapter.healthCheck();
    expect(health.isHealthy).toBe(true);
    expect(health.bankCode).toBe('0163');
  });
});
