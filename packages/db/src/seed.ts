import { prisma } from './index.js';

async function main() {
  console.log('Iniciando carga de datos semilla (seed)...');

  // 1. Crear comercio de demostración
  const merchant = await prisma.merchant.upsert({
    where: { rif: 'J-12345678-0' },
    update: {
      name: 'Verificador de Pagos y Operaciones C.A.',
      webhookUrl: 'https://verificador-pagos-operaciones.com/api/v1/webhooks/demo',
    },
    create: {
      rif: 'J-12345678-0',
      name: 'Verificador de Pagos y Operaciones C.A.',
      webhookUrl: 'https://verificador-pagos-operaciones.com/api/v1/webhooks/demo',
      webhookSecret: 'whsec_demo_secret_key_123456789'
    }
  });

  console.log(`Comercio creado o existente: ${merchant.name} (${merchant.id})`);

  // 2. Crear usuario administrador y usuario exclusivo del Tenant Maestro
  const user = await prisma.user.upsert({
    where: { email: 'admin@comerciodemo.com' },
    update: {},
    create: {
      merchantId: merchant.id,
      email: 'admin@comerciodemo.com',
      passwordHash: '$2b$10$DEMO_HASH_PASSWORD_CHANGE_ME_IN_PROD',
      name: 'Administrador General',
      role: 'ADMIN'
    }
  });

  const tenantAdmin = await prisma.user.upsert({
    where: { email: 'tenant@verificador-pagos-operaciones.com' },
    update: {
      role: 'SUPERADMIN',
      passwordHash: '$2b$10$DEMO_HASH_PASSWORD_CHANGE_ME_IN_PROD',
      isActive: true,
    },
    create: {
      merchantId: merchant.id,
      email: 'tenant@verificador-pagos-operaciones.com',
      passwordHash: '$2b$10$DEMO_HASH_PASSWORD_CHANGE_ME_IN_PROD',
      name: 'SuperAdmin Maestro del Tenant',
      role: 'SUPERADMIN',
      isActive: true,
    }
  });

  console.log(`Usuario creado o existente: ${user.email}, Tenant Admin: ${tenantAdmin.email}`);

  // 3. Crear cuenta receptora Banco de Venezuela (0102)
  const bankAccount = await prisma.bankAccount.upsert({
    where: { accountNumber: '01020123456789012345' },
    update: {},
    create: {
      merchantId: merchant.id,
      bankCode: '0102',
      accountNumber: '01020123456789012345',
      alias: 'Cuenta Principal BDV',
      phone: '04141234567',
      documentType: 'J',
      documentNumber: '123456780',
      currency: 'VES'
    }
  });

  console.log(`Cuenta receptora BDV registrada: ${bankAccount.accountNumber}`);
  console.log('Semilla completada exitosamente.');
}

main()
  .catch((e) => {
    console.error('Error al ejecutar seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
