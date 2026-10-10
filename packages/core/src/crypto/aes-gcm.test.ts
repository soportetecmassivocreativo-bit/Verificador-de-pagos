import { describe, it, expect } from 'vitest';
import { encryptPayload, decryptPayload } from './aes-gcm.js';

describe('AES-256-GCM Encryption', () => {
  const TEST_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  it('cifra y descifra cadenas de texto correctamente', () => {
    const secret = 'mi_secreto_bancario_12345';
    const encrypted = encryptPayload(secret, TEST_KEY);

    expect(encrypted.encryptedPayload).toBeDefined();
    expect(encrypted.iv).toBeDefined();
    expect(encrypted.authTag).toBeDefined();

    const decrypted = decryptPayload<string>(encrypted, TEST_KEY);
    expect(decrypted).toBe(secret);
  });

  it('cifra y descifra objetos JSON serializables', () => {
    const creds = { apiKey: 'bdv-key-999', secret: 'abcde', merchantId: 'J-123456780' };
    const encrypted = encryptPayload(creds, TEST_KEY);

    const decrypted = decryptPayload<typeof creds>(encrypted, TEST_KEY);
    expect(decrypted).toEqual(creds);
  });

  it('falla si el authTag o payload ha sido manipulado (integridad violada)', () => {
    const secret = 'secreto_importante';
    const encrypted = encryptPayload(secret, TEST_KEY);

    // Corromper intencionalmente el authTag
    const tampered = {
      ...encrypted,
      authTag: Buffer.from('manipulatedtag12').toString('base64')
    };

    expect(() => decryptPayload(tampered, TEST_KEY)).toThrow();
  });

  it('falla si la clave es de longitud incorrecta', () => {
    expect(() => encryptPayload('test', 'clave_corta')).toThrow(/32 bytes/);
  });
});
