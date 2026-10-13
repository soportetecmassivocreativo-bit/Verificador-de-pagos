import { describe, it, expect, beforeEach } from 'vitest';
import { BanescoAdapter } from './banesco-adapter.js';

describe('BanescoAdapter (Banesco Banco Universal - 0134)', () => {
  let adapter: BanescoAdapter;
  const creds = { isSandbox: 'true' };

  beforeEach(() => {
    adapter = new BanescoAdapter();
  });

  it('verifica Pago Móvil por últimos 4 dígitos y teléfono', async () => {
    const result = await adapter.verifyMobilePayment(creds, {
      referenceLast4: '5566',
      originBankCode: '0102',
      amount: '300.00',
      payerPhone: '04161234567',
      paymentDate: new Date(),
    });

    expect(result.status).toBe('CONFIRMED');
    expect(result.matchedMovement?.referenceLast4).toBe('5566');
  });

  it('procesa cobro C2P inmediato generando referencia', async () => {
    const charge = await adapter.requestC2PCharge(creds, {
      originBankCode: '0134',
      payerPhone: '04161234567',
      payerDocument: 'V-98765432',
      otp: '112233',
      amount: '300.00',
    });

    expect(charge.isSuccessful).toBe(true);
    expect(charge.reference).toMatch(/^BAN/);
  });

  it('health check reporta Banesco conectado', async () => {
    const health = await adapter.healthCheck();
    expect(health.isHealthy).toBe(true);
    expect(health.bankCode).toBe('0134');
  });
});
