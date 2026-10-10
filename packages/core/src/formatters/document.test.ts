import { describe, it, expect } from 'vitest';
import { normalizeVenezuelanDocument, maskDocument } from './document.js';

describe('normalizeVenezuelanDocument', () => {
  it('normaliza cédulas venezolanas estándar', () => {
    const res = normalizeVenezuelanDocument('V12345678');
    expect(res.type).toBe('V');
    expect(res.number).toBe('12345678');
    expect(res.formatted).toBe('V-12345678');
  });

  it('normaliza RIFs con puntos y guiones', () => {
    const res = normalizeVenezuelanDocument('J-12.345.678-9');
    expect(res.type).toBe('J');
    expect(res.number).toBe('123456789');
    expect(res.formatted).toBe('J-123456789');
  });

  it('normaliza minúsculas a mayúsculas', () => {
    const res = normalizeVenezuelanDocument('e84123456');
    expect(res.type).toBe('E');
    expect(res.formatted).toBe('E-84123456');
  });

  it('falla con tipo de documento no válido', () => {
    expect(() => normalizeVenezuelanDocument('X12345678')).toThrow(/Tipo de documento inválido/);
  });
});

describe('maskDocument', () => {
  it('enmascara los dígitos centrales de la cédula', () => {
    expect(maskDocument('V-12345678')).toBe('V-****5678');
  });
});
