/**
 * Tipos y contratos para Banco Nacional de Crédito - BNC (0191).
 */

export interface BncRawMobileResponse {
  codigo: string; // "00" = Éxito, "01" = No encontrado, etc.
  descripcion: string;
  transaccion?: {
    referencia: string;
    banco_origen: string;
    telefono_pagador: string;
    telefono_receptor: string;
    monto: string;
    moneda: string;
    fecha: string;
  };
}

export interface BncRawTransferResponse {
  codigo: string;
  descripcion: string;
  transferencia?: {
    referencia: string;
    banco_origen: string;
    cedula: string;
    monto: string;
    moneda: string;
    fecha: string;
  };
}

export interface BncRawC2PResponse {
  codigo: string;
  descripcion: string;
  numero_autorizacion?: string;
  referencia?: string;
}
