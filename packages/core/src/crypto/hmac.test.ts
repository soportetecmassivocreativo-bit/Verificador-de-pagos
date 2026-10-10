import { describe, it, expect } from 'vitest';
import { generateHmacSignature, verifyHmacSignature } from './hmac.js';

describe('HMAC-SHA256 Signatures', () => {
  const SECRET = 'wh_secret_super_seguro_999';
  const PAYLOAD = JSON.stringify({ event: 'PAYMENT_CONFIRMED', orderId: 'ord_12345' });

  it('genera una firma válida y la verifica exitosamente', () => {
    const signature = generateHmacSignature(PAYLOAD, SECRET);
    expect(signature).toHaveLength(64); // SHA256 hex tiene 64 caracteres

    const isValid = verifyHmacSignature(PAYLOAD, SECRET, signature);
    expect(isValid).toBe(true);
  });

  it('rechaza firmas alteradas o inválidas', () => {
    const signature = generateHmacSignature(PAYLOAD, SECRET);
    const fakeSignature = 'a'.repeat(64);

    expect(verifyHmacSignature(PAYLOAD, SECRET, fakeSignature)).toBe(false);
  });

  it('rechaza firmas si el cuerpo del payload fue modificado', () => {
    const signature = generateHmacSignature(PAYLOAD, SECRET);
    const alteredPayload = JSON.stringify({ event: 'PAYMENT_CONFIRMED', orderId: 'ord_99999' });

    expect(verifyHmacSignature(alteredPayload, SECRET, signature)).toBe(false);
  });
});
