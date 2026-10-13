/**
 * Tipos y contratos para Banco del Tesoro, C.A. (0163).
 */

export interface TesoroRawMobileResponse {
  resultado: string; // "00" = Éxito, "01" = No encontrado, etc.
  mensaje: string;
  pago?: {
    referencia: string;
    banco_origen: string;
    telefono_emisor: string;
    telefono_receptor: string;
    monto: string;
    moneda: string;
    fecha_operacion: string;
  };
}

export interface TesoroRawTransferResponse {
  resultado: string;
  mensaje: string;
  transferencia?: {
    referencia: string;
    banco_origen: string;
    cedula_rif: string;
    monto: string;
    moneda: string;
    fecha_operacion: string;
  };
}

export interface TesoroRawC2PResponse {
  resultado: string;
  mensaje: string;
  cod_autorizacion?: string;
  referencia?: string;
}
