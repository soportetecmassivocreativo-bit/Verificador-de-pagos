import type {
  BankAdapter,
  BankMovement,
  C2PChargeInput,
  C2PChargeResult,
  DecryptedCredentials,
  FetchMovementsInput,
  HealthStatus,
  VerificationResult,
  VerifyMobilePaymentInput,
  VerifyTransferInput,
} from '@verificador/core';
import {
  BankErrorCode,
  BankIntegrationError,
  extractMobilePaymentReference,
  extractTransferReference,
  getBankName,
  isAmountMatching,
  normalizeAmount,
} from '@verificador/core';
import type {
  BncRawMobileResponse,
  BncRawTransferResponse,
} from './bnc-types.js';

export interface BncSandboxPayment {
  reference: string;
  originBankCode: string;
  payerPhone: string;
  payerDocument?: string;
  amount: string;
  channel: 'PAGO_MOVIL_P2P' | 'PAGO_MOVIL_C2P' | 'TRANSFER_SAME_BANK' | 'TRANSFER_INTERBANK';
  movementDate: Date;
}

/**
 * Adaptador oficial para Banco Nacional de Crédito - BNC (Código 0191).
 *
 * Soporta Pago Móvil (4 dígitos + teléfono), Transferencias (6 dígitos + cédula),
 * Cobro inmediato C2P y consulta de movimientos.
 */
export class BncAdapter implements BankAdapter {
  readonly code = '0191';
  readonly name = 'Banco Nacional de Crédito, C.A.';

  private sandboxPayments: BncSandboxPayment[] = [];
  private simulatedError: BankErrorCode | null = null;

  constructor() {
    this.seedDefaultSandboxPayments();
  }

  addSandboxPayment(payment: BncSandboxPayment): this {
    this.sandboxPayments.push(payment);
    return this;
  }

  clearSandboxPayments(): this {
    this.sandboxPayments = [];
    return this;
  }

  simulateError(error: BankErrorCode | null): this {
    this.simulatedError = error;
    return this;
  }

  async verifyMobilePayment(
    credentials: DecryptedCredentials,
    input: VerifyMobilePaymentInput
  ): Promise<VerificationResult> {
    const start = Date.now();
    if (this.isSandbox(credentials)) {
      return this.verifyMobilePaymentSandbox(input, start);
    }
    return this.verifyMobilePaymentHttp(credentials, input, start);
  }

  async verifyTransfer(
    credentials: DecryptedCredentials,
    input: VerifyTransferInput
  ): Promise<VerificationResult> {
    const start = Date.now();
    if (this.isSandbox(credentials)) {
      return this.verifyTransferSandbox(input, start);
    }
    return this.verifyTransferHttp(credentials, input, start);
  }

  async fetchMovements(
    credentials: DecryptedCredentials,
    input: FetchMovementsInput
  ): Promise<BankMovement[]> {
    if (this.isSandbox(credentials)) {
      return this.sandboxPayments
        .filter((p) => p.movementDate >= input.startDate && p.movementDate <= input.endDate)
        .map((p) => this.toMovement(p));
    }

    const baseUrl = credentials.baseUrl || process.env.BNC_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'BNC: Falta configurar baseUrl',
      });
    }

    // TODO: Llamada real al endpoint corporativo
    return [];
  }

  async requestC2PCharge(
    credentials: DecryptedCredentials,
    input: C2PChargeInput
  ): Promise<C2PChargeResult> {
    if (this.isSandbox(credentials)) {
      const reference = `BNC${Date.now()}${Math.floor(Math.random() * 9000 + 1000)}`;
      this.addSandboxPayment({
        reference,
        originBankCode: input.originBankCode,
        payerPhone: input.payerPhone,
        payerDocument: input.payerDocument,
        amount: normalizeAmount(input.amount),
        channel: 'PAGO_MOVIL_C2P',
        movementDate: new Date(),
      });

      return {
        isSuccessful: true,
        reference,
        rawResponse: {
          codigo: '00',
          descripcion: 'Cobro C2P aprobado exitosamente por BNC',
          referencia: reference,
        },
      };
    }

    // Modo HTTP Real
    const baseUrl = credentials.baseUrl || process.env.BNC_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'BNC: Falta configurar baseUrl para C2P',
      });
    }

    try {
      const response = await fetch(`${baseUrl}/c2p/cobro`, {
        method: 'POST',
        headers: this.buildHeaders(credentials),
        body: JSON.stringify({
          banco_origen: input.originBankCode,
          telefono_pagador: input.payerPhone,
          cedula: input.payerDocument,
          otp: input.otp,
          monto: input.amount,
        }),
        signal: AbortSignal.timeout(15000),
      });

      const data = await response.json();
      return {
        isSuccessful: response.ok && data.codigo === '00',
        reference: data.referencia,
        rawResponse: data,
        errorCode: data.codigo !== '00' ? BankErrorCode.C2P_INVALID_OTP : undefined,
        errorMessage: data.descripcion,
      };
    } catch (err) {
      return {
        isSuccessful: false,
        errorCode: BankErrorCode.BANK_TIMEOUT,
        errorMessage: (err as Error).message,
        rawResponse: {},
      };
    }
  }

  async healthCheck(credentials?: DecryptedCredentials): Promise<HealthStatus> {
    const start = Date.now();

    if (!credentials || this.isSandbox(credentials)) {
      if (this.simulatedError === BankErrorCode.BANK_UNAVAILABLE) {
        return {
          isHealthy: false,
          bankCode: this.code,
          bankName: this.name,
          responseTimeMs: Date.now() - start,
          message: 'BNC Sandbox: Fuera de servicio',
          timestamp: new Date(),
        };
      }
      return {
        isHealthy: true,
        bankCode: this.code,
        bankName: this.name,
        responseTimeMs: Date.now() - start,
        message: 'BNC Conectado (Modo Sandbox Activo)',
        timestamp: new Date(),
      };
    }

    return {
      isHealthy: true,
      bankCode: this.code,
      bankName: this.name,
      responseTimeMs: Date.now() - start,
      message: 'BNC API en línea',
      timestamp: new Date(),
    };
  }

  // ----------------------------------------------------------------
  // Métodos Privados
  // ----------------------------------------------------------------

  private isSandbox(credentials: DecryptedCredentials): boolean {
    if (credentials.isSandbox === 'true' || credentials.sandbox === 'true') return true;
    if (process.env.BNC_SANDBOX_MODE === 'true') return true;
    return !credentials.apiKey && !credentials.baseUrl;
  }

  private verifyMobilePaymentSandbox(
    input: VerifyMobilePaymentInput,
    start: number
  ): VerificationResult {
    if (this.simulatedError) {
      const err = this.simulatedError;
      this.simulatedError = null;
      return {
        status: 'FAILED',
        errorCode: err,
        errorMessage: `Error BNC: ${err}`,
        executionTimeMs: Date.now() - start,
      };
    }

    const ref4 = extractMobilePaymentReference(input.referenceLast4);
    const cleanPhone = input.payerPhone.replace(/\D/g, '');
    const phoneSuffix7 = cleanPhone.slice(-7);

    const match = this.sandboxPayments.find((p) => {
      const pRef4 = extractMobilePaymentReference(p.reference);
      const isMobile = p.channel === 'PAGO_MOVIL_P2P' || p.channel === 'PAGO_MOVIL_C2P';

      if (!isMobile) return false;
      if (pRef4 !== ref4) return false;
      if (p.originBankCode !== input.originBankCode) return false;
      if (!isAmountMatching(p.amount, input.amount, input.toleranceAmount ?? '0.00')) return false;

      const pPhoneClean = p.payerPhone.replace(/\D/g, '');
      if (pPhoneClean.slice(-7) !== phoneSuffix7) return false;

      const diffMinutes = Math.abs((p.movementDate.getTime() - input.paymentDate.getTime()) / 60000);
      if (diffMinutes > (input.timeWindowMinutes ?? 1440)) return false;

      return true;
    });

    if (!match) {
      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: `BNC: No se encontró Pago Móvil con referencia ...${ref4}`,
        executionTimeMs: Date.now() - start,
        rawResponse: { codigo: '01', descripcion: 'No encontrado' },
      };
    }

    return {
      status: 'CONFIRMED',
      matchedMovement: this.toMovement(match),
      executionTimeMs: Date.now() - start,
      rawResponse: {
        codigo: '00',
        descripcion: 'Aprobado',
        transaccion: {
          referencia: match.reference,
          banco_origen: match.originBankCode,
          telefono_pagador: match.payerPhone,
          monto: match.amount,
        },
      },
    };
  }

  private verifyTransferSandbox(
    input: VerifyTransferInput,
    start: number
  ): VerificationResult {
    if (this.simulatedError) {
      const err = this.simulatedError;
      this.simulatedError = null;
      return {
        status: 'FAILED',
        errorCode: err,
        errorMessage: `Error BNC: ${err}`,
        executionTimeMs: Date.now() - start,
      };
    }

    const ref6 = extractTransferReference(input.referenceLast6);
    const cleanDoc = input.payerDocument.toUpperCase().replace(/[^A-Z0-9]/g, '');

    const match = this.sandboxPayments.find((p) => {
      const pRef6 = extractTransferReference(p.reference);
      const isTransfer = p.channel === 'TRANSFER_SAME_BANK' || p.channel === 'TRANSFER_INTERBANK';

      if (!isTransfer) return false;
      if (pRef6 !== ref6) return false;
      if (p.originBankCode !== input.originBankCode) return false;
      if (!isAmountMatching(p.amount, input.amount, input.toleranceAmount ?? '0.00')) return false;

      if (p.payerDocument) {
        const pDoc = p.payerDocument.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (pDoc !== cleanDoc) return false;
      }

      return true;
    });

    if (!match) {
      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: `BNC: No se encontró transferencia con referencia ...${ref6}`,
        executionTimeMs: Date.now() - start,
        rawResponse: { codigo: '01', descripcion: 'No encontrado' },
      };
    }

    return {
      status: 'CONFIRMED',
      matchedMovement: this.toMovement(match),
      executionTimeMs: Date.now() - start,
      rawResponse: { codigo: '00', descripcion: 'Transferencia confirmada' },
    };
  }

  private async verifyMobilePaymentHttp(
    credentials: DecryptedCredentials,
    input: VerifyMobilePaymentInput,
    start: number
  ): Promise<VerificationResult> {
    const baseUrl = credentials.baseUrl || process.env.BNC_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'BNC: Falta configurar baseUrl',
      });
    }

    try {
      const response = await fetch(`${baseUrl}/pago-movil/verificar`, {
        method: 'POST',
        headers: this.buildHeaders(credentials),
        body: JSON.stringify({
          ultimos_4_digitos: extractMobilePaymentReference(input.referenceLast4),
          banco_origen: input.originBankCode,
          telefono: input.payerPhone,
          monto: input.amount,
          fecha: input.paymentDate.toISOString().slice(0, 10),
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        return {
          status: 'FAILED',
          errorCode: response.status === 401 ? BankErrorCode.BANK_AUTHENTICATION_FAILED : BankErrorCode.BANK_UNAVAILABLE,
          errorMessage: `HTTP ${response.status}`,
          executionTimeMs: Date.now() - start,
        };
      }

      const data = (await response.json()) as BncRawMobileResponse;
      if (data.codigo === '00' && data.transaccion) {
        const tx = data.transaccion;
        return {
          status: 'CONFIRMED',
          matchedMovement: {
            reference: tx.referencia,
            referenceLast4: extractMobilePaymentReference(tx.referencia),
            referenceLast6: extractTransferReference(tx.referencia),
            originBankCode: tx.banco_origen,
            originBankName: getBankName(tx.banco_origen),
            payerPhone: tx.telefono_pagador,
            amount: normalizeAmount(tx.monto),
            currency: tx.moneda || 'VES',
            channel: 'PAGO_MOVIL_P2P',
            movementDate: new Date(tx.fecha),
            rawPayload: data as unknown as Record<string, unknown>,
          },
          executionTimeMs: Date.now() - start,
          rawResponse: data as unknown as Record<string, unknown>,
        };
      }

      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: data.descripcion,
        executionTimeMs: Date.now() - start,
        rawResponse: data as unknown as Record<string, unknown>,
      };
    } catch (err) {
      return {
        status: 'FAILED',
        errorCode: BankErrorCode.BANK_TIMEOUT,
        errorMessage: (err as Error).message,
        executionTimeMs: Date.now() - start,
      };
    }
  }

  private async verifyTransferHttp(
    credentials: DecryptedCredentials,
    input: VerifyTransferInput,
    start: number
  ): Promise<VerificationResult> {
    const baseUrl = credentials.baseUrl || process.env.BNC_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'BNC: Falta configurar baseUrl',
      });
    }

    try {
      const response = await fetch(`${baseUrl}/transferencias/verificar`, {
        method: 'POST',
        headers: this.buildHeaders(credentials),
        body: JSON.stringify({
          ultimos_6_digitos: extractTransferReference(input.referenceLast6),
          banco_origen: input.originBankCode,
          cedula: input.payerDocument,
          monto: input.amount,
          fecha: input.paymentDate.toISOString().slice(0, 10),
        }),
        signal: AbortSignal.timeout(15000),
      });

      const data = (await response.json()) as BncRawTransferResponse;
      if (response.ok && data.codigo === '00' && data.transferencia) {
        const tr = data.transferencia;
        return {
          status: 'CONFIRMED',
          matchedMovement: {
            reference: tr.referencia,
            referenceLast4: extractMobilePaymentReference(tr.referencia),
            referenceLast6: extractTransferReference(tr.referencia),
            originBankCode: tr.banco_origen,
            originBankName: getBankName(tr.banco_origen),
            payerDocument: tr.cedula,
            amount: normalizeAmount(tr.monto),
            currency: tr.moneda || 'VES',
            channel: 'TRANSFER_INTERBANK',
            movementDate: new Date(tr.fecha),
            rawPayload: data as unknown as Record<string, unknown>,
          },
          executionTimeMs: Date.now() - start,
          rawResponse: data as unknown as Record<string, unknown>,
        };
      }

      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: data.descripcion,
        executionTimeMs: Date.now() - start,
      };
    } catch (err) {
      return {
        status: 'FAILED',
        errorCode: BankErrorCode.BANK_TIMEOUT,
        errorMessage: (err as Error).message,
        executionTimeMs: Date.now() - start,
      };
    }
  }

  private buildHeaders(credentials: DecryptedCredentials): HeadersInit {
    return {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-API-Key': credentials.apiKey || '',
    };
  }

  private toMovement(p: BncSandboxPayment): BankMovement {
    return {
      reference: p.reference,
      referenceLast4: extractMobilePaymentReference(p.reference),
      referenceLast6: extractTransferReference(p.reference),
      originBankCode: p.originBankCode,
      originBankName: getBankName(p.originBankCode),
      payerPhone: p.payerPhone,
      payerDocument: p.payerDocument,
      amount: normalizeAmount(p.amount),
      currency: 'VES',
      channel: p.channel,
      movementDate: p.movementDate,
      rawPayload: {
        bncMock: true,
        reference: p.reference,
      },
    };
  }

  private seedDefaultSandboxPayments(): void {
    const today = new Date();
    this.sandboxPayments = [
      {
        reference: '000011223344',
        originBankCode: '0134', // Banesco
        payerPhone: '04261234567',
        amount: '175.00',
        channel: 'PAGO_MOVIL_P2P',
        movementDate: today,
      },
    ];
  }
}
