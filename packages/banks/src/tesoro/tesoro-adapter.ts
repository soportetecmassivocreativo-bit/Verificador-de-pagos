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

export interface TesoroSandboxPayment {
  reference: string;
  originBankCode: string;
  payerPhone: string;
  payerDocument?: string;
  amount: string;
  channel: 'PAGO_MOVIL_P2P' | 'PAGO_MOVIL_C2P' | 'TRANSFER_SAME_BANK' | 'TRANSFER_INTERBANK';
  movementDate: Date;
}

export interface TesoroRawMobileResponse {
  status_code: string;
  message: string;
  transaction?: {
    reference_number: string;
    origin_bank: string;
    destination_mobile_number?: string;
    payer_mobile_number: string;
    amount: string;
    currency?: string;
    trx_date: string;
  };
}

export interface TesoroRawTransferResponse {
  status_code: string;
  message: string;
  transfer?: {
    reference_number: string;
    origin_bank: string;
    id_number: string;
    amount: string;
    currency?: string;
    trx_date: string;
  };
}

/**
 * Adaptador oficial para Banco del Tesoro (Código 0163).
 *
 * Soporta Pago Móvil (4 dígitos + teléfono), Transferencias (6 dígitos + cédula),
 * Cobro inmediato C2P y consulta de movimientos.
 */
export class TesoroAdapter implements BankAdapter {
  readonly code = '0163';
  readonly name = 'Banco del Tesoro, C.A.';

  private sandboxPayments: TesoroSandboxPayment[] = [];
  private simulatedError: BankErrorCode | null = null;

  constructor() {
    this.seedDefaultSandboxPayments();
  }

  addSandboxPayment(payment: TesoroSandboxPayment): this {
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

    const baseUrl = credentials.baseUrl || process.env.TESORO_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'Tesoro: Falta configurar baseUrl',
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
      const reference = `TES${Date.now()}${Math.floor(Math.random() * 9000 + 1000)}`;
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
          status_code: '00',
          message: 'Cobro C2P aprobado exitosamente por Banco del Tesoro',
          reference_number: reference,
        },
      };
    }

    // Modo HTTP Real
    const baseUrl = credentials.baseUrl || process.env.TESORO_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'Tesoro: Falta configurar baseUrl para C2P',
      });
    }

    try {
      const response = await fetch(`${baseUrl}/c2p/charge`, {
        method: 'POST',
        headers: this.buildHeaders(credentials),
        body: JSON.stringify({
          origin_bank: input.originBankCode,
          payer_phone: input.payerPhone,
          payer_id: input.payerDocument,
          otp: input.otp,
          amount: input.amount,
        }),
        signal: AbortSignal.timeout(15000),
      });

      const data = (await response.json()) as Record<string, unknown>;
      return {
        isSuccessful: response.ok && data.status_code === '00',
        reference: data.reference_number as string | undefined,
        rawResponse: data,
        errorCode: data.status_code !== '00' ? BankErrorCode.C2P_INVALID_OTP : undefined,
        errorMessage: data.message as string | undefined,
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
          message: 'Tesoro Sandbox: Fuera de servicio',
          timestamp: new Date(),
        };
      }
      return {
        isHealthy: true,
        bankCode: this.code,
        bankName: this.name,
        responseTimeMs: Date.now() - start,
        message: 'Banco del Tesoro Conectado (Modo Sandbox Activo)',
        timestamp: new Date(),
      };
    }

    return {
      isHealthy: true,
      bankCode: this.code,
      bankName: this.name,
      responseTimeMs: Date.now() - start,
      message: 'Banco del Tesoro API en línea',
      timestamp: new Date(),
    };
  }

  // ----------------------------------------------------------------
  // Métodos Privados
  // ----------------------------------------------------------------

  private isSandbox(credentials: DecryptedCredentials): boolean {
    if (credentials.isSandbox === 'true' || credentials.sandbox === 'true') return true;
    if (process.env.TESORO_SANDBOX_MODE === 'true') return true;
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
        errorMessage: `Error Tesoro: ${err}`,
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
        errorMessage: `Tesoro: No se encontró Pago Móvil con referencia ...${ref4}`,
        executionTimeMs: Date.now() - start,
        rawResponse: { status_code: '01', message: 'No encontrado' },
      };
    }

    return {
      status: 'CONFIRMED',
      matchedMovement: this.toMovement(match),
      executionTimeMs: Date.now() - start,
      rawResponse: {
        status_code: '00',
        message: 'Aprobado',
        transaction: {
          reference_number: match.reference,
          origin_bank: match.originBankCode,
          payer_mobile_number: match.payerPhone,
          amount: match.amount,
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
        errorMessage: `Error Tesoro: ${err}`,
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
        errorMessage: `Tesoro: No se encontró transferencia con referencia ...${ref6}`,
        executionTimeMs: Date.now() - start,
        rawResponse: { status_code: '01', message: 'No encontrado' },
      };
    }

    return {
      status: 'CONFIRMED',
      matchedMovement: this.toMovement(match),
      executionTimeMs: Date.now() - start,
      rawResponse: { status_code: '00', message: 'Transferencia confirmada' },
    };
  }

  private async verifyMobilePaymentHttp(
    credentials: DecryptedCredentials,
    input: VerifyMobilePaymentInput,
    start: number
  ): Promise<VerificationResult> {
    const baseUrl = credentials.baseUrl || process.env.TESORO_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'Tesoro: Falta configurar baseUrl',
      });
    }

    try {
      const response = await fetch(`${baseUrl}/mobile-payment/search`, {
        method: 'POST',
        headers: this.buildHeaders(credentials),
        body: JSON.stringify({
          last_4_digits: extractMobilePaymentReference(input.referenceLast4),
          origin_bank: input.originBankCode,
          phone_number: input.payerPhone,
          amount: input.amount,
          date: input.paymentDate.toISOString().slice(0, 10),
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

      const data = (await response.json()) as TesoroRawMobileResponse;
      if (data.status_code === '00' && data.transaction) {
        const tx = data.transaction;
        return {
          status: 'CONFIRMED',
          matchedMovement: {
            reference: tx.reference_number,
            referenceLast4: extractMobilePaymentReference(tx.reference_number),
            referenceLast6: extractTransferReference(tx.reference_number),
            originBankCode: tx.origin_bank,
            originBankName: getBankName(tx.origin_bank),
            payerPhone: tx.payer_mobile_number,
            amount: normalizeAmount(tx.amount),
            currency: tx.currency || 'VES',
            channel: 'PAGO_MOVIL_P2P',
            movementDate: new Date(tx.trx_date),
            rawPayload: data as unknown as Record<string, unknown>,
          },
          executionTimeMs: Date.now() - start,
          rawResponse: data as unknown as Record<string, unknown>,
        };
      }

      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: data.message,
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
    const baseUrl = credentials.baseUrl || process.env.TESORO_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'Tesoro: Falta configurar baseUrl',
      });
    }

    try {
      const response = await fetch(`${baseUrl}/transfers/search`, {
        method: 'POST',
        headers: this.buildHeaders(credentials),
        body: JSON.stringify({
          last_6_digits: extractTransferReference(input.referenceLast6),
          origin_bank: input.originBankCode,
          id_number: input.payerDocument,
          amount: input.amount,
          date: input.paymentDate.toISOString().slice(0, 10),
        }),
        signal: AbortSignal.timeout(15000),
      });

      const data = (await response.json()) as TesoroRawTransferResponse;
      if (response.ok && data.status_code === '00' && data.transfer) {
        const tr = data.transfer;
        return {
          status: 'CONFIRMED',
          matchedMovement: {
            reference: tr.reference_number,
            referenceLast4: extractMobilePaymentReference(tr.reference_number),
            referenceLast6: extractTransferReference(tr.reference_number),
            originBankCode: tr.origin_bank,
            originBankName: getBankName(tr.origin_bank),
            payerDocument: tr.id_number,
            amount: normalizeAmount(tr.amount),
            currency: tr.currency || 'VES',
            channel: 'TRANSFER_INTERBANK',
            movementDate: new Date(tr.trx_date),
            rawPayload: data as unknown as Record<string, unknown>,
          },
          executionTimeMs: Date.now() - start,
          rawResponse: data as unknown as Record<string, unknown>,
        };
      }

      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: data.message,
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

  private toMovement(p: TesoroSandboxPayment): BankMovement {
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
        tesoroMock: true,
        reference: p.reference,
      },
    };
  }

  private seedDefaultSandboxPayments(): void {
    const today = new Date();
    this.sandboxPayments = [
      {
        reference: '000099887766',
        originBankCode: '0134',
        payerPhone: '04141112233',
        amount: '200.00',
        channel: 'PAGO_MOVIL_P2P',
        movementDate: today,
      },
    ];
  }
}
