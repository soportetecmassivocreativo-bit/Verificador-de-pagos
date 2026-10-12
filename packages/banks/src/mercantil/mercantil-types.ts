/**
 * Tipos y contratos para Banco Mercantil (0105).
 */

export interface MercantilConfig {
  baseUrl?: string;
  merchantId?: string;
  apiKey?: string;
  isSandbox?: boolean;
}

export interface MercantilRawMobileResponse {
  status_code: string; // "00" = Éxito, "01" = No encontrado, etc.
  message: string;
  transaction?: {
    reference_number: string;
    origin_bank: string;
    destination_mobile_number: string;
    payer_mobile_number: string;
    amount: string;
    currency: string;
    trx_date: string;
  };
}

export interface MercantilRawTransferResponse {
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

export interface MercantilRawC2PResponse {
  status_code: string;
  message: string;
  auth_number?: string;
  reference_number?: string;
}
