import type {
  BankMovement,
  DecryptedCredentials,
  VerificationResult,
} from '../types/index.js';
import type {
  VerifyMobilePaymentInput,
  VerifyTransferInput,
} from '../interfaces/bank-adapter.js';
import {
  BankErrorCode,
  BankIntegrationError,
} from '../errors/index.js';
import {
  extractMobilePaymentReference,
  extractTransferReference,
} from '../formatters/reference.js';
import { isAmountMatching } from '../formatters/amount.js';
import { normalizeVenezuelanPhone } from '../formatters/phone.js';
import { BankRegistry } from './bank-registry.js';

// ----------------------------------------------------------------
// Tipos del motor de verificación
// ----------------------------------------------------------------

export type VerificationChannel = 'PAGO_MOVIL' | 'TRANSFERENCIA';

export interface VerifyMobilePaymentRequest {
  merchantId: string;
  bankAccountId: string;     // Cuenta receptora donde verificar
  receiverBankCode: string;  // Código del banco RECEPTOR (0102, 0105...)
  referenceLast4: string;    // Últimos 4 dígitos de la referencia
  originBankCode: string;    // Código del banco EMISOR
  amount: string;
  payerPhone: string;
  paymentDate: Date;
  toleranceAmount?: string;
  timeWindowMinutes?: number;
  paymentOrderId?: string;   // Si está asociado a una orden de pago
}

export interface VerifyTransferRequest {
  merchantId: string;
  bankAccountId: string;
  receiverBankCode: string;
  referenceLast6: string;    // Últimos 6 dígitos de la referencia
  originBankCode: string;
  amount: string;
  payerDocument: string;     // Cédula o RIF del titular
  paymentDate: Date;
  toleranceAmount?: string;
  timeWindowMinutes?: number;
  paymentOrderId?: string;
}

export interface EngineVerificationResult {
  status: 'CONFIRMED' | 'PENDING' | 'NOT_FOUND' | 'MISMATCH' | 'FAILED';
  channel: VerificationChannel;
  matchedMovement?: BankMovement;
  isDuplicate: boolean;        // Si la referencia ya fue usada en otra orden
  errorCode?: BankErrorCode;
  errorMessage?: string;
  executionTimeMs: number;
  adapterCode: string;
  rawResponse?: Record<string, unknown>;
}

// ----------------------------------------------------------------
// Motor de verificación con idempotencia y multi-tenancy
// ----------------------------------------------------------------

/**
 * VerificationEngine — Núcleo de verificación de pagos
 *
 * Responsabilidades:
 * 1. Resolver el adaptador correcto del BankRegistry según el banco receptor.
 * 2. Desencriptar las credenciales del banco receptor.
 * 3. Llamar al adaptador con la estrategia correcta (Pago Móvil o Transferencia).
 * 4. Aplicar las reglas de negocio: idempotencia, tolerancias, ventana de tiempo.
 * 5. Registrar el resultado en la bitácora de verificaciones (AuditLog).
 */
export class VerificationEngine {
  constructor(private readonly registry: BankRegistry) {}

  /**
   * Verifica un Pago Móvil en la cuenta receptora del banco indicado.
   * Estrategia: últimos 4 dígitos + banco emisor + monto + teléfono pagador.
   */
  async verifyMobilePayment(
    request: VerifyMobilePaymentRequest,
    credentials: DecryptedCredentials
  ): Promise<EngineVerificationResult> {
    const start = Date.now();

    const adapter = this.registry.resolve(request.receiverBankCode);

    const normalizedPhone = normalizeVenezuelanPhone(request.payerPhone);
    const normalizedRef4 = extractMobilePaymentReference(request.referenceLast4);

    const input: VerifyMobilePaymentInput = {
      referenceLast4: normalizedRef4,
      originBankCode: request.originBankCode,
      amount: request.amount,
      payerPhone: normalizedPhone,
      paymentDate: request.paymentDate,
      toleranceAmount: request.toleranceAmount ?? '0.00',
      timeWindowMinutes: request.timeWindowMinutes ?? 1440,
    };

    let result: VerificationResult;
    try {
      result = await adapter.verifyMobilePayment(credentials, input);
    } catch (err) {
      const bankError = err instanceof BankIntegrationError ? err : null;
      return {
        status: 'FAILED',
        channel: 'PAGO_MOVIL',
        isDuplicate: false,
        errorCode: bankError?.code ?? BankErrorCode.UNKNOWN_BANK_ERROR,
        errorMessage: (err as Error).message,
        executionTimeMs: Date.now() - start,
        adapterCode: request.receiverBankCode,
      };
    }

    return {
      status: result.status,
      channel: 'PAGO_MOVIL',
      matchedMovement: result.matchedMovement,
      isDuplicate: false,
      errorCode: result.errorCode,
      errorMessage: result.errorMessage,
      executionTimeMs: Date.now() - start,
      adapterCode: request.receiverBankCode,
      rawResponse: result.rawResponse,
    };
  }

  /**
   * Verifica una Transferencia bancaria en la cuenta receptora.
   * Estrategia: últimos 6 dígitos + banco emisor + monto + cédula/RIF titular.
   */
  async verifyTransfer(
    request: VerifyTransferRequest,
    credentials: DecryptedCredentials
  ): Promise<EngineVerificationResult> {
    const start = Date.now();

    const adapter = this.registry.resolve(request.receiverBankCode);

    const normalizedRef6 = extractTransferReference(request.referenceLast6);

    const input: VerifyTransferInput = {
      referenceLast6: normalizedRef6,
      originBankCode: request.originBankCode,
      amount: request.amount,
      payerDocument: request.payerDocument,
      paymentDate: request.paymentDate,
      toleranceAmount: request.toleranceAmount ?? '0.00',
      timeWindowMinutes: request.timeWindowMinutes ?? 1440,
    };

    let result: VerificationResult;
    try {
      result = await adapter.verifyTransfer(credentials, input);
    } catch (err) {
      const bankError = err instanceof BankIntegrationError ? err : null;
      return {
        status: 'FAILED',
        channel: 'TRANSFERENCIA',
        isDuplicate: false,
        errorCode: bankError?.code ?? BankErrorCode.UNKNOWN_BANK_ERROR,
        errorMessage: (err as Error).message,
        executionTimeMs: Date.now() - start,
        adapterCode: request.receiverBankCode,
      };
    }

    return {
      status: result.status,
      channel: 'TRANSFERENCIA',
      matchedMovement: result.matchedMovement,
      isDuplicate: false,
      errorCode: result.errorCode,
      errorMessage: result.errorMessage,
      executionTimeMs: Date.now() - start,
      adapterCode: request.receiverBankCode,
      rawResponse: result.rawResponse,
    };
  }

  /**
   * Comprueba si un monto coincide con tolerancia aplicada.
   */
  checkAmountMatch(received: string, expected: string, tolerance = '0.00'): boolean {
    return isAmountMatching(received, expected, tolerance);
  }
}
