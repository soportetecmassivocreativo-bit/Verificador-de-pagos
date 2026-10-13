/**
 * Tipos y contratos para Banco de Desarrollo del Pueblo Soberano - BDT (0166).
 */

export interface BdtRawMobileResponse {
  code: string; // "00" = Éxito, "01" = No encontrado, etc.
  message: string;
  payment?: {
    reference: string;
    source_bank: string;
    payer_phone: string;
    receiver_phone: string;
    amount: string;
    currency: string;
    operation_date: string;
  };
}

export interface BdtRawTransferResponse {
  code: string;
  message: string;
  transfer?: {
    reference: string;
    source_bank: string;
    identity_document: string;
    amount: string;
    currency: string;
    operation_date: string;
  };
}

export interface BdtRawC2PResponse {
  code: string;
  message: string;
  authorization_code?: string;
  reference?: string;
}
