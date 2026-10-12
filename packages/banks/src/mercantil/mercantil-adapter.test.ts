import { describe, it, expect, beforeEach } from 'vitest';
import { MercantilAdapter } from './mercantil-adapter.js';

describe('MercantilAdapter (Banco Mercantil - 0105)', () => {
  let adapter: MercantilAdapter;
  const creds = { isSandbox: 'true' };

  beforeEach(() => {
    adapter = new MercantilAdapter();
  });

  it('verifica Pago Móvil por últimos 4 dígitos y teléfono', async () => {
    const result = await adapter.verifyMobilePayment(creds, {
      referenceLast4: '9900',
      originBankCode: '0102',
      amount: '250.00',
      payerPhone: '04121234567',
      paymentDate: new Date(),
    });

    expect(result.status).toBe('CONFIRMED');
    expect(result.matchedMovement?.referenceLast4).toBe('9900');
  });

  it('procesa cobro C2P inmediato generando referencia', async () => {
    const charge = await adapter.requestC2PCharge(creds, {
      originBankCode: '0105',
      payerPhone: '04121234567',
      payerDocument: 'V-12345678',
      otp: '777888',
      amount: '400.00',
    });

    expect(charge.isSuccessful).toBe(true);
    expect(charge.reference).toMatch(/^MERC/);
  });

  it('health check reporta Mercantil conectado', async () => {
    const health = await adapter.healthCheck();
    expect(health.isHealthy).toBe(true);
    expect(health.bankCode).toBe('0105');
  });
});
