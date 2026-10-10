import { describe, it, expect } from 'vitest';
import { normalizeVenezuelanPhone, maskPhone } from './phone.js';

describe('normalizeVenezuelanPhone', () => {
  it('normaliza números estándar de 11 dígitos', () => {
    expect(normalizeVenezuelanPhone('04141234567')).toBe('04141234567');
    expect(normalizeVenezuelanPhone('04249876543')).toBe('04249876543');
    expect(normalizeVenezuelanPhone('04125554433')).toBe('04125554433');
  });

  it('normaliza números con prefijo internacional +58', () => {
    expect(normalizeVenezuelanPhone('+584141234567')).toBe('04141234567');
    expect(normalizeVenezuelanPhone('584129998877')).toBe('04129998877');
  });

  it('normaliza números con espacios y guiones', () => {
    expect(normalizeVenezuelanPhone('0414-123-4567')).toBe('04141234567');
    expect(normalizeVenezuelanPhone(' (0416) 123 4567 ')).toBe('04161234567');
  });

  it('normaliza números de 10 dígitos sin el cero inicial', () => {
    expect(normalizeVenezuelanPhone('4141234567')).toBe('04141234567');
  });

  it('arroja error para operadoras no válidas', () => {
    expect(() => normalizeVenezuelanPhone('04991234567')).toThrow(/Código de operadora inválido/);
  });

  it('arroja error si la longitud es incorrecta', () => {
    expect(() => normalizeVenezuelanPhone('041412')).toThrow(/Debe contener 11 dígitos/);
  });
});

describe('maskPhone', () => {
  it('enmascara correctamente el teléfono para privacidad', () => {
    expect(maskPhone('04141234567')).toBe('0414***4567');
  });
});
