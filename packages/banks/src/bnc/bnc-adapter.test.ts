import { describe, it, expect, beforeEach } from 'vitest';
import { BncAdapter } from './bnc-adapter.js';

describe('BncAdapter (Banco Nacional de Crédito - 0191)', () => {
  let adapter: BncAdapter;
  const creds = { isSandbox: 'true' };

  beforeEach(() => {
    adapter = new BncAdapter();
  });

  it('verifica Pago Móvil por últimos 4 dígitos y teléfono', async () => {
    const result = await adapter.verifyMobilePayment(creds, {
      referenceLast4: '3344',
      originBankCode: '0134',
      amount: '175.00',
      payerPhone: '04261234567',
      paymentDate: new Date(),
    });

    expect(result.status).toBe('CONFIRMED');
    expect(result.matchedMovement?.referenceLast4).toBe('3344');
  });

  it('procesa cobro C2P inmediato generando referencia', async () => {
    const charge = await adapter.requestC2PCharge(creds, {
      originBankCode: '0191',
      payerPhone: '04261234567',
      payerDocument: 'V-11223344',
      otp: '445566',
      amount: '175.00',
    });

    expect(charge.isSuccessful).toBe(true);
    expect(charge.reference).toMatch(/^BNC/);
  });

  it('health check reporta BNC conectado', async () => {
    const health = await adapter.healthCheck();
    expect(health.isHealthy).toBe(true);
    expect(health.bankCode).toBe('0191');
  });
});
