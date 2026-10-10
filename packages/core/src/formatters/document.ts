const VALID_DOC_TYPES = ['V', 'E', 'J', 'G', 'P'];

export interface ParsedDocument {
  type: 'V' | 'E' | 'J' | 'G' | 'P';
  number: string;
  formatted: string;
}

/**
 * Normaliza y valida una cédula o RIF venezolano (ej: "V12345678", "j-12345678-9", "v.12.345.678")
 * Devuelve formato canónico como "V-12345678" o "J-123456789".
 */
export function normalizeVenezuelanDocument(rawDoc: string): ParsedDocument {
  if (!rawDoc || typeof rawDoc !== 'string') {
    throw new Error('El documento de identidad no puede estar vacío');
  }

  const clean = rawDoc.toUpperCase().replace(/[\s.-]/g, '');

  if (clean.length < 5) {
    throw new Error(`Documento demasiado corto: ${rawDoc}`);
  }

  const type = clean.charAt(0);
  const number = clean.slice(1);

  if (!VALID_DOC_TYPES.includes(type)) {
    throw new Error(`Tipo de documento inválido (${type}). Debe iniciar con V, E, J, G o P.`);
  }

  if (!/^\d+$/.test(number)) {
    throw new Error(`El número de documento debe contener solo dígitos: ${rawDoc}`);
  }

  return {
    type: type as 'V' | 'E' | 'J' | 'G' | 'P',
    number,
    formatted: `${type}-${number}`
  };
}

/**
 * Enmascara un documento de identidad para logs y vistas protegidas.
 * Ej: "V-12345678" -> "V-****5678"
 */
export function maskDocument(rawDoc: string): string {
  try {
    const doc = normalizeVenezuelanDocument(rawDoc);
    if (doc.number.length <= 4) {
      return `${doc.type}-****`;
    }
    const visibleSuffix = doc.number.slice(-4);
    return `${doc.type}-****${visibleSuffix}`;
  } catch {
    return '***-****';
  }
}
