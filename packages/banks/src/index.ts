import { BankRegistry } from './registry.js';
import { MockBankAdapter } from './mock/mock-adapter.js';
import { BdvAdapter } from './bdv/bdv-adapter.js';
import { MercantilAdapter } from './mercantil/mercantil-adapter.js';

export function createBankRegistry(sandboxMode = false): BankRegistry {
  const registry = new BankRegistry();

  if (sandboxMode) {
    const mockBanks = [
      new BdvAdapter(),
      new MercantilAdapter(),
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

  // Bancos oficiales activos
  registry.register(new BdvAdapter());
  registry.register(new MercantilAdapter());

  // Bancos restantes preparados como mocks/stubs
  registry.register(new MockBankAdapter('0134', 'Banesco'));
  registry.register(new MockBankAdapter('0191', 'BNC'));
  registry.register(new MockBankAdapter('0108', 'Provincial BBVA'));
  registry.register(new MockBankAdapter('0163', 'Banco del Tesoro'));
  registry.register(new MockBankAdapter('0166', 'BDT'));

  return registry;
}

export { BankRegistry, MockBankAdapter };
export { BdvAdapter } from './bdv/bdv-adapter.js';
export { MercantilAdapter } from './mercantil/mercantil-adapter.js';
export * from './bdv/bdv-types.js';
export * from './mercantil/mercantil-types.js';
