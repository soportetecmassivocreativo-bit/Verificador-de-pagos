export interface VenezuelanBank {
  code: string;
  name: string;
  shortName: string;
}

export const VENEZUELAN_BANKS: Record<string, VenezuelanBank> = {
  '0102': { code: '0102', name: 'Banco de Venezuela, S.A.', shortName: 'Banco de Venezuela' },
  '0104': { code: '0104', name: 'Venezolano de Crédito, S.A.', shortName: 'Venezolano de Crédito' },
  '0105': { code: '0105', name: 'Mercantil Banco Universal, C.A.', shortName: 'Mercantil' },
  '0108': { code: '0108', name: 'Banco Provincial, S.A.', shortName: 'Provincial' },
  '0114': { code: '0114', name: 'Bancaribe, C.A.', shortName: 'Bancaribe' },
  '0115': { code: '0115', name: 'Banco Exterior, C.A.', shortName: 'Exterior' },
  '0128': { code: '0128', name: 'Banco Caroní, C.A.', shortName: 'Caroní' },
  '0134': { code: '0134', name: 'Banesco Banco Universal, C.A.', shortName: 'Banesco' },
  '0137': { code: '0137', name: 'Banco Sofitasa, C.A.', shortName: 'Sofitasa' },
  '0138': { code: '0138', name: 'Banco Plaza, C.A.', shortName: 'Plaza' },
  '0151': { code: '0151', name: 'BFC Banco Fondo Común, C.A.', shortName: 'Fondo Común' },
  '0156': { code: '0156', name: '100% Banco, C.A.', shortName: '100% Banco' },
  '0157': { code: '0157', name: 'DelSur Banco Universal, C.A.', shortName: 'DelSur' },
  '0163': { code: '0163', name: 'Banco del Tesoro, C.A.', shortName: 'Tesoro' },
  '0166': { code: '0166', name: 'Banco Digital de los Trabajadores (BDT)', shortName: 'BDT' },
  '0168': { code: '0168', name: 'Bancrecer, S.A.', shortName: 'Bancrecer' },
  '0169': { code: '0169', name: 'Mi Banco, Banco Microfinanciero, C.A.', shortName: 'Mi Banco' },
  '0171': { code: '0171', name: 'Banco Activo, C.A.', shortName: 'Activo' },
  '0172': { code: '0172', name: 'Bancamiga Banco Universal, C.A.', shortName: 'Bancamiga' },
  '0174': { code: '0174', name: 'Banplus Banco Universal, C.A.', shortName: 'Banplus' },
  '0177': { code: '0177', name: 'Banco de la Fuerza Armada Nacional Bolivariana (BANFANB)', shortName: 'BANFANB' },
  '0191': { code: '0191', name: 'Banco Nacional de Crédito, C.A.', shortName: 'BNC' }
};

/**
 * Valida si un código de 4 dígitos corresponde a una institución bancaria de Venezuela.
 */
export function isValidBankCode(code: string): boolean {
  return typeof code === 'string' && /^\d{4}$/.test(code) && code in VENEZUELAN_BANKS;
}

/**
 * Obtiene el nombre del banco dado su código de 4 dígitos.
 */
export function getBankName(code: string): string {
  const bank = VENEZUELAN_BANKS[code];
  return bank ? bank.shortName : `Banco Desconocido (${code})`;
}
