import { Decimal } from 'decimal.js';

// Configuración de precisión monetaria
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

/**
 * Normaliza un monto monetario a formato decimal de 2 dígitos en string (ej. "120.50")
 */
export function normalizeAmount(amount: string | number | Decimal): string {
  try {
    const d = new Decimal(amount);
    if (d.isNegative()) {
      throw new Error('El monto no puede ser negativo');
    }
    return d.toFixed(2);
  } catch (error) {
    throw new Error(`Monto inválido (${amount}): ${(error as Error).message}`);
  }
}

/**
 * Compara dos montos con tolerancia configurada (en unidades monetarias absolutas).
 * Si tolerance es "0.00", deben ser exactamente iguales.
 */
export function isAmountMatching(
  received: string | number,
  expected: string | number,
  tolerance: string | number = '0.00'
): boolean {
  try {
    const dReceived = new Decimal(received);
    const dExpected = new Decimal(expected);
    const dTolerance = new Decimal(tolerance);

    const diff = dReceived.minus(dExpected).abs();
    return diff.lessThanOrEqualTo(dTolerance);
  } catch {
    return false;
  }
}

/**
 * Convierte un monto en USD a VES usando una tasa de cambio dada.
 */
export function convertUsdToVes(amountUsd: string | number, bcvRate: string | number): string {
  const dAmount = new Decimal(amountUsd);
  const dRate = new Decimal(bcvRate);
  return dAmount.times(dRate).toFixed(2);
}
