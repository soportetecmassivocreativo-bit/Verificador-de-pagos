import { describe, it, expect } from 'vitest';
import { BankRegistry } from './bank-registry.js';
import type { BankAdapter } from '../interfaces/bank-adapter.js';

describe('BankRegistry', () => {
  const dummyAdapter = (code: string, name: string): BankAdapter => ({
    code,
    name,
    verifyMobilePayment: async () => ({ status: 'CONFIRMED', executionTimeMs: 1 }),
    verifyTransfer: async () => ({ status: 'CONFIRMED', executionTimeMs: 1 }),
    fetchMovements: async () => [],
    healthCheck: async () => ({
      isHealthy: true,
      bankCode: code,
      bankName: name,
      responseTimeMs: 1,
      timestamp: new Date()
    })
  });

  it('registra y resuelve adaptadores por código de banco', () => {
    const registry = new BankRegistry();
    const bdv = dummyAdapter('0102', 'Banco de Venezuela');
    registry.register(bdv);

    expect(registry.has('0102')).toBe(true);
    expect(registry.resolve('0102')).toBe(bdv);
  });

  it('arroja error explícito si se solicita un banco no registrado', () => {
    const registry = new BankRegistry();
    expect(() => registry.resolve('0199')).toThrow(/No hay adaptador registrado/);
  });

  it('lista todos los códigos y adaptadores registrados', () => {
    const registry = new BankRegistry();
    registry.registerAll([
      dummyAdapter('0102', 'BDV'),
      dummyAdapter('0105', 'Mercantil'),
      dummyAdapter('0134', 'Banesco')
    ]);

    expect(registry.listCodes()).toEqual(['0102', '0105', '0134']);
    expect(registry.listAdapters().length).toBe(3);
  });
});
