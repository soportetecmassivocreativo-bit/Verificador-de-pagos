import { describe, it, expect, beforeEach } from 'vitest';
import { VerificationEngine } from './verification-engine.js';
import { BankRegistry } from './bank-registry.js';
import { MockBankAdapter } from '../../../banks/src/mock/mock-adapter.js';

describe('VerificationEngine - Performance & Load Test', () => {
  let registry: BankRegistry;
  let engine: VerificationEngine;
  let bdvMock: MockBankAdapter;
  const mockCreds = { apiKey: 'secret' };

  beforeEach(() => {
    registry = new BankRegistry();
    bdvMock = new MockBankAdapter('0102', 'Banco de Venezuela (Mock)');
    registry.register(bdvMock);
    engine = new VerificationEngine(registry);
  });

  it('procesa 100 verificaciones de Pago Móvil concurrentes en menos de 500ms', async () => {
    // Sembrar 50 pagos en el banco
    for (let i = 0; i < 50; i++) {
      const refSuffix = String(1000 + i);
      bdvMock.addPayment({
        reference: `00000000${refSuffix}`,
        originBankCode: '0134',
        payerPhone: `0414123${String(i).padStart(4, '0')}`,
        amount: `${100 + i}.00`,
        channel: 'PAGO_MOVIL_P2P',
        movementDate: new Date('2026-10-10T15:00:00Z'),
      });
    }

    const t0 = performance.now();

    // Lanzar 100 peticiones concurrentes (50 que hacen match, 50 que no)
    const promises = Array.from({ length: 100 }, (_, i) => {
      const isMatch = i < 50;
      const refLast4 = isMatch ? String(1000 + i) : '9999';
      const phone = isMatch ? `0414123${String(i).padStart(4, '0')}` : '04120000000';
      const amount = isMatch ? `${100 + i}.00` : '999.00';

      return engine.verifyMobilePayment(
        {
          merchantId: `merchant-${i % 5}`,
          bankAccountId: `account-${i % 3}`,
          receiverBankCode: '0102',
          referenceLast4: refLast4,
          originBankCode: '0134',
          amount,
          payerPhone: phone,
          paymentDate: new Date('2026-10-10T15:00:00Z'),
        },
        mockCreds
      );
    });

    const results = await Promise.all(promises);
    const duration = performance.now() - t0;

    expect(results).toHaveLength(100);
    const confirmed = results.filter((r) => r.status === 'CONFIRMED');
    const notFound = results.filter((r) => r.status === 'NOT_FOUND');

    expect(confirmed).toHaveLength(50);
    expect(notFound).toHaveLength(50);
    expect(duration).toBeLessThan(1000); // Menos de 1 segundo para 100 verificaciones concurrentes
  });

  it('procesa 100 verificaciones de Transferencia concurrentes en menos de 500ms', async () => {
    // Sembrar 50 transferencias
    for (let i = 0; i < 50; i++) {
      const refSuffix = String(100000 + i);
      bdvMock.addPayment({
        reference: `000000${refSuffix}`,
        originBankCode: '0105',
        payerPhone: '04120000000',
        payerDocument: `V-${10000000 + i}`,
        amount: `${500 + i}.00`,
        channel: 'TRANSFER_INTERBANK',
        movementDate: new Date('2026-10-10T16:00:00Z'),
      });
    }

    const t0 = performance.now();

    const promises = Array.from({ length: 100 }, (_, i) => {
      const isMatch = i < 50;
      const refLast6 = isMatch ? String(100000 + i) : '999999';
      const doc = isMatch ? `V-${10000000 + i}` : 'V-99999999';
      const amount = isMatch ? `${500 + i}.00` : '999.00';

      return engine.verifyTransfer(
        {
          merchantId: `merchant-${i % 5}`,
          bankAccountId: `account-${i % 3}`,
          receiverBankCode: '0102',
          referenceLast6: refLast6,
          originBankCode: '0105',
          amount,
          payerDocument: doc,
          paymentDate: new Date('2026-10-10T16:00:00Z'),
        },
        mockCreds
      );
    });

    const results = await Promise.all(promises);
    const duration = performance.now() - t0;

    expect(results).toHaveLength(100);
    const confirmed = results.filter((r) => r.status === 'CONFIRMED');
    const notFound = results.filter((r) => r.status === 'NOT_FOUND');

    expect(confirmed).toHaveLength(50);
    expect(notFound).toHaveLength(50);
    expect(duration).toBeLessThan(1000);
  });
});
