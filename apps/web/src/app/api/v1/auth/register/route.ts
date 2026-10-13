import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { hashPassword, createSessionToken, COOKIE_NAME } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { companyName, rif, adminName, email, password } = body;

    if (!companyName || !rif || !email || !password) {
      return NextResponse.json(
        { error: 'Faltan campos obligatorios: companyName, rif, email, password' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'La contraseña debe tener al menos 6 caracteres' },
        { status: 400 }
      );
    }

    // Normalizar RIF (J-12345678-0, V-12345678-0, etc.)
    const cleanRif = rif.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();

    // Validar si el RIF ya está registrado
    const existingMerchant = await prisma.merchant.findUnique({
      where: { rif: cleanRif },
    });
    if (existingMerchant) {
      return NextResponse.json(
        { error: `Ya existe una empresa registrada con el RIF ${cleanRif}` },
        { status: 409 }
      );
    }

    // Validar si el email ya existe
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: `El correo ${cleanEmail} ya se encuentra registrado` },
        { status: 409 }
      );
    }

    // 1. Crear nuevo Tenant / Comercio
    const merchant = await prisma.merchant.create({
      data: {
        name: companyName.trim(),
        rif: cleanRif,
        webhookUrl: '',
        webhookSecret: `whsec_${Math.random().toString(36).substring(2)}${Date.now()}`,
        isActive: true,
      },
    });

    // 2. Crear usuario Administrador
    const user = await prisma.user.create({
      data: {
        merchantId: merchant.id,
        name: (adminName || companyName).trim(),
        email: cleanEmail,
        passwordHash: hashPassword(password),
        role: 'ADMIN',
        isActive: true,
      },
    });

    // 3. Crear token de sesión
    const token = createSessionToken({
      userId: user.id,
      merchantId: merchant.id,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Empresa y usuario creados exitosamente',
      merchant: {
        id: merchant.id,
        name: merchant.name,
        rif: merchant.rif,
      },
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
    }, { status: 201 });

    // Fijar cookie de sesión
    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60, // 7 días
    });

    return response;
  } catch (error: any) {
    console.error('Error en registro de tenant:', error);
    return NextResponse.json(
      { error: error.message || 'Error interno al registrar la empresa' },
      { status: 500 }
    );
  }
}
