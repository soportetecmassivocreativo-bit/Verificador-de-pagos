import {
  BankMovement,
  VerificationResult,
  HealthStatus,
  DecryptedCredentials,
  PaymentChannel
} from '../types/index.js';

export interface VerifyMobilePaymentInput {
  referenceLast4: string; // Últimos 4 dígitos obligatorios
  fullReference?: string;  // Opcional si el cliente la proporcionó completa
  originBankCode: string; // 4 dígitos (0102, 0105, 0134...)
  amount: string;         // Decimal en string (ej. "150.50")
  payerPhone: string;     // Teléfono del pagador (ej. "04141234567")
  paymentDate: Date;
  toleranceAmount?: string;
  timeWindowMinutes?: number;
}

export interface VerifyTransferInput {
  referenceLast6: string; // Últimos 6 dígitos obligatorios
  fullReference?: string;
  originBankCode: string; // 4 dígitos
  amount: string;
  payerDocument: string;  // Cédula o RIF del titular (ej. "V-12345678", "J-123456789")
  paymentDate: Date;
  toleranceAmount?: string;
  timeWindowMinutes?: number;
}

export interface FetchMovementsInput {
  startDate: Date;
  endDate: Date;
  accountNumber?: string;
  channel?: PaymentChannel;
}

export interface C2PChargeInput {
  originBankCode: string;
  payerPhone: string;
  payerDocument: string;
  otp: string; // Clave de pago móvil temporal de 6 a 8 dígitos provista por el pagador
  amount: string;
  concept?: string;
}

export interface C2PChargeResult {
  isSuccessful: boolean;
  reference?: string;
  rawResponse: Record<string, unknown>;
  errorCode?: string;
  errorMessage?: string;
}

export interface BankAdapter {
  readonly code: string; // "0102", "0105", ...
  readonly name: string;
  
  /**
   * Verifica un pago móvil recibido usando últimos 4 dígitos, banco origen, monto y teléfono pagador.
   */
  verifyMobilePayment(
    credentials: DecryptedCredentials,
    input: VerifyMobilePaymentInput
  ): Promise<VerificationResult>;

  /**
   * Verifica una transferencia recibida usando últimos 6 dígitos, banco origen, monto y cédula/RIF.
   */
  verifyTransfer(
    credentials: DecryptedCredentials,
    input: VerifyTransferInput
  ): Promise<VerificationResult>;

  /**
   * Consulta el extracto de movimientos de la cuenta receptora en el banco.
   */
  fetchMovements(
    credentials: DecryptedCredentials,
    input: FetchMovementsInput
  ): Promise<BankMovement[]>;

  /**
   * Solicita un cobro C2P (débito inmediato autorizado por OTP del cliente).
   */
  requestC2PCharge?(
    credentials: DecryptedCredentials,
    input: C2PChargeInput
  ): Promise<C2PChargeResult>;

  /**
   * Comprueba la conectividad y estado de salud de la API bancaria.
   */
  healthCheck(credentials?: DecryptedCredentials): Promise<HealthStatus>;
}
