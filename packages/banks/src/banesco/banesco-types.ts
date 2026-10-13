/**
 * Tipos y contratos para Banesco Banco Universal (0134).
 */

export interface BanescoRawMobileResponse {
  status_code: string; // "00" = Éxito, "01" = No encontrado, etc.
  message: string;
  transaction?: {
    reference_number: string;
    origin_bank: string;
    payer_mobile_number: string;
    destination_mobile_number: string;
    amount: string;
    currency: string;
    trx_date: string;
  };
}

export interface BanescoRawTransferResponse {
  status_code: string;
  message: string;
  transfer?: {
    reference_number: string;
    origin_bank: string;
    id_number: string;
    amount: string;
    currency: string;
    trx_date: string;
  };
}

export interface BanescoRawC2PResponse {
  status_code: string;
  message: string;
  auth_number?: string;
  reference_number?: string;
}
