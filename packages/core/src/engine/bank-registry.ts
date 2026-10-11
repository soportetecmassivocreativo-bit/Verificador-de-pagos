import type { BankAdapter } from '../interfaces/bank-adapter.js';

/**
 * Registro central de adaptadores bancarios.
 * Resuelve el adaptador correcto dado el código de banco receptor (4 dígitos).
 * El sistema completo depende de este registro para ser extensible sin modificar el núcleo.
 */
export class BankRegistry {
  private readonly adapters = new Map<string, BankAdapter>();

  /**
   * Registra un adaptador bancario.
   * Si ya existe un adaptador para ese código, lo reemplaza.
   */
  register(adapter: BankAdapter): this {
    this.adapters.set(adapter.code, adapter);
    return this;
  }

  /**
   * Registra múltiples adaptadores de una sola vez.
   */
  registerAll(adapters: BankAdapter[]): this {
    for (const adapter of adapters) {
      this.register(adapter);
    }
    return this;
  }

  /**
   * Resuelve el adaptador para un código de banco receptor dado.
   * Lanza un error claro si el banco no está registrado.
   */
  resolve(bankCode: string): BankAdapter {
    const adapter = this.adapters.get(bankCode);
    if (!adapter) {
      const available = Array.from(this.adapters.keys()).join(', ');
      throw new Error(
        `No hay adaptador registrado para el banco receptor con código ${bankCode}. ` +
        `Adaptadores disponibles: [${available || 'ninguno'}]. ` +
        `Agrega el adaptador al registro antes de realizar consultas.`
      );
    }
    return adapter;
  }

  /**
   * Verifica si existe un adaptador registrado para el código dado.
   */
  has(bankCode: string): boolean {
    return this.adapters.has(bankCode);
  }

  /**
   * Retorna la lista de todos los códigos de banco registrados.
   */
  listCodes(): string[] {
    return Array.from(this.adapters.keys());
  }

  /**
   * Retorna todos los adaptadores registrados.
   */
  listAdapters(): BankAdapter[] {
    return Array.from(this.adapters.values());
  }
}

// Instancia singleton por defecto
export const defaultBankRegistry = new BankRegistry();
