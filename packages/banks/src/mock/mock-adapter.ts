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
  extractMobilePaymentReference,
  extractTransferReference,
  getBankName,
  isAmountMatching,
  normalizeAmount,
} from '@verificador/core';

// ----------------------------------------------------------------
// Tipos internos del Sandbox
// ----------------------------------------------------------------

export interface MockPaymentEntry {
  reference: string;       // Referencia completa
  originBankCode: string;  // Código de 4 dígitos del banco emisor
  payerPhone: string;      // Teléfono normalizado (11 dígitos)
  payerDocument?: string;  // Cédula/RIF normalizado (ej: V-12345678)
  amount: string;          // Decimal en string
  channel: 'PAGO_MOVIL_P2P' | 'PAGO_MOVIL_C2P' | 'TRANSFER_SAME_BANK' | 'TRANSFER_INTERBANK';
  movementDate: Date;
  isUsed?: boolean;        // Si ya fue conciliado contra una orden
}

export interface MockSandboxStore {
  payments: MockPaymentEntry[];
}

// ----------------------------------------------------------------
// MockBankAdapter — Adaptador de pruebas completo
// ----------------------------------------------------------------

/**
 * Adaptador mock/sandbox para pruebas sin credenciales bancarias reales.
 *
 * Simula el comportamiento exacto de un banco venezolano real:
 * - Verifica Pago Móvil por últimos 4 dígitos + banco emisor + monto + teléfono
 * - Verifica Transferencias por últimos 6 dígitos + banco emisor + monto + cédula
 * - Puede ser pre-cargado con pagos simulados para pruebas deterministas
 * - Simula errores configurables (timeout, no disponible, rate limit, etc.)
 *
 * @example
 * ```ts
 * const mock = new MockBankAdapter('0102', 'Banco de Venezuela (Mock)');
 * mock.addPayment({ reference: '000123456789', originBankCode: '0134', ... });
 * const result = await mock.verifyMobilePayment(creds, { referenceLast4: '6789', ... });
 * ```
 */
export class MockBankAdapter implements BankAdapter {
  readonly code: string;
  readonly name: string;

  private store: MockSandboxStore = { payments: [] };
  private simulatedError: BankErrorCode | null = null;
  private simulatedDelayMs = 0;

  constructor(code: string, name: string) {
    this.code = code;
    this.name = name;
  }

  // ----------------------------------------------------------------
  // API del Sandbox (métodos de control para pruebas)
  // ----------------------------------------------------------------

  /** Agrega un pago simulado a la cuenta receptora de este banco mock. */
  addPayment(entry: MockPaymentEntry): this {
    this.store.payments.push({ ...entry, isUsed: false });
    return this;
  }

  /** Agrega múltiples pagos de una vez. */
  addPayments(entries: MockPaymentEntry[]): this {
    entries.forEach((e) => this.addPayment(e));
    return this;
  }

  /** Limpia todos los pagos del sandbox. */
  clearPayments(): this {
    this.store.payments = [];
    return this;
  }

  /** Configura el adaptador para simular un error específico en la próxima llamada. */
  simulateError(code: BankErrorCode | null): this {
    this.simulatedError = code;
    return this;
  }

  /** Configura un retraso artificial en milisegundos (simula latencia bancaria). */
  setDelay(ms: number): this {
    this.simulatedDelayMs = ms;
    return this;
  }

  /** Devuelve todos los pagos del sandbox (para inspección en pruebas). */
  getPayments(): MockPaymentEntry[] {
    return [...this.store.payments];
  }

  // ----------------------------------------------------------------
  // Implementación de BankAdapter
  // ----------------------------------------------------------------

  async verifyMobilePayment(
    _credentials: DecryptedCredentials,
    input: VerifyMobilePaymentInput
  ): Promise<VerificationResult> {
    const start = Date.now();
    await this.applyDelay();

    const error = this.checkSimulatedError();
    if (error) return this.errorResult(error, start);

    const normalizedLast4 = extractMobilePaymentReference(input.referenceLast4);

    // Buscar en el store: últimos 4 dígitos + banco emisor + teléfono + monto
    const match = this.store.payments.find((p) => {
      const pLast4 = extractMobilePaymentReference(p.reference);
      const isMobile = p.channel === 'PAGO_MOVIL_P2P' || p.channel === 'PAGO_MOVIL_C2P';

      if (!isMobile) return false;
      if (pLast4 !== normalizedLast4) return false;
      if (p.originBankCode !== input.originBankCode) return false;
      if (!isAmountMatching(p.amount, input.amount, input.toleranceAmount ?? '0.00')) return false;

      // Verificar teléfono del pagador (últimos 7 dígitos para tolerancia de formato)
      const payerPhoneClean = p.payerPhone.replace(/\D/g, '');
      const inputPhoneClean = input.payerPhone.replace(/\D/g, '');
      const phoneSuffix7 = payerPhoneClean.slice(-7);
      const inputSuffix7 = inputPhoneClean.slice(-7);
      if (phoneSuffix7 !== inputSuffix7) return false;

      // Verificar ventana de tiempo
      const diffMinutes = Math.abs(
        (p.movementDate.getTime() - input.paymentDate.getTime()) / 60000
      );
      if (diffMinutes > (input.timeWindowMinutes ?? 1440)) return false;

      return true;
    });

    if (!match) {
      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: `No se encontró pago móvil con referencia ...${normalizedLast4} desde banco ${input.originBankCode}`,
        executionTimeMs: Date.now() - start,
      };
    }

    const movement = this.toMovement(match);
    return {
      status: 'CONFIRMED',
      matchedMovement: movement,
      executionTimeMs: Date.now() - start,
      rawResponse: { mock: true, bankCode: this.code },
    };
  }

  async verifyTransfer(
    _credentials: DecryptedCredentials,
    input: VerifyTransferInput
  ): Promise<VerificationResult> {
    const start = Date.now();
    await this.applyDelay();

    const error = this.checkSimulatedError();
    if (error) return this.errorResult(error, start);

    const normalizedLast6 = extractTransferReference(input.referenceLast6);

    const match = this.store.payments.find((p) => {
      const pLast6 = extractTransferReference(p.reference);
      const isTransfer = p.channel === 'TRANSFER_SAME_BANK' || p.channel === 'TRANSFER_INTERBANK';

      if (!isTransfer) return false;
      if (pLast6 !== normalizedLast6) return false;
      if (p.originBankCode !== input.originBankCode) return false;
      if (!isAmountMatching(p.amount, input.amount, input.toleranceAmount ?? '0.00')) return false;

      // Verificar cédula/RIF del titular (comparación normalizada)
      const docClean = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (p.payerDocument && input.payerDocument) {
        if (docClean(p.payerDocument) !== docClean(input.payerDocument)) return false;
      }

      // Verificar ventana de tiempo
      const diffMinutes = Math.abs(
        (p.movementDate.getTime() - input.paymentDate.getTime()) / 60000
      );
      if (diffMinutes > (input.timeWindowMinutes ?? 1440)) return false;

      return true;
    });

    if (!match) {
      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: `No se encontró transferencia con referencia ...${normalizedLast6} desde banco ${input.originBankCode}`,
        executionTimeMs: Date.now() - start,
      };
    }

    const movement = this.toMovement(match);
    return {
      status: 'CONFIRMED',
      matchedMovement: movement,
      executionTimeMs: Date.now() - start,
      rawResponse: { mock: true, bankCode: this.code },
    };
  }

  async fetchMovements(
    _credentials: DecryptedCredentials,
    input: FetchMovementsInput
  ): Promise<BankMovement[]> {
    await this.applyDelay();

    const error = this.checkSimulatedError();
    if (error) {
      throw new Error(`[Mock ${this.code}] Error simulado: ${error}`);
    }

    return this.store.payments
      .filter((p) => {
        const inRange =
          p.movementDate >= input.startDate && p.movementDate <= input.endDate;
        const channelMatch = !input.channel || p.channel === input.channel;
        return inRange && channelMatch;
      })
      .map((p) => this.toMovement(p));
  }

  async requestC2PCharge(
    _credentials: DecryptedCredentials,
    input: C2PChargeInput
  ): Promise<C2PChargeResult> {
    await this.applyDelay();

    const error = this.checkSimulatedError();
    if (error) {
      return {
        isSuccessful: false,
        errorCode: error,
        errorMessage: `[Mock] Error simulado: ${error}`,
        rawResponse: { mock: true },
      };
    }

    // Mock C2P: genera una referencia aleatoria y agrega el movimiento al store
    const reference = `C2P${Date.now()}${Math.floor(Math.random() * 9999)
      .toString()
      .padStart(4, '0')}`;

    this.addPayment({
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
      rawResponse: { mock: true, bankCode: this.code, reference },
    };
  }

  async healthCheck(_credentials?: DecryptedCredentials): Promise<HealthStatus> {
    const start = Date.now();
    await this.applyDelay();

    if (this.simulatedError === BankErrorCode.BANK_UNAVAILABLE) {
      return {
        isHealthy: false,
        bankCode: this.code,
        bankName: this.name,
        responseTimeMs: Date.now() - start,
        message: 'Banco no disponible (simulado)',
        timestamp: new Date(),
      };
    }

    return {
      isHealthy: true,
      bankCode: this.code,
      bankName: this.name,
      responseTimeMs: Date.now() - start,
      message: 'Mock activo y funcionando',
      timestamp: new Date(),
    };
  }

  // ----------------------------------------------------------------
  // Helpers privados
  // ----------------------------------------------------------------

  private async applyDelay(): Promise<void> {
    if (this.simulatedDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.simulatedDelayMs));
    }
  }

  private checkSimulatedError(): BankErrorCode | null {
    const err = this.simulatedError;
    // Un error simulado se dispara una sola vez (excepto BANK_UNAVAILABLE)
    if (err && err !== BankErrorCode.BANK_UNAVAILABLE) {
      this.simulatedError = null;
    }
    return err;
  }

  private errorResult(code: BankErrorCode, start: number): VerificationResult {
    return {
      status: 'FAILED',
      errorCode: code,
      errorMessage: `[Mock ${this.code}] Error simulado: ${code}`,
      executionTimeMs: Date.now() - start,
    };
  }

  private toMovement(p: MockPaymentEntry): BankMovement {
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
        mock: true,
        bankCode: this.code,
        reference: p.reference,
      },
    };
  }
}
