import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { authenticateMerchant, hashPassword } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const filterMerchantId = req.nextUrl.searchParams.get('merchantId') || undefined;

    const users = await prisma.user.findMany({
      where: filterMerchantId ? { merchantId: filterMerchantId } : undefined,
      orderBy: { createdAt: 'desc' },
      include: {
        merchant: {
          select: {
            id: true,
            name: true,
            rif: true,
            primaryColor: true,
          },
        },
      },
    });

    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
        merchantId: u.merchantId,
        merchantName: u.merchant?.name || 'Empresa',
        merchantRif: u.merchant?.rif || '',
        merchantColor: u.merchant?.primaryColor || '#2563eb',
        createdAt: u.createdAt,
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
    const { name, email, password, role, merchantId, isActive } = body;

    if (!name || !email || !password || !merchantId) {
      return NextResponse.json(
        { error: 'Nombre, correo, contraseña y empresa son obligatorios' },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json(
        { error: `El correo ${normalizedEmail} ya está registrado` },
        { status: 409 }
      );
    }

    const user = await prisma.user.create({
      data: {
        name: String(name).trim(),
        email: normalizedEmail,
        passwordHash: hashPassword(String(password)),
        role: role || 'ADMIN',
        merchantId: String(merchantId),
        isActive: typeof isActive === 'boolean' ? isActive : true,
      },
      include: {
        merchant: { select: { id: true, name: true, rif: true } },
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Usuario creado exitosamente',
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          merchantId: user.merchantId,
          merchantName: user.merchant?.name,
        },
      },
      { status: 201 }
    );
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
    const { userId, name, email, password, role, merchantId, isActive } = body;

    if (!userId) {
      return NextResponse.json({ error: 'Falta el ID del usuario a modificar' }, { status: 400 });
    }

    const normalizedEmail = email ? String(email).trim().toLowerCase() : undefined;
    if (normalizedEmail) {
      const collision = await prisma.user.findFirst({
        where: {
          email: normalizedEmail,
          NOT: { id: String(userId) },
        },
      });
      if (collision) {
        return NextResponse.json(
          { error: `El correo ${normalizedEmail} ya pertenece a otro usuario` },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: String(userId) },
      data: {
        ...(name ? { name: String(name).trim() } : {}),
        ...(normalizedEmail ? { email: normalizedEmail } : {}),
        ...(password && String(password).trim().length >= 4
          ? { passwordHash: hashPassword(String(password).trim()) }
          : {}),
        ...(role ? { role: String(role) } : {}),
        ...(merchantId ? { merchantId: String(merchantId) } : {}),
        ...(typeof isActive === 'boolean' ? { isActive } : {}),
      },
      include: {
        merchant: { select: { id: true, name: true, rif: true } },
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Usuario actualizado exitosamente',
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        isActive: updated.isActive,
        merchantId: updated.merchantId,
        merchantName: updated.merchant?.name,
      },
    });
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

    const userId =
      req.nextUrl.searchParams.get('userId') ||
      (await req.json().catch(() => ({}))).userId;

    if (!userId) {
      return NextResponse.json({ error: 'Falta el ID del usuario a eliminar' }, { status: 400 });
    }

    const totalUsers = await prisma.user.count();
    if (totalUsers <= 1) {
      return NextResponse.json(
        { error: 'No puedes eliminar el último usuario administrador del sistema' },
        { status: 400 }
      );
    }

    await prisma.auditLog.deleteMany({ where: { userId: String(userId) } });
    await prisma.user.delete({ where: { id: String(userId) } });

    return NextResponse.json({
      success: true,
      message: 'Usuario eliminado correctamente',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
