import { BankRegistry } from './registry.js';
import { MockBankAdapter } from './mock/mock-adapter.js';
import { BdvAdapter } from './bdv/bdv-adapter.js';
import { MercantilAdapter } from './mercantil/mercantil-adapter.js';
import { BanescoAdapter } from './banesco/banesco-adapter.js';
import { BncAdapter } from './bnc/bnc-adapter.js';
import { ProvincialAdapter } from './provincial/provincial-adapter.js';
import { TesoroAdapter } from './tesoro/tesoro-adapter.js';
import { BdtAdapter } from './bdt/bdt-adapter.js';

export function createBankRegistry(): BankRegistry {
  const registry = new BankRegistry();

  const realAdapters = [
    new BdvAdapter(),
    new MercantilAdapter(),
    new BanescoAdapter(),
    new BncAdapter(),
    new ProvincialAdapter(),
    new TesoroAdapter(),
    new BdtAdapter(),
  ];

  for (const bank of realAdapters) {
    registry.register(bank);
  }

  return registry;
}

export { BankRegistry, MockBankAdapter };
export { BdvAdapter } from './bdv/bdv-adapter.js';
export { MercantilAdapter } from './mercantil/mercantil-adapter.js';
export { BanescoAdapter } from './banesco/banesco-adapter.js';
export { BncAdapter } from './bnc/bnc-adapter.js';
export { ProvincialAdapter } from './provincial/provincial-adapter.js';
export { TesoroAdapter } from './tesoro/tesoro-adapter.js';
export { BdtAdapter } from './bdt/bdt-adapter.js';
export * from './bdv/bdv-types.js';
export * from './mercantil/mercantil-types.js';
export * from './banesco/banesco-types.js';
export * from './bnc/bnc-types.js';
export * from './provincial/provincial-types.js';
export * from './tesoro/tesoro-types.js';
export * from './bdt/bdt-types.js';
