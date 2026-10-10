import { BankErrorCode } from '../errors/index.js';

export type PaymentChannel =
  | 'PAGO_MOVIL_P2P'
  | 'PAGO_MOVIL_C2P'
  | 'TRANSFER_SAME_BANK'
  | 'TRANSFER_INTERBANK'
  | 'UNKNOWN';

export type VerificationResultStatus =
  | 'CONFIRMED'
  | 'PENDING'
  | 'NOT_FOUND'
  | 'MISMATCH'
  | 'FAILED';

export interface BankMovement {
  id?: string;
  reference: string;
  referenceLast4: string;
  referenceLast6: string;
  originBankCode: string;
  originBankName?: string;
  payerPhone?: string;
  payerDocument?: string;
  amount: string; // Representación exacta en string de Decimal
  currency: string;
  channel: PaymentChannel;
  movementDate: Date;
  rawPayload: Record<string, unknown>;
}

export interface VerificationResult {
  status: VerificationResultStatus;
  matchedMovement?: BankMovement;
  errorCode?: BankErrorCode;
  errorMessage?: string;
  executionTimeMs: number;
  rawResponse?: Record<string, unknown>;
}

export interface HealthStatus {
  isHealthy: boolean;
  bankCode: string;
  bankName: string;
  responseTimeMs: number;
  message?: string;
  timestamp: Date;
}

export interface DecryptedCredentials {
  [key: string]: string;
}

export interface BcvRateInfo {
  rate: number;
  currency: string;
  fetchedAt: Date;
  source: string;
}
