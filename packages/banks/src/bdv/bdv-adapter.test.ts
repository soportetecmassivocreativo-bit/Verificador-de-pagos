import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { BdvAdapter } from './bdv-adapter.js';
import { BankErrorCode } from '@verificador/core';
import type {
  BdvRawMobilePaymentResponse,
  BdvRawTransferResponse,
} from './bdv-types.js';

describe('BdvAdapter (Banco de Venezuela - 0102)', () => {
  let adapter: BdvAdapter;

  beforeEach(() => {
    adapter = new BdvAdapter();
  });

  describe('Modo Sandbox / Simulación', () => {
    const sandboxCreds = { isSandbox: 'true' };
    const testDate = new Date('2026-10-12T10:00:00Z');

    beforeEach(() => {
      adapter.clearSandboxPayments();
      // Agregar pago móvil simulado
      adapter.addSandboxPayment({
        reference: '000055443322',
        originBankCode: '0134', // Banesco
        payerPhone: '04141234567',
        amount: '120.00',
        channel: 'PAGO_MOVIL_P2P',
        movementDate: testDate,
      });

      // Agregar transferencia simulada
      adapter.addSandboxPayment({
        reference: '000000889900',
        originBankCode: '0105', // Mercantil
        payerPhone: '04245556677',
        payerDocument: 'V-19876543',
        amount: '850.00',
        channel: 'TRANSFER_INTERBANK',
        movementDate: testDate,
      });
    });

    describe('Pago Móvil (4 dígitos + banco emisor + monto + teléfono)', () => {
      it('confirma el pago móvil si coinciden los últimos 4 dígitos, banco origen, monto y teléfono', async () => {
        const result = await adapter.verifyMobilePayment(sandboxCreds, {
          referenceLast4: '3322',
          originBankCode: '0134',
          amount: '120.00',
          payerPhone: '04141234567',
          paymentDate: testDate,
        });

        expect(result.status).toBe('CONFIRMED');
        expect(result.matchedMovement).toBeDefined();
        expect(result.matchedMovement?.referenceLast4).toBe('3322');
        expect(result.matchedMovement?.originBankCode).toBe('0134');
        expect(result.matchedMovement?.amount).toBe('120.00');
        expect(result.rawResponse).toBeDefined();
      });

      it('confirma el pago móvil aún si el teléfono viene formateado (+58414...)', async () => {
        const result = await adapter.verifyMobilePayment(sandboxCreds, {
          referenceLast4: '3322',
          originBankCode: '0134',
          amount: '120.00',
          payerPhone: '+584141234567',
          paymentDate: testDate,
        });

        expect(result.status).toBe('CONFIRMED');
      });

      it('devuelve NOT_FOUND si los últimos 4 dígitos no coinciden', async () => {
        const result = await adapter.verifyMobilePayment(sandboxCreds, {
          referenceLast4: '9999',
          originBankCode: '0134',
          amount: '120.00',
          payerPhone: '04141234567',
          paymentDate: testDate,
        });

        expect(result.status).toBe('NOT_FOUND');
        expect(result.errorCode).toBe(BankErrorCode.PAYMENT_NOT_FOUND);
      });

      it('devuelve NOT_FOUND si el banco emisor es diferente', async () => {
        const result = await adapter.verifyMobilePayment(sandboxCreds, {
          referenceLast4: '3322',
          originBankCode: '0108', // Provincial en vez de Banesco
          amount: '120.00',
          payerPhone: '04141234567',
          paymentDate: testDate,
        });

        expect(result.status).toBe('NOT_FOUND');
      });

      it('devuelve NOT_FOUND si el teléfono no coincide', async () => {
        const result = await adapter.verifyMobilePayment(sandboxCreds, {
          referenceLast4: '3322',
          originBankCode: '0134',
          amount: '120.00',
          payerPhone: '04149999999',
          paymentDate: testDate,
        });

        expect(result.status).toBe('NOT_FOUND');
      });

      it('permite margen de tolerancia configurado en el monto', async () => {
        const result = await adapter.verifyMobilePayment(sandboxCreds, {
          referenceLast4: '3322',
          originBankCode: '0134',
          amount: '120.05',
          payerPhone: '04141234567',
          paymentDate: testDate,
          toleranceAmount: '0.10',
        });

        expect(result.status).toBe('CONFIRMED');
      });
    });

    describe('Transferencias (6 dígitos + banco emisor + monto + cédula/RIF)', () => {
      it('confirma la transferencia si coinciden los últimos 6 dígitos, banco, monto y cédula', async () => {
        const result = await adapter.verifyTransfer(sandboxCreds, {
          referenceLast6: '889900',
          originBankCode: '0105',
          amount: '850.00',
          payerDocument: 'V-19876543',
          paymentDate: testDate,
        });

        expect(result.status).toBe('CONFIRMED');
        expect(result.matchedMovement?.referenceLast6).toBe('889900');
        expect(result.matchedMovement?.payerDocument).toBe('V-19876543');
      });

      it('devuelve NOT_FOUND si la cédula es diferente', async () => {
        const result = await adapter.verifyTransfer(sandboxCreds, {
          referenceLast6: '889900',
          originBankCode: '0105',
          amount: '850.00',
          payerDocument: 'V-99999999',
          paymentDate: testDate,
        });

        expect(result.status).toBe('NOT_FOUND');
      });
    });

    describe('C2P y Movimientos', () => {
      it('procesa cobro C2P simulado y genera la referencia', async () => {
        const charge = await adapter.requestC2PCharge(sandboxCreds, {
          originBankCode: '0102',
          payerPhone: '04141234567',
          payerDocument: 'V-12345678',
          otp: '654321',
          amount: '300.00',
          concept: 'Cobro de prueba BDV C2P',
        });

        expect(charge.isSuccessful).toBe(true);
        expect(charge.reference).toMatch(/^BDV/);
      });

      it('retorna extracto de movimientos filtrado por fechas', async () => {
        const movements = await adapter.fetchMovements(sandboxCreds, {
          startDate: new Date('2026-10-12T00:00:00Z'),
          endDate: new Date('2026-10-12T23:59:59Z'),
        });

        expect(movements.length).toBe(2);
      });

      it('health check reporta BDV en línea en modo sandbox', async () => {
        const health = await adapter.healthCheck(sandboxCreds);
        expect(health.isHealthy).toBe(true);
        expect(health.bankCode).toBe('0102');
      });
    });
  });

  describe('Modo Producción HTTP (con mock de fetch)', () => {
    const prodCreds = {
      baseUrl: 'https://bdvenlineaempresas.bancodevenezuela.com/api/v1',
      apiKey: 'test-api-key-bdv',
      clientId: 'J-123456780',
    };

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('procesa respuesta exitosa del endpoint BDV para pago móvil', async () => {
      const mockResponse: BdvRawMobilePaymentResponse = {
        codigoRespuesta: '00',
        mensaje: 'Aprobado',
        datosOperacion: {
          referencia: '000012345678',
          bancoOrigen: '0134',
          telefonoOrigen: '04141234567',
          monto: '500.00',
          moneda: 'VES',
          fechaOperacion: '2026-10-12T10:00:00Z',
        },
      };

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      } as Response);

      const result = await adapter.verifyMobilePayment(prodCreds, {
        referenceLast4: '5678',
        originBankCode: '0134',
        amount: '500.00',
        payerPhone: '04141234567',
        paymentDate: new Date('2026-10-12T10:00:00Z'),
      });

      expect(result.status).toBe('CONFIRMED');
      expect(result.matchedMovement?.referenceLast4).toBe('5678');
    });

    it('mapea código de error 01 del BDV a PAYMENT_NOT_FOUND', async () => {
      const mockResponse: BdvRawMobilePaymentResponse = {
        codigoRespuesta: '01',
        mensaje: 'Pago no encontrado',
      };

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      } as Response);

      const result = await adapter.verifyMobilePayment(prodCreds, {
        referenceLast4: '0000',
        originBankCode: '0134',
        amount: '500.00',
        payerPhone: '04141234567',
        paymentDate: new Date(),
      });

      expect(result.status).toBe('NOT_FOUND');
      expect(result.errorCode).toBe(BankErrorCode.PAYMENT_NOT_FOUND);
    });

    it('mapea fallo de red / timeout a BANK_TIMEOUT', async () => {
      const timeoutError = new Error('The operation was aborted due to timeout');
      timeoutError.name = 'TimeoutError';

      vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(timeoutError);

      const result = await adapter.verifyMobilePayment(prodCreds, {
        referenceLast4: '5678',
        originBankCode: '0134',
        amount: '500.00',
        payerPhone: '04141234567',
        paymentDate: new Date(),
      });

      expect(result.status).toBe('FAILED');
      expect(result.errorCode).toBe(BankErrorCode.BANK_TIMEOUT);
    });

    it('procesa respuesta exitosa de transferencia bancaria', async () => {
      const mockTransferResponse: BdvRawTransferResponse = {
        codigoRespuesta: '00',
        mensaje: 'Transferencia confirmada',
        datosTransferencia: {
          referencia: '000000654321',
          bancoOrigen: '0105',
          cedulaTitular: 'V-12345678',
          monto: '1500.00',
          moneda: 'VES',
          fechaOperacion: '2026-10-12T10:00:00Z',
        },
      };

      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
        ok: true,
        json: async () => mockTransferResponse,
      } as Response);

      const result = await adapter.verifyTransfer(prodCreds, {
        referenceLast6: '654321',
        originBankCode: '0105',
        amount: '1500.00',
        payerDocument: 'V-12345678',
        paymentDate: new Date('2026-10-12T10:00:00Z'),
      });

      expect(result.status).toBe('CONFIRMED');
      expect(result.matchedMovement?.referenceLast6).toBe('654321');
    });
  });
});
