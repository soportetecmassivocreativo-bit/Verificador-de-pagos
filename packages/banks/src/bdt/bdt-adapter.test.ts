import { describe, it, expect, beforeEach } from 'vitest';
import { BdtAdapter } from './bdt-adapter.js';

describe('BdtAdapter (Banco de Desarrollo del Pueblo Soberano - 0166)', () => {
  let adapter: BdtAdapter;
  const creds = { isSandbox: 'true' };

  beforeEach(() => {
    adapter = new BdtAdapter();
  });

  it('verifica Pago Móvil por últimos 4 dígitos y teléfono', async () => {
    const result = await adapter.verifyMobilePayment(creds, {
      referenceLast4: '6677',
      originBankCode: '0102',
      amount: '150.00',
      payerPhone: '04161112233',
      paymentDate: new Date(),
    });

    expect(result.status).toBe('CONFIRMED');
    expect(result.matchedMovement?.referenceLast4).toBe('6677');
  });

  it('procesa cobro C2P inmediato generando referencia', async () => {
    const charge = await adapter.requestC2PCharge(creds, {
      originBankCode: '0166',
      payerPhone: '04161112233',
      payerDocument: 'V-55667788',
      otp: '998877',
      amount: '150.00',
    });

    expect(charge.isSuccessful).toBe(true);
    expect(charge.reference).toMatch(/^BDT/);
  });

  it('health check reporta BDT conectado', async () => {
    const health = await adapter.healthCheck();
    expect(health.isHealthy).toBe(true);
    expect(health.bankCode).toBe('0166');
  });
});
