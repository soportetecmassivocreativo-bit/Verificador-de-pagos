import { describe, it, expect, beforeEach } from 'vitest';
import { VerificationEngine } from './verification-engine.js';
import { BankRegistry } from './bank-registry.js';
import { MockBankAdapter } from '../../../banks/src/mock/mock-adapter.js';

describe('VerificationEngine', () => {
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

  it('verifica Pago Móvil exitosamente delegando al adaptador receptor', async () => {
    bdvMock.addPayment({
      reference: '000000123456',
      originBankCode: '0134', // Banesco
      payerPhone: '04141234567',
      amount: '250.00',
      channel: 'PAGO_MOVIL_P2P',
      movementDate: new Date('2026-10-10T15:00:00Z'),
    });

    const result = await engine.verifyMobilePayment(
      {
        merchantId: 'merchant-uuid-1',
        bankAccountId: 'account-uuid-1',
        receiverBankCode: '0102', // Receptor BDV
        referenceLast4: '3456',
        originBankCode: '0134',
        amount: '250.00',
        payerPhone: '04141234567',
        paymentDate: new Date('2026-10-10T15:00:00Z'),
      },
      mockCreds
    );

    expect(result.status).toBe('CONFIRMED');
    expect(result.channel).toBe('PAGO_MOVIL');
    expect(result.matchedMovement?.referenceLast4).toBe('3456');
    expect(result.adapterCode).toBe('0102');
  });

  it('verifica Transferencia bancaria exitosamente delegando al adaptador receptor', async () => {
    bdvMock.addPayment({
      reference: '000098654321',
      originBankCode: '0105', // Mercantil
      payerPhone: '04129998877',
      payerDocument: 'J-123456780',
      amount: '1200.00',
      channel: 'TRANSFER_INTERBANK',
      movementDate: new Date('2026-10-10T16:00:00Z'),
    });

    const result = await engine.verifyTransfer(
      {
        merchantId: 'merchant-uuid-1',
        bankAccountId: 'account-uuid-1',
        receiverBankCode: '0102',
        referenceLast6: '654321',
        originBankCode: '0105',
        amount: '1200.00',
        payerDocument: 'J-123456780',
        paymentDate: new Date('2026-10-10T16:00:00Z'),
      },
      mockCreds
    );

    expect(result.status).toBe('CONFIRMED');
    expect(result.channel).toBe('TRANSFERENCIA');
    expect(result.matchedMovement?.referenceLast6).toBe('654321');
  });

  it('devuelve NOT_FOUND si los datos no coinciden', async () => {
    const result = await engine.verifyMobilePayment(
      {
        merchantId: 'merchant-uuid-1',
        bankAccountId: 'account-uuid-1',
        receiverBankCode: '0102',
        referenceLast4: '0000',
        originBankCode: '0105',
        amount: '999.00',
        payerPhone: '04149999999',
        paymentDate: new Date(),
      },
      mockCreds
    );

    expect(result.status).toBe('NOT_FOUND');
  });

  it('valida coincidencia de montos con tolerancia', () => {
    expect(engine.checkAmountMatch('100.00', '100.00')).toBe(true);
    expect(engine.checkAmountMatch('100.00', '100.05', '0.10')).toBe(true);
    expect(engine.checkAmountMatch('100.00', '100.20', '0.10')).toBe(false);
  });
});
