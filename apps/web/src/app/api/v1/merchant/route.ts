import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { authenticateMerchant } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const requestedMerchantId = req.nextUrl.searchParams.get('merchantId') || auth.merchantId;

    const [merchant, masterTenant] = await Promise.all([
      prisma.merchant.findUnique({
        where: { id: requestedMerchantId },
        include: {
          users: {
            select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
          },
          bankAccounts: true,
        },
      }),
      prisma.merchant.findFirst({
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const activeMerchant = merchant || masterTenant;

    if (!activeMerchant) {
      return NextResponse.json({ error: 'Comercio no encontrado' }, { status: 404 });
    }

    return NextResponse.json({
      merchant: activeMerchant,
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
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const {
      merchantId,
      name,
      rif,
      isActive,
      webhookUrl,
      webhookSecret,
      logoUrl,
      logoText,
      primaryColor,
      themeMode,
      subtitle,
      // Campos exclusivos del Tenant Maestro
      isTenantBranding,
      tenantName,
      tenantSubtitle,
      tenantLogoUrl,
      tenantLogoText,
      tenantPrimaryColor,
      tenantThemeMode,
    } = body;

    if (isTenantBranding) {
      const masterTenant = await prisma.merchant.findFirst({
        orderBy: { createdAt: 'asc' },
      });

      if (!masterTenant) {
        return NextResponse.json({ error: 'No se encontró registro maestro del Tenant' }, { status: 404 });
      }

      const updatedMaster = await prisma.merchant.update({
        where: { id: masterTenant.id },
        data: {
          ...(tenantName !== undefined ? { tenantName: tenantName.trim() } : {}),
          ...(tenantSubtitle !== undefined ? { tenantSubtitle: tenantSubtitle.trim() } : {}),
          ...(tenantLogoUrl !== undefined ? { tenantLogoUrl } : {}),
          ...(tenantLogoText !== undefined ? { tenantLogoText: tenantLogoText.trim().slice(0, 4) } : {}),
          ...(tenantPrimaryColor !== undefined ? { tenantPrimaryColor } : {}),
          ...(tenantThemeMode !== undefined ? { tenantThemeMode } : {}),
        },
      });

      return NextResponse.json({
        success: true,
        message: 'Personalización del Tenant Maestro actualizada exitosamente',
        tenantBranding: {
          id: updatedMaster.id,
          tenantName: updatedMaster.tenantName || 'Consola Maestra del Tenant',
          tenantSubtitle: updatedMaster.tenantSubtitle || 'tenant.verificador-pagos-operaciones.com',
          tenantLogoUrl: updatedMaster.tenantLogoUrl || '',
          tenantLogoText: updatedMaster.tenantLogoText || 'TM',
          tenantPrimaryColor: updatedMaster.tenantPrimaryColor || '#4f46e5',
          tenantThemeMode: updatedMaster.tenantThemeMode || 'dark',
        },
      });
    }

    const targetId = merchantId || auth.merchantId;

    const updated = await prisma.merchant.update({
      where: { id: targetId },
      data: {
        ...(name ? { name: name.trim() } : {}),
        ...(rif ? { rif: rif.trim().toUpperCase() } : {}),
        ...(typeof isActive === 'boolean' ? { isActive } : {}),
        ...(webhookUrl !== undefined ? { webhookUrl: webhookUrl.trim() } : {}),
        ...(webhookSecret !== undefined ? { webhookSecret: webhookSecret.trim() } : {}),
        ...(logoUrl !== undefined ? { logoUrl } : {}),
        ...(logoText !== undefined ? { logoText: logoText.trim().slice(0, 4) } : {}),
        ...(primaryColor !== undefined ? { primaryColor } : {}),
        ...(themeMode !== undefined ? { themeMode } : {}),
        ...(subtitle !== undefined ? { subtitle: subtitle.trim() } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Configuración de empresa actualizada exitosamente',
      merchant: updated,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
