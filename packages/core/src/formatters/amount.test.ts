import { describe, it, expect } from 'vitest';
import { normalizeAmount, isAmountMatching, convertUsdToVes } from './amount.js';

describe('Amount Utilities', () => {
  it('normaliza montos a 2 decimales', () => {
    expect(normalizeAmount('150')).toBe('150.00');
    expect(normalizeAmount('150.5')).toBe('150.50');
    expect(normalizeAmount(150.555)).toBe('150.56'); // Redondeo HALF_UP
  });

  it('compara montos exactos', () => {
    expect(isAmountMatching('100.00', '100.00')).toBe(true);
    expect(isAmountMatching('100.00', '100.05')).toBe(false);
  });

  it('compara montos con tolerancia', () => {
    expect(isAmountMatching('100.00', '100.05', '0.10')).toBe(true);
    expect(isAmountMatching('100.00', '100.15', '0.10')).toBe(false);
  });

  it('convierte USD a VES con precisión decimal', () => {
    // 10 USD a 55.40 VES/USD = 554.00 VES
    expect(convertUsdToVes('10.00', '55.40')).toBe('554.00');
    expect(convertUsdToVes('15.50', '56.12')).toBe('869.86');
  });
});
