/**
 * Tipos y contratos para BBVA Provincial, S.A. (0108).
 */

export interface ProvincialRawMobileResponse {
  responseCode: string; // "00" = Éxito, "01" = No encontrado, etc.
  responseMessage: string;
  data?: {
    referenceNumber: string;
    originBank: string;
    payerPhone: string;
    beneficiaryPhone: string;
    amount: string;
    currency: string;
    transactionDate: string;
  };
}

export interface ProvincialRawTransferResponse {
  responseCode: string;
  responseMessage: string;
  data?: {
    referenceNumber: string;
    originBank: string;
    idNumber: string;
    amount: string;
    currency: string;
    transactionDate: string;
  };
}

export interface ProvincialRawC2PResponse {
  responseCode: string;
  responseMessage: string;
  authCode?: string;
  referenceNumber?: string;
}
