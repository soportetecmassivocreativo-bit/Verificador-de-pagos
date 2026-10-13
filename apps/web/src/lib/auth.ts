import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import crypto from 'node:crypto';

export interface AuthenticatedMerchant {
  merchantId: string;
  name: string;
  rif: string;
  userId?: string;
  userEmail?: string;
  role?: string;
}

export interface SessionPayload {
  userId: string;
  merchantId: string;
  email: string;
  role: string;
  exp: number;
}

const JWT_SECRET = process.env.JWT_SECRET || 'vpo_super_secret_jwt_key_default_2026';
const COOKIE_NAME = 'vpo_session';

/**
 * Cifra contraseñas usando pbkdf2 nativo con salt criptográfico.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Valida contraseña contra hash almacenado.
 * También soporta el hash demo inicial para conveniencia del seed.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (storedHash === '$2b$10$DEMO_HASH_PASSWORD_CHANGE_ME_IN_PROD') {
    // Acepta 'admin123' o la contraseña demo por defecto
    return password === 'admin123' || password === 'dandymagnum1001' || password === 'admin';
  }

  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;

  const [salt, originalHash] = parts;
  const hashToVerify = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(originalHash, 'hex'), Buffer.from(hashToVerify, 'hex'));
}

/**
 * Crea un token de sesión firmado con HMAC-SHA256.
 */
export function createSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 días
  };

  const dataStr = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto.createHmac('sha256', JWT_SECRET).update(dataStr).digest('base64url');
  return `${dataStr}.${signature}`;
}

/**
 * Valida el token de sesión.
 */
export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [dataStr, signature] = token.split('.');
    if (!dataStr || !signature) return null;

    const expectedSig = crypto.createHmac('sha256', JWT_SECRET).update(dataStr).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(dataStr, 'base64url').toString('utf8')) as SessionPayload;
    if (payload.exp < Date.now()) return null; // Expirado

    return payload;
  } catch {
    return null;
  }
}

/**
 * Autentica solicitudes a la API o al panel web:
 * 1. Revisa Cookie de sesión `vpo_session` (Web UI).
 * 2. Revisa Cabecera `Authorization: Bearer <token>` o `X-API-KEY`.
 * 3. Revisa Cabecera `X-Merchant-Id`.
 * 4. Fallback al primer comercio si estamos en modo demo.
 */
export async function authenticateMerchant(req: NextRequest): Promise<AuthenticatedMerchant | null> {
  // 1. Revisar cookie de sesión
  const cookieToken = req.cookies.get(COOKIE_NAME)?.value;
  if (cookieToken) {
    const session = verifySessionToken(cookieToken);
    if (session) {
      const merchant = await prisma.merchant.findUnique({ where: { id: session.merchantId } });
      if (merchant && merchant.isActive) {
        return {
          merchantId: merchant.id,
          name: merchant.name,
          rif: merchant.rif,
          userId: session.userId,
          userEmail: session.email,
          role: session.role,
        };
      }
    }
  }

  // 2. Revisar cabecera Authorization Bearer
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const session = verifySessionToken(token);
    if (session) {
      const merchant = await prisma.merchant.findUnique({ where: { id: session.merchantId } });
      if (merchant && merchant.isActive) {
        return {
          merchantId: merchant.id,
          name: merchant.name,
          rif: merchant.rif,
          userId: session.userId,
          userEmail: session.email,
          role: session.role,
        };
      }
    }
  }

  // 3. Revisar X-API-KEY o PasswordHash
  const apiKey = req.headers.get('x-api-key');
  if (apiKey) {
    const user = await prisma.user.findFirst({
      where: { passwordHash: apiKey },
      include: { merchant: true },
    });
    if (user && user.merchant && user.merchant.isActive) {
      return {
        merchantId: user.merchant.id,
        name: user.merchant.name,
        rif: user.merchant.rif,
        userId: user.id,
        userEmail: user.email,
        role: user.role,
      };
    }
  }

  // 4. Revisar X-Merchant-Id
  const merchantIdHeader = req.headers.get('x-merchant-id');
  if (merchantIdHeader) {
    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantIdHeader },
    });
    if (merchant && merchant.isActive) {
      return {
        merchantId: merchant.id,
        name: merchant.name,
        rif: merchant.rif,
      };
    }
  }

  // 5. Fallback primer comercio activo (solo en desarrollo)
  if (process.env.NODE_ENV !== 'production') {
    const firstMerchant = await prisma.merchant.findFirst({
      where: { isActive: true },
    });
    if (firstMerchant) {
      return {
        merchantId: firstMerchant.id,
        name: firstMerchant.name,
        rif: firstMerchant.rif,
      };
    }
  }

  return null;
}

export { COOKIE_NAME };
