import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Genera una firma HMAC-SHA256 en hexadecimal a partir de un secreto y un cuerpo.
 */
export function generateHmacSignature(payload: string | Buffer, secret: string): string {
  if (!secret) {
    throw new Error('El secreto para la firma HMAC no puede estar vacío');
  }

  const hmac = createHmac('sha256', secret);
  hmac.update(payload);
  return hmac.digest('hex');
}

/**
 * Verifica una firma HMAC-SHA256 de forma segura contra ataques de tiempo (constant-time).
 */
export function verifyHmacSignature(
  payload: string | Buffer,
  secret: string,
  providedSignature: string
): boolean {
  try {
    const expected = generateHmacSignature(payload, secret);
    const expectedBuffer = Buffer.from(expected, 'hex');
    const providedBuffer = Buffer.from(providedSignature, 'hex');

    if (expectedBuffer.length !== providedBuffer.length) {
      return false;
    }

    return timingSafeEqual(expectedBuffer, providedBuffer);
  } catch {
    return false;
  }
}
