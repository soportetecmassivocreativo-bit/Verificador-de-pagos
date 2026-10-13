import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';
import { authenticateMerchant } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateMerchant(req);
    if (!auth) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: auth.merchantId },
      include: {
        bankAccounts: {
          select: {
            id: true,
            bankCode: true,
            accountNumber: true,
            alias: true,
            phone: true,
            documentType: true,
            documentNumber: true,
            status: true,
          },
        },
      },
    });

    return NextResponse.json({
      authenticated: true,
      merchant,
      user: {
        id: auth.userId,
        email: auth.userEmail,
        role: auth.role,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
