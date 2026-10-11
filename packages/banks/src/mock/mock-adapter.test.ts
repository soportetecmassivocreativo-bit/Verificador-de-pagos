import { describe, it, expect, beforeEach } from 'vitest';
import { MockBankAdapter } from './mock-adapter.js';
import { BankErrorCode } from '@verificador/core';

describe('MockBankAdapter', () => {
  let adapter: MockBankAdapter;
  const mockCreds = { apiKey: 'dummy-key' };

  beforeEach(() => {
    adapter = new MockBankAdapter('0102', 'Banco de Venezuela (Mock)');
  });

  describe('Pago Móvil (4 dígitos + banco + monto + teléfono)', () => {
    beforeEach(() => {
      adapter.addPayment({
        reference: '000123456789',
        originBankCode: '0134', // Banesco
        payerPhone: '04141234567',
        amount: '150.00',
        channel: 'PAGO_MOVIL_P2P',
        movementDate: new Date('2026-10-10T12:00:00Z'),
      });
    });

    it('confirma el pago móvil cuando coinciden los últimos 4 dígitos, banco origen, monto y teléfono', async () => {
      const result = await adapter.verifyMobilePayment(mockCreds, {
        referenceLast4: '6789',
        originBankCode: '0134',
        amount: '150.00',
        payerPhone: '04141234567',
        paymentDate: new Date('2026-10-10T12:00:00Z'),
      });

      expect(result.status).toBe('CONFIRMED');
      expect(result.matchedMovement).toBeDefined();
      expect(result.matchedMovement?.referenceLast4).toBe('6789');
      expect(result.matchedMovement?.originBankCode).toBe('0134');
      expect(result.matchedMovement?.amount).toBe('150.00');
    });

    it('reconoce el pago aún si se pasa el teléfono con prefijo internacional +58', async () => {
      const result = await adapter.verifyMobilePayment(mockCreds, {
        referenceLast4: '6789',
        originBankCode: '0134',
        amount: '150.00',
        payerPhone: '+584141234567',
        paymentDate: new Date('2026-10-10T12:00:00Z'),
      });

      expect(result.status).toBe('CONFIRMED');
    });

    it('devuelve NOT_FOUND si los últimos 4 dígitos son incorrectos', async () => {
      const result = await adapter.verifyMobilePayment(mockCreds, {
        referenceLast4: '9999',
        originBankCode: '0134',
        amount: '150.00',
        payerPhone: '04141234567',
        paymentDate: new Date('2026-10-10T12:00:00Z'),
      });

      expect(result.status).toBe('NOT_FOUND');
      expect(result.errorCode).toBe(BankErrorCode.PAYMENT_NOT_FOUND);
    });

    it('devuelve NOT_FOUND si el banco emisor es diferente', async () => {
      const result = await adapter.verifyMobilePayment(mockCreds, {
        referenceLast4: '6789',
        originBankCode: '0105', // Mercantil en vez de 0134
        amount: '150.00',
        payerPhone: '04141234567',
        paymentDate: new Date('2026-10-10T12:00:00Z'),
      });

      expect(result.status).toBe('NOT_FOUND');
    });

    it('devuelve NOT_FOUND si el monto no coincide y no hay tolerancia', async () => {
      const result = await adapter.verifyMobilePayment(mockCreds, {
        referenceLast4: '6789',
        originBankCode: '0134',
        amount: '150.50',
        payerPhone: '04141234567',
        paymentDate: new Date('2026-10-10T12:00:00Z'),
        toleranceAmount: '0.00',
      });

      expect(result.status).toBe('NOT_FOUND');
    });

    it('confirma si la diferencia de monto entra dentro de la tolerancia configurada', async () => {
      const result = await adapter.verifyMobilePayment(mockCreds, {
        referenceLast4: '6789',
        originBankCode: '0134',
        amount: '150.50',
        payerPhone: '04141234567',
        paymentDate: new Date('2026-10-10T12:00:00Z'),
        toleranceAmount: '1.00', // Tolerancia de hasta 1 VES
      });

      expect(result.status).toBe('CONFIRMED');
    });
  });

  describe('Transferencias (6 dígitos + banco + monto + cédula/RIF)', () => {
    beforeEach(() => {
      adapter.addPayment({
        reference: '000098765432',
        originBankCode: '0105', // Mercantil
        payerPhone: '04245556677',
        payerDocument: 'V-12345678',
        amount: '500.00',
        channel: 'TRANSFER_INTERBANK',
        movementDate: new Date('2026-10-10T14:00:00Z'),
      });
    });

    it('confirma la transferencia cuando coinciden los últimos 6 dígitos, banco, monto y cédula', async () => {
      const result = await adapter.verifyTransfer(mockCreds, {
        referenceLast6: '765432',
        originBankCode: '0105',
        amount: '500.00',
        payerDocument: 'V-12345678',
        paymentDate: new Date('2026-10-10T14:00:00Z'),
      });

      expect(result.status).toBe('CONFIRMED');
      expect(result.matchedMovement?.referenceLast6).toBe('765432');
      expect(result.matchedMovement?.payerDocument).toBe('V-12345678');
    });

    it('devuelve NOT_FOUND si la cédula del titular no coincide', async () => {
      const result = await adapter.verifyTransfer(mockCreds, {
        referenceLast6: '765432',
        originBankCode: '0105',
        amount: '500.00',
        payerDocument: 'V-87654321', // Otra cédula
        paymentDate: new Date('2026-10-10T14:00:00Z'),
      });

      expect(result.status).toBe('NOT_FOUND');
    });
  });

  describe('Cobro C2P (Comercio a Persona)', () => {
    it('procesa el cobro C2P exitosamente y genera un movimiento en el store', async () => {
      const result = await adapter.requestC2PCharge(mockCreds, {
        originBankCode: '0102',
        payerPhone: '04141234567',
        payerDocument: 'V-12345678',
        otp: '123456',
        amount: '200.00',
        concept: 'Compra en tienda',
      });

      expect(result.isSuccessful).toBe(true);
      expect(result.reference).toBeDefined();
      expect(adapter.getPayments().length).toBe(1);
      expect(adapter.getPayments()[0]?.channel).toBe('PAGO_MOVIL_C2P');
    });
  });

  describe('Simulación de errores y Health Check', () => {
    it('simula un error configurado en la llamada', async () => {
      adapter.simulateError(BankErrorCode.BANK_TIMEOUT);

      const result = await adapter.verifyMobilePayment(mockCreds, {
        referenceLast4: '1234',
        originBankCode: '0102',
        amount: '100.00',
        payerPhone: '04141112233',
        paymentDate: new Date(),
      });

      expect(result.status).toBe('FAILED');
      expect(result.errorCode).toBe(BankErrorCode.BANK_TIMEOUT);
    });

    it('devuelve estado saludable por defecto', async () => {
      const health = await adapter.healthCheck();
      expect(health.isHealthy).toBe(true);
      expect(health.bankCode).toBe('0102');
    });

    it('devuelve estado no saludable si se simula BANK_UNAVAILABLE', async () => {
      adapter.simulateError(BankErrorCode.BANK_UNAVAILABLE);
      const health = await adapter.healthCheck();
      expect(health.isHealthy).toBe(false);
    });
  });
});
