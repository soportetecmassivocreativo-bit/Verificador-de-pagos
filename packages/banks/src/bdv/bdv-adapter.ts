import type {
  BankAdapter,
  BankMovement,
  C2PChargeInput,
  C2PChargeResult,
  DecryptedCredentials,
  FetchMovementsInput,
  HealthStatus,
  VerificationResult,
  VerifyMobilePaymentInput,
  VerifyTransferInput,
} from '@verificador/core';
import { BankErrorCode, BankIntegrationError } from '@verificador/core';

/**
 * Adaptador para Banco de Venezuela (BDV) — Código 0102
 *
 * ⚠️  ESTADO: PENDIENTE DE DOCUMENTACIÓN OFICIAL
 *
 * Este adaptador está estructurado para conectarse a la API real del BDV
 * (Conexión Empresarial / BDVenlínea Empresas) una vez que se disponga de:
 *
 * 1. Documentación técnica oficial del banco (manual de integración, especificaciones
 *    OpenAPI, o PDF del servicio de Pago Móvil Empresarial).
 * 2. Credenciales del ambiente de pruebas (sandbox) o de producción.
 * 3. Esquema de autenticación: OAuth2, HMAC, Token de sesión, Certificado mTLS.
 * 4. URL base del servicio (ej: https://api.bancodevenezuela.com/pagomovil/v1).
 * 5. Lista blanca de IP autorizada por el banco (ver docs/deployment/ip-fija.md).
 *
 * Cómo implementar este adaptador cuando tengas la documentación:
 * - Implementar `authenticate()` con el esquema que indique el banco.
 * - Implementar `verifyMobilePayment()` consultando el endpoint de verificación.
 * - Implementar `fetchMovements()` consultando el extracto de movimientos.
 * - Mapear los códigos de error propietarios del banco a `BankErrorCode`.
 * - Añadir los tests en `bdv.test.ts` usando respuestas grabadas del banco (fixtures).
 *
 * Mientras tanto, el BankRegistry usará el MockBankAdapter para el código "0102".
 */
export class BdvAdapter implements BankAdapter {
  readonly code = '0102';
  readonly name = 'Banco de Venezuela, S.A.';

  // TODO: Poblar desde credenciales desencriptadas al inicializar
  // private baseUrl: string;
  // private apiKey: string;

  async verifyMobilePayment(
    _credentials: DecryptedCredentials,
    _input: VerifyMobilePaymentInput
  ): Promise<VerificationResult> {
    // TODO: Implementar cuando se disponga de documentación oficial del BDV
    // Flujo esperado:
    // 1. Autenticarse con authenticate(credentials)
    // 2. POST /pagomovil/verificar con { referencia, monto, bancoOrigen, telefono, fecha }
    // 3. Parsear respuesta y mapear al modelo interno VerificationResult
    // 4. Manejar errores del banco con mapBdvError()
    throw new BankIntegrationError({
      code: BankErrorCode.BANK_UNAVAILABLE,
      message:
        'BDV: Adaptador en construcción. Se requiere documentación oficial del banco. ' +
        'Usa el MockBankAdapter (código 0102) para pruebas.',
      isRetryable: false,
    });
  }

  async verifyTransfer(
    _credentials: DecryptedCredentials,
    _input: VerifyTransferInput
  ): Promise<VerificationResult> {
    // TODO: Implementar cuando se disponga de documentación oficial del BDV
    throw new BankIntegrationError({
      code: BankErrorCode.BANK_UNAVAILABLE,
      message: 'BDV: Adaptador de transferencias en construcción.',
      isRetryable: false,
    });
  }

  async fetchMovements(
    _credentials: DecryptedCredentials,
    _input: FetchMovementsInput
  ): Promise<BankMovement[]> {
    // TODO: Implementar consulta de extracto de movimientos
    // Endpoint esperado: GET /cuentas/{numeroCuenta}/movimientos?desde={fecha}&hasta={fecha}
    throw new BankIntegrationError({
      code: BankErrorCode.BANK_UNAVAILABLE,
      message: 'BDV: Consulta de movimientos en construcción.',
      isRetryable: false,
    });
  }

  async requestC2PCharge(
    _credentials: DecryptedCredentials,
    _input: C2PChargeInput
  ): Promise<C2PChargeResult> {
    // TODO: Implementar cobro C2P (Comercio a Persona)
    // Endpoint esperado: POST /pagomovil/c2p con { telefono, cedula, clave, monto, concepto }
    throw new BankIntegrationError({
      code: BankErrorCode.BANK_UNAVAILABLE,
      message: 'BDV: Cobro C2P en construcción.',
      isRetryable: false,
    });
  }

  async healthCheck(_credentials?: DecryptedCredentials): Promise<HealthStatus> {
    // TODO: Hacer ping al endpoint de salud del banco cuando exista
    return {
      isHealthy: false,
      bankCode: this.code,
      bankName: this.name,
      responseTimeMs: 0,
      message: 'Adaptador BDV en construcción — se requiere documentación oficial.',
      timestamp: new Date(),
    };
  }

  // ----------------------------------------------------------------
  // Helpers privados (a implementar con la documentación real)
  // ----------------------------------------------------------------

  // private async authenticate(credentials: DecryptedCredentials): Promise<string> {
  //   TODO: Implementar autenticación (OAuth2 / HMAC / Token / mTLS)
  //   throw new Error('Pendiente de implementación');
  // }

  // private mapBdvError(rawCode: string, rawMessage: string): BankErrorCode {
  //   TODO: Mapear códigos de error propietarios del BDV al catálogo interno
  //   const errorMap: Record<string, BankErrorCode> = {
  //     'ERR_001': BankErrorCode.PAYMENT_NOT_FOUND,
  //     'ERR_002': BankErrorCode.AMOUNT_MISMATCH,
  //     // ... completar con la documentación del BDV
  //   };
  //   return errorMap[rawCode] ?? BankErrorCode.UNKNOWN_BANK_ERROR;
  // }
}
