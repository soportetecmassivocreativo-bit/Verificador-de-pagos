export enum BankErrorCode {
  PAYMENT_NOT_FOUND = 'PAYMENT_NOT_FOUND',
  AMOUNT_MISMATCH = 'AMOUNT_MISMATCH',
  ORIGIN_BANK_MISMATCH = 'ORIGIN_BANK_MISMATCH',
  DATE_OUT_OF_RANGE = 'DATE_OUT_OF_RANGE',
  DUPLICATE_PAYMENT_ALREADY_USED = 'DUPLICATE_PAYMENT_ALREADY_USED',
  PAYER_DATA_MISMATCH = 'PAYER_DATA_MISMATCH',
  C2P_INVALID_OTP = 'C2P_INVALID_OTP',
  C2P_EXPIRED_OTP = 'C2P_EXPIRED_OTP',
  C2P_INSUFFICIENT_FUNDS = 'C2P_INSUFFICIENT_FUNDS',
  BANK_AUTHENTICATION_FAILED = 'BANK_AUTHENTICATION_FAILED',
  BANK_UNAVAILABLE = 'BANK_UNAVAILABLE',
  BANK_TIMEOUT = 'BANK_TIMEOUT',
  BANK_RATE_LIMITED = 'BANK_RATE_LIMITED',
  IP_NOT_WHITELISTED = 'IP_NOT_WHITELISTED',
  MALFORMED_BANK_RESPONSE = 'MALFORMED_BANK_RESPONSE',
  UNKNOWN_BANK_ERROR = 'UNKNOWN_BANK_ERROR'
}

export class BankIntegrationError extends Error {
  public readonly code: BankErrorCode;
  public readonly isRetryable: boolean;
  public readonly bankRawCode?: string;
  public readonly details?: unknown;

  constructor(params: {
    code: BankErrorCode;
    message: string;
    isRetryable?: boolean;
    bankRawCode?: string;
    details?: unknown;
  }) {
    super(params.message);
    this.name = 'BankIntegrationError';
    this.code = params.code;
    this.bankRawCode = params.bankRawCode;
    this.details = params.details;

    // Determinamos si es reintentable según el tipo de error si no se especifica
    if (params.isRetryable !== undefined) {
      this.isRetryable = params.isRetryable;
    } else {
      this.isRetryable = [
        BankErrorCode.BANK_TIMEOUT,
        BankErrorCode.BANK_UNAVAILABLE,
        BankErrorCode.BANK_RATE_LIMITED,
        BankErrorCode.PAYMENT_NOT_FOUND,
        BankErrorCode.UNKNOWN_BANK_ERROR
      ].includes(params.code);
    }

    Object.setPrototypeOf(this, BankIntegrationError.prototype);
  }
}
