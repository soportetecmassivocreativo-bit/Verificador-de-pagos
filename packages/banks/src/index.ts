import { BankRegistry } from './registry.js';
import { MockBankAdapter } from './mock/mock-adapter.js';
import { BdvAdapter } from './bdv/bdv-adapter.js';

/**
 * Crea y configura el BankRegistry con todos los adaptadores disponibles.
 *
 * Registra Banco de Venezuela (0102) con BdvAdapter (con soporte dual de sandbox y producción HTTP).
 * Para los demás bancos, se inicializan con MockBankAdapter hasta completar su fase respectiva.
 */
export function createBankRegistry(sandboxMode = false): BankRegistry {
  const registry = new BankRegistry();

  if (sandboxMode) {
    const mockBanks = [
      new BdvAdapter(), // BdvAdapter ya incluye soporte sandbox nativo
      new MockBankAdapter('0105', 'Mercantil (Mock)'),
      new MockBankAdapter('0134', 'Banesco (Mock)'),
      new MockBankAdapter('0191', 'BNC (Mock)'),
      new MockBankAdapter('0108', 'Provincial BBVA (Mock)'),
      new MockBankAdapter('0163', 'Banco del Tesoro (Mock)'),
      new MockBankAdapter('0166', 'BDT (Mock)'),
    ];

    for (const bank of mockBanks) {
      registry.register(bank);
    }

    return registry;
  }

  // Banco de Venezuela (0102) activo
  registry.register(new BdvAdapter());

  // Bancos restantes preparados como stubs/mocks listos para sus fases
  registry.register(new MockBankAdapter('0105', 'Mercantil'));
  registry.register(new MockBankAdapter('0134', 'Banesco'));
  registry.register(new MockBankAdapter('0191', 'BNC'));
  registry.register(new MockBankAdapter('0108', 'Provincial BBVA'));
  registry.register(new MockBankAdapter('0163', 'Banco del Tesoro'));
  registry.register(new MockBankAdapter('0166', 'BDT'));

  return registry;
}

// Exportaciones
export { BankRegistry, MockBankAdapter };
export { BdvAdapter } from './bdv/bdv-adapter.js';
export * from './bdv/bdv-types.js';
