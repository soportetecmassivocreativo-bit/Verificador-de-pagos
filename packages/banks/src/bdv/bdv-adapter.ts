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
  BdvRawMobilePaymentResponse,
  BdvRawMovementsResponse,
  BdvRawTransferResponse,
} from './bdv-types.js';

export interface BdvSandboxPayment {
  reference: string;
  originBankCode: string;
  payerPhone: string;
  payerDocument?: string;
  amount: string;
  channel: 'PAGO_MOVIL_P2P' | 'PAGO_MOVIL_C2P' | 'TRANSFER_SAME_BANK' | 'TRANSFER_INTERBANK';
  movementDate: Date;
}

/**
 * Adaptador oficial para Banco de Venezuela (BDV - Código 0102).
 *
 * Soporta dos modos de ejecución:
 * 1. MODO SANDBOX/SIMULACIÓN: Para pruebas sin credenciales reales, validando
 *    el flujo de Pago Móvil (4 dígitos + teléfono) y Transferencias (6 dígitos + cédula).
 * 2. MODO PRODUCCIÓN: Conexión HTTP contra la API corporativa de BDVenlínea Empresas
 *    con soporte de IP fija (vía proxy saliente), cabeceras seguras y normalización.
 */
export class BdvAdapter implements BankAdapter {
  readonly code = '0102';
  readonly name = 'Banco de Venezuela, S.A.';

  // Almacén de pagos simulados en memoria para el modo Sandbox
  private sandboxPayments: BdvSandboxPayment[] = [];
  private simulatedError: BankErrorCode | null = null;

  constructor() {
    this.seedDefaultSandboxPayments();
  }

  // ----------------------------------------------------------------
  // Métodos de control para el Sandbox
  // ----------------------------------------------------------------

  /** Registra un pago de prueba en el sandbox del BDV */
  addSandboxPayment(payment: BdvSandboxPayment): this {
    this.sandboxPayments.push(payment);
    return this;
  }

  /** Limpia los pagos del sandbox */
  clearSandboxPayments(): this {
    this.sandboxPayments = [];
    return this;
  }

  /** Simula un error bancario para pruebas de resiliencia */
  simulateError(error: BankErrorCode | null): this {
    this.simulatedError = error;
    return this;
  }

  // ----------------------------------------------------------------
  // Verificación de Pago Móvil (P2P / C2P)
  // Regla: Últimos 4 dígitos + Banco emisor + Monto + Teléfono
  // ----------------------------------------------------------------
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

  // ----------------------------------------------------------------
  // Verificación de Transferencias
  // Regla: Últimos 6 dígitos + Banco emisor + Monto + Cédula/RIF
  // ----------------------------------------------------------------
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

  // ----------------------------------------------------------------
  // Consulta de Extracto de Movimientos
  // ----------------------------------------------------------------
  async fetchMovements(
    credentials: DecryptedCredentials,
    input: FetchMovementsInput
  ): Promise<BankMovement[]> {
    if (this.isSandbox(credentials)) {
      return this.fetchMovementsSandbox(input);
    }

    return this.fetchMovementsHttp(credentials, input);
  }

  // ----------------------------------------------------------------
  // Cobro C2P (Comercio a Persona)
  // ----------------------------------------------------------------
  async requestC2PCharge(
    credentials: DecryptedCredentials,
    input: C2PChargeInput
  ): Promise<C2PChargeResult> {
    if (this.isSandbox(credentials)) {
      const reference = `BDV${Date.now()}${Math.floor(Math.random() * 9000 + 1000)}`;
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
          codigoRespuesta: '00',
          mensaje: 'Cobro C2P aprobado exitosamente',
          referencia: reference,
        },
      };
    }

    // TODO: Implementar llamada real a endpoint C2P BDV cuando se disponga de contrato oficial
    throw new BankIntegrationError({
      code: BankErrorCode.BANK_UNAVAILABLE,
      message: 'BDV: Cobro C2P en producción pendiente de credenciales oficiales.',
      isRetryable: false,
    });
  }

  // ----------------------------------------------------------------
  // Health Check
  // ----------------------------------------------------------------
  async healthCheck(credentials?: DecryptedCredentials): Promise<HealthStatus> {
    const start = Date.now();

    if (!credentials || this.isSandbox(credentials)) {
      if (this.simulatedError === BankErrorCode.BANK_UNAVAILABLE) {
        return {
          isHealthy: false,
          bankCode: this.code,
          bankName: this.name,
          responseTimeMs: Date.now() - start,
          message: 'BDV Sandbox: Servicio temporalmente fuera de línea',
          timestamp: new Date(),
        };
      }

      return {
        isHealthy: true,
        bankCode: this.code,
        bankName: this.name,
        responseTimeMs: Date.now() - start,
        message: 'BDV Conectado (Modo Sandbox Activo)',
        timestamp: new Date(),
      };
    }

    // Modo HTTP Real: Ping al endpoint de salud del banco
    try {
      const baseUrl = credentials.baseUrl || process.env.BDV_API_URL;
      if (!baseUrl) {
        return {
          isHealthy: false,
          bankCode: this.code,
          bankName: this.name,
          responseTimeMs: 0,
          message: 'BDV: URL de API no configurada',
          timestamp: new Date(),
        };
      }

      const res = await fetch(`${baseUrl}/health`, {
        method: 'GET',
        headers: this.buildHeaders(credentials),
        signal: AbortSignal.timeout(5000),
      });

      return {
        isHealthy: res.ok,
        bankCode: this.code,
        bankName: this.name,
        responseTimeMs: Date.now() - start,
        message: res.ok ? 'BDV API en línea' : `HTTP ${res.status}`,
        timestamp: new Date(),
      };
    } catch (err) {
      return {
        isHealthy: false,
        bankCode: this.code,
        bankName: this.name,
        responseTimeMs: Date.now() - start,
        message: `Fallo de conexión BDV: ${(err as Error).message}`,
        timestamp: new Date(),
      };
    }
  }

  // ================================================================
  // IMPLEMENTACIÓN PRIVADA: MODO SANDBOX (SIMULADO)
  // ================================================================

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
        errorMessage: `Error simulado BDV: ${err}`,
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

      // Ventana de tiempo
      const diffMinutes = Math.abs((p.movementDate.getTime() - input.paymentDate.getTime()) / 60000);
      if (diffMinutes > (input.timeWindowMinutes ?? 1440)) return false;

      return true;
    });

    if (!match) {
      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: `BDV: No se encontró Pago Móvil con referencia ...${ref4} desde banco ${input.originBankCode}`,
        executionTimeMs: Date.now() - start,
        rawResponse: {
          codigoRespuesta: '01',
          mensaje: 'Pago móvil no encontrado o datos no coinciden',
        },
      };
    }

    return {
      status: 'CONFIRMED',
      matchedMovement: this.toMovement(match),
      executionTimeMs: Date.now() - start,
      rawResponse: {
        codigoRespuesta: '00',
        mensaje: 'Pago móvil verificado con éxito',
        datosOperacion: {
          referencia: match.reference,
          bancoOrigen: match.originBankCode,
          telefonoOrigen: match.payerPhone,
          monto: match.amount,
          moneda: 'VES',
          fechaOperacion: match.movementDate.toISOString(),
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
        errorMessage: `Error simulado BDV: ${err}`,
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

      const diffMinutes = Math.abs((p.movementDate.getTime() - input.paymentDate.getTime()) / 60000);
      if (diffMinutes > (input.timeWindowMinutes ?? 1440)) return false;

      return true;
    });

    if (!match) {
      return {
        status: 'NOT_FOUND',
        errorCode: BankErrorCode.PAYMENT_NOT_FOUND,
        errorMessage: `BDV: No se encontró transferencia con referencia ...${ref6} desde banco ${input.originBankCode}`,
        executionTimeMs: Date.now() - start,
        rawResponse: {
          codigoRespuesta: '01',
          mensaje: 'Transferencia no encontrada o datos no coinciden',
        },
      };
    }

    return {
      status: 'CONFIRMED',
      matchedMovement: this.toMovement(match),
      executionTimeMs: Date.now() - start,
      rawResponse: {
        codigoRespuesta: '00',
        mensaje: 'Transferencia verificada con éxito',
        datosTransferencia: {
          referencia: match.reference,
          bancoOrigen: match.originBankCode,
          cedulaTitular: match.payerDocument ?? '',
          monto: match.amount,
          moneda: 'VES',
          fechaOperacion: match.movementDate.toISOString(),
        },
      },
    };
  }

  private fetchMovementsSandbox(input: FetchMovementsInput): BankMovement[] {
    return this.sandboxPayments
      .filter((p) => {
        const inDate = p.movementDate >= input.startDate && p.movementDate <= input.endDate;
        const inChannel = !input.channel || p.channel === input.channel;
        return inDate && inChannel;
      })
      .map((p) => this.toMovement(p));
  }

  // ================================================================
  // IMPLEMENTACIÓN PRIVADA: MODO PRODUCCIÓN (HTTP REAL)
  // ================================================================

  private async verifyMobilePaymentHttp(
    credentials: DecryptedCredentials,
    input: VerifyMobilePaymentInput,
    start: number
  ): Promise<VerificationResult> {
    const baseUrl = credentials.baseUrl || process.env.BDV_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'BDV: Falta configurar la URL de la API (baseUrl)',
      });
    }

    try {
      const response = await fetch(`${baseUrl}/pagomovil/verificar`, {
        method: 'POST',
        headers: this.buildHeaders(credentials),
        body: JSON.stringify({
          referenciaUltimos4: extractMobilePaymentReference(input.referenceLast4),
          referenciaCompleta: input.fullReference,
          bancoOrigen: input.originBankCode,
          telefonoOrigen: input.payerPhone,
          monto: input.amount,
          fecha: input.paymentDate.toISOString().slice(0, 10),
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        return this.handleHttpError(response.status, start);
      }

      const data = (await response.json()) as BdvRawMobilePaymentResponse;
      return this.mapBdvMobileResponse(data, start);
    } catch (err) {
      return this.handleNetworkError(err as Error, start);
    }
  }

  private async verifyTransferHttp(
    credentials: DecryptedCredentials,
    input: VerifyTransferInput,
    start: number
  ): Promise<VerificationResult> {
    const baseUrl = credentials.baseUrl || process.env.BDV_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'BDV: Falta configurar la URL de la API (baseUrl)',
      });
    }

    try {
      const response = await fetch(`${baseUrl}/transferencias/verificar`, {
        method: 'POST',
        headers: this.buildHeaders(credentials),
        body: JSON.stringify({
          referenciaUltimos6: extractTransferReference(input.referenceLast6),
          referenciaCompleta: input.fullReference,
          bancoOrigen: input.originBankCode,
          cedulaTitular: input.payerDocument,
          monto: input.amount,
          fecha: input.paymentDate.toISOString().slice(0, 10),
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        return this.handleHttpError(response.status, start);
      }

      const data = (await response.json()) as BdvRawTransferResponse;
      return this.mapBdvTransferResponse(data, start);
    } catch (err) {
      return this.handleNetworkError(err as Error, start);
    }
  }

  private async fetchMovementsHttp(
    credentials: DecryptedCredentials,
    input: FetchMovementsInput
  ): Promise<BankMovement[]> {
    const baseUrl = credentials.baseUrl || process.env.BDV_API_URL;
    if (!baseUrl) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_AUTHENTICATION_FAILED,
        message: 'BDV: Falta configurar baseUrl',
      });
    }

    const startIso = input.startDate.toISOString().slice(0, 10);
    const endIso = input.endDate.toISOString().slice(0, 10);

    const response = await fetch(
      `${baseUrl}/cuentas/movimientos?desde=${startIso}&hasta=${endIso}`,
      {
        method: 'GET',
        headers: this.buildHeaders(credentials),
        signal: AbortSignal.timeout(20000),
      }
    );

    if (!response.ok) {
      throw new BankIntegrationError({
        code: BankErrorCode.BANK_UNAVAILABLE,
        message: `BDV: Error al consultar movimientos (HTTP ${response.status})`,
      });
    }

    const data = (await response.json()) as BdvRawMovementsResponse;
    return (data.movimientos || []).map((m) => ({
      reference: m.referencia,
      referenceLast4: extractMobilePaymentReference(m.referencia),
      referenceLast6: extractTransferReference(m.referencia),
      originBankCode: m.bancoOrigen,
      originBankName: getBankName(m.bancoOrigen),
      payerPhone: m.telefono,
      payerDocument: m.cedula,
      amount: normalizeAmount(m.monto),
      currency: 'VES',
      channel: m.tipoMovimiento === 'PAGO_MOVIL' ? 'PAGO_MOVIL_P2P' : 'TRANSFER_SAME_BANK',
      movementDate: new Date(m.fecha),
      rawPayload: m as unknown as Record<string, unknown>,
    }));
  }

  // ----------------------------------------------------------------
  // Helpers de Mapeo y Red
  // ----------------------------------------------------------------

  private isSandbox(credentials: DecryptedCredentials): boolean {
    if (credentials.isSandbox === 'true' || credentials.sandbox === 'true') {
      return true;
    }
    if (process.env.BDV_SANDBOX_MODE === 'true') {
      return true;
    }
    // Si no tiene apiKey ni baseUrl, por seguridad entra en Sandbox
    return !credentials.apiKey && !credentials.baseUrl;
  }

  private buildHeaders(credentials: DecryptedCredentials): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'VerificadorPagosVE/1.0',
    };

    if (credentials.apiKey) {
      headers['X-API-KEY'] = credentials.apiKey;
    }
    if (credentials.token) {
      headers['Authorization'] = `Bearer ${credentials.token}`;
    }
    if (credentials.clientId) {
      headers['X-Client-Id'] = credentials.clientId;
    }

    return headers;
  }

  private mapBdvMobileResponse(
    data: BdvRawMobilePaymentResponse,
    start: number
  ): VerificationResult {
    if (data.codigoRespuesta === '00' && data.datosOperacion) {
      const op = data.datosOperacion;
      return {
        status: 'CONFIRMED',
        matchedMovement: {
          reference: op.referencia,
          referenceLast4: extractMobilePaymentReference(op.referencia),
          referenceLast6: extractTransferReference(op.referencia),
          originBankCode: op.bancoOrigen,
          originBankName: getBankName(op.bancoOrigen),
          payerPhone: op.telefonoOrigen,
          amount: normalizeAmount(op.monto),
          currency: op.moneda || 'VES',
          channel: 'PAGO_MOVIL_P2P',
          movementDate: new Date(op.fechaOperacion),
          rawPayload: data as unknown as Record<string, unknown>,
        },
        executionTimeMs: Date.now() - start,
        rawResponse: data as unknown as Record<string, unknown>,
      };
    }

    const errorCode = this.mapBdvErrorCode(data.codigoRespuesta);
    return {
      status: errorCode === BankErrorCode.PAYMENT_NOT_FOUND ? 'NOT_FOUND' : 'FAILED',
      errorCode,
      errorMessage: data.mensaje || `BDV error código ${data.codigoRespuesta}`,
      executionTimeMs: Date.now() - start,
      rawResponse: data as unknown as Record<string, unknown>,
    };
  }

  private mapBdvTransferResponse(
    data: BdvRawTransferResponse,
    start: number
  ): VerificationResult {
    if (data.codigoRespuesta === '00' && data.datosTransferencia) {
      const tr = data.datosTransferencia;
      return {
        status: 'CONFIRMED',
        matchedMovement: {
          reference: tr.referencia,
          referenceLast4: extractMobilePaymentReference(tr.referencia),
          referenceLast6: extractTransferReference(tr.referencia),
          originBankCode: tr.bancoOrigen,
          originBankName: getBankName(tr.bancoOrigen),
          payerDocument: tr.cedulaTitular,
          amount: normalizeAmount(tr.monto),
          currency: tr.moneda || 'VES',
          channel: 'TRANSFER_INTERBANK',
          movementDate: new Date(tr.fechaOperacion),
          rawPayload: data as unknown as Record<string, unknown>,
        },
        executionTimeMs: Date.now() - start,
        rawResponse: data as unknown as Record<string, unknown>,
      };
    }

    const errorCode = this.mapBdvErrorCode(data.codigoRespuesta);
    return {
      status: errorCode === BankErrorCode.PAYMENT_NOT_FOUND ? 'NOT_FOUND' : 'FAILED',
      errorCode,
      errorMessage: data.mensaje || `BDV error código ${data.codigoRespuesta}`,
      executionTimeMs: Date.now() - start,
      rawResponse: data as unknown as Record<string, unknown>,
    };
  }

  private mapBdvErrorCode(code: string): BankErrorCode {
    switch (code) {
      case '01':
        return BankErrorCode.PAYMENT_NOT_FOUND;
      case '02':
        return BankErrorCode.AMOUNT_MISMATCH;
      case '03':
        return BankErrorCode.DATE_OUT_OF_RANGE;
      case '04':
        return BankErrorCode.ORIGIN_BANK_MISMATCH;
      case '401':
      case '403':
        return BankErrorCode.BANK_AUTHENTICATION_FAILED;
      case '429':
        return BankErrorCode.BANK_RATE_LIMITED;
      case '503':
        return BankErrorCode.BANK_UNAVAILABLE;
      default:
        return BankErrorCode.UNKNOWN_BANK_ERROR;
    }
  }

  private handleHttpError(status: number, start: number): VerificationResult {
    let errorCode = BankErrorCode.UNKNOWN_BANK_ERROR;
    if (status === 401 || status === 403) errorCode = BankErrorCode.BANK_AUTHENTICATION_FAILED;
    else if (status === 404) errorCode = BankErrorCode.PAYMENT_NOT_FOUND;
    else if (status === 429) errorCode = BankErrorCode.BANK_RATE_LIMITED;
    else if (status >= 500) errorCode = BankErrorCode.BANK_UNAVAILABLE;

    return {
      status: 'FAILED',
      errorCode,
      errorMessage: `BDV HTTP error: ${status}`,
      executionTimeMs: Date.now() - start,
    };
  }

  private handleNetworkError(err: Error, start: number): VerificationResult {
    const isTimeout = err.name === 'TimeoutError' || err.message.includes('timeout');
    return {
      status: 'FAILED',
      errorCode: isTimeout ? BankErrorCode.BANK_TIMEOUT : BankErrorCode.BANK_UNAVAILABLE,
      errorMessage: err.message,
      executionTimeMs: Date.now() - start,
    };
  }

  private toMovement(p: BdvSandboxPayment): BankMovement {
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
        bdvMock: true,
        reference: p.reference,
      },
    };
  }

  private seedDefaultSandboxPayments(): void {
    const today = new Date();
    this.sandboxPayments = [
      {
        reference: '000012345678',
        originBankCode: '0134', // Banesco
        payerPhone: '04141234567',
        amount: '100.00',
        channel: 'PAGO_MOVIL_P2P',
        movementDate: today,
      },
      {
        reference: '000098765432',
        originBankCode: '0105', // Mercantil
        payerPhone: '04245556677',
        payerDocument: 'V-12345678',
        amount: '350.50',
        channel: 'TRANSFER_INTERBANK',
        movementDate: today,
      },
    ];
  }
}
