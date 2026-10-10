/**
 * Limpia y normaliza una referencia bancaria eliminando caracteres especiales y espacios.
 */
export function cleanReference(rawReference: string): string {
  if (!rawReference || typeof rawReference !== 'string') {
    throw new Error('La referencia bancaria no puede estar vacía');
  }

  // Elimina cualquier caracter no numérico o alfanumérico según corresponda
  const cleaned = rawReference.trim().replace(/[\s\-_]/g, '');

  if (cleaned.length === 0) {
    throw new Error('La referencia bancaria está vacía tras normalizarla');
  }

  return cleaned;
}

/**
 * Extrae los últimos N dígitos numéricos de una referencia bancaria.
 * Si la referencia tiene menos dígitos que N, la rellena con ceros a la izquierda.
 */
export function extractLastNDigits(rawReference: string, n: number): string {
  const digitsOnly = rawReference.replace(/\D/g, '');

  if (digitsOnly.length === 0) {
    throw new Error(`La referencia ${rawReference} no contiene dígitos numéricos válidos`);
  }

  if (digitsOnly.length < n) {
    return digitsOnly.padStart(n, '0');
  }

  return digitsOnly.slice(-n);
}

/**
 * Extrae los últimos 4 dígitos para validación de Pago Móvil.
 */
export function extractMobilePaymentReference(rawReference: string): string {
  return extractLastNDigits(rawReference, 4);
}

/**
 * Extrae los últimos 6 dígitos para validación de Transferencias Bancarias.
 */
export function extractTransferReference(rawReference: string): string {
  return extractLastNDigits(rawReference, 6);
}

/**
 * Compara dos referencias verificando coincidencia en sus últimos N dígitos.
 */
export function matchReferenceLastN(refA: string, refB: string, n: number): boolean {
  try {
    const lastA = extractLastNDigits(refA, n);
    const lastB = extractLastNDigits(refB, n);
    return lastA === lastB;
  } catch {
    return false;
  }
}
