import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { authenticateMerchant, hashPassword } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const merchants = await prisma.merchant.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        users: {
          select: { id: true, name: true, email: true, role: true, isActive: true },
        },
        _count: {
          select: {
            bankAccounts: true,
            paymentOrders: true,
            users: true,
          },
        },
      },
    });

    const masterTenant = merchants[0] || null;

    return NextResponse.json({
      tenantBranding: masterTenant
        ? {
            id: masterTenant.id,
            tenantName: masterTenant.tenantName || 'Consola Maestra del Tenant',
            tenantSubtitle: masterTenant.tenantSubtitle || 'tenant.verificador-pagos-operaciones.com',
            tenantLogoUrl: masterTenant.tenantLogoUrl || '',
            tenantLogoText: masterTenant.tenantLogoText || 'TM',
            tenantPrimaryColor: masterTenant.tenantPrimaryColor || '#4f46e5',
            tenantThemeMode: masterTenant.tenantThemeMode || 'dark',
          }
        : null,
      tenants: merchants.map((m, idx) => ({
        id: m.id,
        name: m.name,
        rif: m.rif,
        isActive: m.isActive,
        isMaster: idx === 0,
        webhookUrl: m.webhookUrl,
        logoUrl: m.logoUrl || '',
        logoText: m.logoText || m.name.slice(0, 2).toUpperCase(),
        primaryColor: m.primaryColor || '#2563eb',
        themeMode: m.themeMode || 'light',
        subtitle: m.subtitle || 'verificador-pagos-operaciones.com',
        createdAt: m.createdAt,
        users: m.users,
        stats: {
          accounts: m._count.bankAccounts,
          orders: m._count.paymentOrders,
          users: m._count.users,
        },
      })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      rif,
      webhookUrl,
      primaryColor,
      themeMode,
      logoUrl,
      logoText,
      subtitle,
      adminName,
      adminEmail,
      adminPassword,
    } = body;

    if (!name || !rif) {
      return NextResponse.json(
        { error: 'Nombre de la empresa y RIF son obligatorios' },
        { status: 400 }
      );
    }

    const normalizedRif = String(rif).trim().toUpperCase();
    const existingRif = await prisma.merchant.findUnique({ where: { rif: normalizedRif } });
    if (existingRif) {
      return NextResponse.json(
        { error: `Ya existe una empresa registrada con el RIF ${normalizedRif}` },
        { status: 409 }
      );
    }

    if (adminEmail) {
      const existingEmail = await prisma.user.findUnique({
        where: { email: String(adminEmail).trim().toLowerCase() },
      });
      if (existingEmail) {
        return NextResponse.json(
          { error: `El correo ${adminEmail} ya está asignado a otro usuario` },
          { status: 409 }
        );
      }
    }

    const created = await prisma.$transaction(async (tx) => {
      const merchant = await tx.merchant.create({
        data: {
          name: String(name).trim(),
          rif: normalizedRif,
          webhookUrl: webhookUrl ? String(webhookUrl).trim() : null,
          webhookSecret: `whsec_${Math.random().toString(36).substring(2)}${Date.now()}`,
          primaryColor: primaryColor || '#2563eb',
          themeMode: themeMode || 'light',
          logoUrl: logoUrl || null,
          logoText: logoText ? String(logoText).trim().slice(0, 4).toUpperCase() : String(name).trim().slice(0, 2).toUpperCase(),
          subtitle: subtitle || 'verificador-pagos-operaciones.com',
          isActive: true,
        },
      });

      if (adminEmail && adminPassword) {
        await tx.user.create({
          data: {
            merchantId: merchant.id,
            name: adminName ? String(adminName).trim() : `Admin ${merchant.name}`,
            email: String(adminEmail).trim().toLowerCase(),
            passwordHash: hashPassword(String(adminPassword)),
            role: 'ADMIN',
            isActive: true,
          },
        });
      }

      return merchant;
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Empresa creada exitosamente',
        merchant: created,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const merchantId =
      req.nextUrl.searchParams.get('merchantId') ||
      (await req.json().catch(() => ({}))).merchantId;

    if (!merchantId) {
      return NextResponse.json({ error: 'Falta el ID de la empresa a eliminar' }, { status: 400 });
    }

    const totalMerchants = await prisma.merchant.count();
    if (totalMerchants <= 1) {
      return NextResponse.json(
        { error: 'No puedes eliminar la última empresa principal del sistema' },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.verification.deleteMany({ where: { merchantId } });
      await tx.paymentOrder.deleteMany({ where: { merchantId } });
      const accounts = await tx.bankAccount.findMany({ where: { merchantId }, select: { id: true } });
      const accountIds = accounts.map((a) => a.id);
      if (accountIds.length > 0) {
        await tx.bankMovement.deleteMany({ where: { bankAccountId: { in: accountIds } } });
        await tx.bankCredential.deleteMany({ where: { bankAccountId: { in: accountIds } } });
        await tx.bankAccount.deleteMany({ where: { merchantId } });
      }
      await tx.auditLog.deleteMany({ where: { merchantId } });
      await tx.user.deleteMany({ where: { merchantId } });
      await tx.merchant.delete({ where: { id: merchantId } });
    });

    return NextResponse.json({
      success: true,
      message: 'Empresa y sus registros asociados fueron eliminados correctamente',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
