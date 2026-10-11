import { BankRegistry } from './registry.js';
import { MockBankAdapter } from './mock/mock-adapter.js';

/**
 * Crea y configura el BankRegistry con todos los adaptadores disponibles.
 *
 * En desarrollo (SANDBOX_MODE=true), usa MockBankAdapter para todos los bancos.
 * En producción, usa los adaptadores reales cuando estén disponibles.
 *
 * Cómo agregar un nuevo banco:
 * 1. Crear el adaptador en packages/banks/src/{codigo-banco}/{nombre-adapter}.ts
 * 2. Importarlo aquí
 * 3. Registrarlo con registry.register(new NuevoBancoAdapter())
 */
export function createBankRegistry(sandboxMode = false): BankRegistry {
  const registry = new BankRegistry();

  // En sandbox/mock mode, todos los bancos usan el MockBankAdapter vacío
  // que puede ser poblado con pagos de prueba desde los tests o el panel sandbox
  if (sandboxMode) {
    const mockBanks = [
      { code: '0102', name: 'Banco de Venezuela (Mock)' },
      { code: '0105', name: 'Mercantil (Mock)' },
      { code: '0134', name: 'Banesco (Mock)' },
      { code: '0191', name: 'BNC (Mock)' },
      { code: '0108', name: 'Provincial BBVA (Mock)' },
      { code: '0163', name: 'Banco del Tesoro (Mock)' },
      { code: '0166', name: 'BDT (Mock)' },
    ];

    for (const bank of mockBanks) {
      registry.register(new MockBankAdapter(bank.code, bank.name));
    }

    return registry;
  }

  // Modo producción: registrar adaptadores reales cuando estén disponibles
  // TODO: Cuando BdvAdapter esté implementado, reemplazar el mock:
  // import { BdvAdapter } from './bdv/bdv-adapter.js';
  // registry.register(new BdvAdapter());
  //
  // Por ahora, todos los bancos usan mock hasta que se integre la documentación oficial
  registry.register(new MockBankAdapter('0102', 'Banco de Venezuela'));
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
