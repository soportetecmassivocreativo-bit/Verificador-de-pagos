import { NextRequest } from 'next/server';
import { prisma } from '@verificador/db';

export interface AuthenticatedMerchant {
  merchantId: string;
  name: string;
  rif: string;
}

/**
 * Autentica solicitudes a la API pública mediante cabecera X-API-KEY o token de sesión.
 * En desarrollo/demo usa el merchant predeterminado si no se especifica.
 */
export async function authenticateMerchant(req: NextRequest): Promise<AuthenticatedMerchant | null> {
  const apiKey = req.headers.get('x-api-key');
  const merchantIdHeader = req.headers.get('x-merchant-id');

  if (apiKey) {
    const user = await prisma.user.findFirst({
      where: { passwordHash: apiKey },
      include: { merchant: true },
    });
    if (user && user.merchant) {
      return {
        merchantId: user.merchant.id,
        name: user.merchant.name,
        rif: user.merchant.rif,
      };
    }
  }

  if (merchantIdHeader) {
    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantIdHeader },
    });
    if (merchant) {
      return {
        merchantId: merchant.id,
        name: merchant.name,
        rif: merchant.rif,
      };
    }
  }

  // Fallback demo para desarrollo: Primer comercio activo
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

  return null;
}
