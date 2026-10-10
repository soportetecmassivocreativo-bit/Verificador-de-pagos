const VALID_MOBILE_PREFIXES = ['0414', '0424', '0412', '0416', '0426'];

/**
 * Normaliza cualquier formato de teléfono celular venezolano a 11 dígitos estándar (ej: "04141234567")
 */
export function normalizeVenezuelanPhone(rawPhone: string): string {
  if (!rawPhone) {
    throw new Error('El número de teléfono no puede estar vacío');
  }

  // Eliminar espacios, guiones, paréntesis y signos
  let clean = rawPhone.replace(/\D/g, '');

  // Manejar prefijos internacionales +58 o 58
  if (clean.startsWith('58') && clean.length === 12) {
    clean = '0' + clean.slice(2);
  }

  // Manejar formato de 10 dígitos sin el cero inicial (ej: 4141234567)
  if (clean.length === 10 && clean.startsWith('4')) {
    clean = '0' + clean;
  }

  if (clean.length !== 11) {
    throw new Error(`Número de teléfono inválido (${rawPhone}). Debe contener 11 dígitos.`);
  }

  const prefix = clean.slice(0, 4);
  if (!VALID_MOBILE_PREFIXES.includes(prefix)) {
    throw new Error(`Código de operadora inválido (${prefix}). Debe ser 0414, 0424, 0412, 0416 o 0426.`);
  }

  return clean;
}

/**
 * Enmascara un número telefónico para protección de privacidad en logs y vistas públicas.
 * Ej: "04141234567" -> "0414***4567"
 */
export function maskPhone(phone: string): string {
  try {
    const normalized = normalizeVenezuelanPhone(phone);
    return `${normalized.slice(0, 4)}***${normalized.slice(-4)}`;
  } catch {
    return '***-***-****';
  }
}
