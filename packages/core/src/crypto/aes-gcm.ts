import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

export interface EncryptedData {
  encryptedPayload: string; // Base64
  iv: string;               // Base64
  authTag: string;          // Base64
  keyVersion: number;
}

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // 12 bytes recomendado para GCM
const AUTH_TAG_LENGTH = 16; // 16 bytes (128 bits)

/**
 * Valida y obtiene el Buffer de 32 bytes a partir de una llave en formato hexadecimal o texto.
 */
function parseKey(masterKeyHex: string): Buffer {
  if (!masterKeyHex || typeof masterKeyHex !== 'string') {
    throw new Error('La clave de cifrado maestra no puede estar vacía');
  }

  const cleanHex = masterKeyHex.trim();
  const keyBuffer = Buffer.from(cleanHex, 'hex');

  if (keyBuffer.length !== 32) {
    throw new Error(
      `La clave maestra debe ser de 32 bytes (64 caracteres hexadecimales). Recibido: ${keyBuffer.length} bytes.`
    );
  }

  return keyBuffer;
}

/**
 * Cifra un texto o payload JSON usando AES-256-GCM con autenticación criptográfica.
 */
export function encryptPayload(
  payload: string | Record<string, unknown>,
  masterKeyHex: string,
  keyVersion: number = 1
): EncryptedData {
  const key = parseKey(masterKeyHex);
  const iv = randomBytes(IV_LENGTH);

  const textToEncrypt = typeof payload === 'string' ? payload : JSON.stringify(payload);

  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  let encrypted = cipher.update(textToEncrypt, 'utf8', 'base64');
  encrypted += cipher.final('base64');

  const authTag = cipher.getAuthTag();

  return {
    encryptedPayload: encrypted,
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    keyVersion
  };
}

/**
 * Desencripta y valida la integridad de un payload cifrado con AES-256-GCM.
 */
export function decryptPayload<T = string>(
  encryptedData: EncryptedData,
  masterKeyHex: string
): T {
  const key = parseKey(masterKeyHex);
  const iv = Buffer.from(encryptedData.iv, 'base64');
  const authTag = Buffer.from(encryptedData.authTag, 'base64');

  if (iv.length !== IV_LENGTH) {
    throw new Error(`Longitud inválida de IV: ${iv.length}`);
  }

  if (authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error(`Longitud inválida de AuthTag: ${authTag.length}`);
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedData.encryptedPayload, 'base64', 'utf8');
  decrypted += decipher.final('utf8');

  try {
    return JSON.parse(decrypted) as T;
  } catch {
    return decrypted as unknown as T;
  }
}
