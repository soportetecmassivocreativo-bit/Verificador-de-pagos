/**
 * Tipos y contratos para la integración con Banco de Venezuela (BDV - 0102).
 */

export interface BdvConfig {
  baseUrl?: string;
  apiKey?: string;
  clientId?: string;
  clientSecret?: string;
  isSandbox?: boolean;
  outboundProxyUrl?: string;
  timeoutMs?: number;
}

export interface BdvRawMobilePaymentResponse {
  codigoRespuesta: string; // "00" = Éxito, "01" = No encontrado, "02" = Monto no coincide, etc.
  mensaje: string;
  datosOperacion?: {
    referencia: string;
    bancoOrigen: string;
    telefonoOrigen: string;
    monto: string;
    moneda: string;
    fechaOperacion: string;
    concepto?: string;
  };
}

export interface BdvRawTransferResponse {
  codigoRespuesta: string;
  mensaje: string;
  datosTransferencia?: {
    referencia: string;
    bancoOrigen: string;
    cedulaTitular: string;
    monto: string;
    moneda: string;
    fechaOperacion: string;
    concepto?: string;
  };
}

export interface BdvRawMovementItem {
  referencia: string;
  tipoMovimiento: 'PAGO_MOVIL' | 'TRANSFERENCIA' | 'DEBITO' | 'OTRO';
  bancoOrigen: string;
  telefono?: string;
  cedula?: string;
  monto: string;
  fecha: string;
  descripcion?: string;
}

export interface BdvRawMovementsResponse {
  codigoRespuesta: string;
  mensaje: string;
  movimientos: BdvRawMovementItem[];
}
