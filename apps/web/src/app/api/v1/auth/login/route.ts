import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { verifyPassword, createSessionToken, COOKIE_NAME } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email y contraseña requeridos' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();

    // Buscar usuario por correo incluyendo su comercio
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      include: { merchant: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: 'Credenciales inválidas o cuenta inactiva' },
        { status: 401 }
      );
    }

    // Verificar contraseña
    const isValid = verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Credenciales inválidas' },
        { status: 401 }
      );
    }

    // Generar sesión
    const token = createSessionToken({
      userId: user.id,
      merchantId: user.merchantId,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      merchant: {
        id: user.merchant.id,
        name: user.merchant.name,
        rif: user.merchant.rif,
        webhookUrl: user.merchant.webhookUrl,
      },
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });

    return response;
  } catch (error: any) {
    console.error('Error en login:', error);
    return NextResponse.json(
      { error: error.message || 'Error interno al procesar el inicio de sesión' },
      { status: 500 }
    );
  }
}
