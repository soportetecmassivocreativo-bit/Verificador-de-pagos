import { describe, it, expect, beforeEach } from 'vitest';
import { ProvincialAdapter } from './provincial-adapter.js';

describe('ProvincialAdapter (BBVA Provincial - 0108)', () => {
  let adapter: ProvincialAdapter;
  const creds = { isSandbox: 'true' };

  beforeEach(() => {
    adapter = new ProvincialAdapter();
  });

  it('verifica Pago Móvil por últimos 4 dígitos y teléfono', async () => {
    const result = await adapter.verifyMobilePayment(creds, {
      referenceLast4: '7788',
      originBankCode: '0105',
      amount: '425.00',
      payerPhone: '04241234567',
      paymentDate: new Date(),
    });

    expect(result.status).toBe('CONFIRMED');
    expect(result.matchedMovement?.referenceLast4).toBe('7788');
  });

  it('procesa cobro C2P inmediato generando referencia', async () => {
    const charge = await adapter.requestC2PCharge(creds, {
      originBankCode: '0108',
      payerPhone: '04241234567',
      payerDocument: 'V-12345678',
      otp: '777888',
      amount: '425.00',
    });

    expect(charge.isSuccessful).toBe(true);
    expect(charge.reference).toMatch(/^PROV/);
  });

  it('health check reporta Provincial conectado', async () => {
    const health = await adapter.healthCheck();
    expect(health.isHealthy).toBe(true);
    expect(health.bankCode).toBe('0108');
  });
});
