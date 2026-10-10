import { describe, it, expect } from 'vitest';
import {
  cleanReference,
  extractMobilePaymentReference,
  extractTransferReference,
  matchReferenceLastN
} from './reference.js';

describe('Formatters de Referencia', () => {
  it('limpia referencias con espacios y caracteres especiales', () => {
    expect(cleanReference(' 0012-3456 ')).toBe('00123456');
  });

  it('extrae exactamente los últimos 4 dígitos para Pago Móvil', () => {
    expect(extractMobilePaymentReference('000987654321')).toBe('4321');
    expect(extractMobilePaymentReference('1234')).toBe('1234');
    expect(extractMobilePaymentReference('42')).toBe('0042');
  });

  it('extrae exactamente los últimos 6 dígitos para Transferencia', () => {
    expect(extractTransferReference('000987654321')).toBe('654321');
    expect(extractTransferReference('654321')).toBe('654321');
    expect(extractTransferReference('321')).toBe('000321');
  });

  it('compara coincidencia de últimos N dígitos correctamente', () => {
    // Pago móvil (4 dígitos)
    expect(matchReferenceLastN('0001234', '1234', 4)).toBe(true);
    expect(matchReferenceLastN('9991234', '8881234', 4)).toBe(true);
    expect(matchReferenceLastN('9991234', '9991235', 4)).toBe(false);

    // Transferencia (6 dígitos)
    expect(matchReferenceLastN('00123456', '123456', 6)).toBe(true);
    expect(matchReferenceLastN('99123456', '88123456', 6)).toBe(true);
    expect(matchReferenceLastN('99123456', '99123457', 6)).toBe(false);
  });
});
