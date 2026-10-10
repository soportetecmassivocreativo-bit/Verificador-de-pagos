import { BcvRateInfo } from '../types/index.js';

interface BcvResponse {
  promedio?: number;
  precio?: number;
  fechaActualizacion?: string;
}

export class BcvService {
  private cachedRate: BcvRateInfo | null = null;
  private readonly apiUrl: string;
  private readonly cacheTtlMs: number;

  constructor(options?: { apiUrl?: string; cacheTtlSeconds?: number }) {
    this.apiUrl = options?.apiUrl || 'https://ve.dolarapi.com/v1/dolares/oficial';
    this.cacheTtlMs = (options?.cacheTtlSeconds || 3600) * 1000;
  }

  /**
   * Obtiene la tasa oficial del BCV vigente (con caché en memoria configurable).
   */
  async getOfficialRate(): Promise<BcvRateInfo> {
    const now = Date.now();

    // Validar caché
    if (this.cachedRate && (now - this.cachedRate.fetchedAt.getTime() < this.cacheTtlMs)) {
      return this.cachedRate;
    }

    try {
      const response = await fetch(this.apiUrl, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'VerificadorPagosVE/1.0'
        },
        signal: AbortSignal.timeout(8000)
      });

      if (!response.ok) {
        throw new Error(`Respuesta HTTP no exitosa del servicio BCV: ${response.status}`);
      }

      const data = (await response.json()) as BcvResponse;
      const rateNumber = data.promedio ?? data.precio;

      if (!rateNumber || typeof rateNumber !== 'number' || rateNumber <= 0) {
        throw new Error('Estructura de respuesta inválida desde la API BCV');
      }

      this.cachedRate = {
        rate: rateNumber,
        currency: 'USD',
        fetchedAt: new Date(),
        source: this.apiUrl
      };

      return this.cachedRate;
    } catch (error) {
      // Si la consulta falla pero tenemos un valor previo en caché, lo reutilizamos como fallback
      if (this.cachedRate) {
        return this.cachedRate;
      }
      throw new Error(`Error al consultar la tasa oficial del BCV: ${(error as Error).message}`);
    }
  }

  /**
   * Permite fijar manualmente una tasa (útil para pruebas o contingencia administrativa).
   */
  setManualRate(rate: number, source: string = 'MANUAL_OVERRIDE'): BcvRateInfo {
    this.cachedRate = {
      rate,
      currency: 'USD',
      fetchedAt: new Date(),
      source
    };
    return this.cachedRate;
  }
}
