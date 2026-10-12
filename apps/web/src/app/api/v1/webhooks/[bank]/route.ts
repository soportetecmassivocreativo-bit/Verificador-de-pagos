import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@verificador/db';

export async function POST(
  req: NextRequest,
  { params }: { params: { bank: string } }
) {
  try {
    const bankCode = params.bank;
    const body = await req.json();

    const signature = req.headers.get('x-signature') || req.headers.get('x-hub-signature') || undefined;

    // Registrar evento de webhook entrante del banco
    const event = await prisma.webhookEvent.create({
      data: {
        direction: 'INCOMING_BANK',
        bankCode,
        eventType: body.event || body.type || 'BANK_NOTIFICATION',
        payload: JSON.stringify(body),
        signature,
        status: 'RECEIVED',
      },
    });

    return NextResponse.json({ received: true, eventId: event.id });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
