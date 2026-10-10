import { z } from 'zod';

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  WORKER_PORT: z.coerce.number().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatoria'),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  MASTER_ENCRYPTION_KEY: z
    .string()
    .length(64, 'MASTER_ENCRYPTION_KEY debe ser un hash hexadecimal de 32 bytes (64 caracteres)'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET debe tener al menos 16 caracteres'),
  BCV_API_URL: z.string().url().default('https://ve.dolarapi.com/v1/dolares/oficial'),
  BCV_CACHE_TTL_SECONDS: z.coerce.number().default(3600),
  BANK_OUTBOUND_PROXY_URL: z.string().url().optional(),
  BDV_SANDBOX_MODE: z
    .string()
    .optional()
    .transform((val) => val === 'true')
});

export type Env = z.infer<typeof EnvSchema>;

let parsedEnv: Env | null = null;

export function getValidatedEnv(customEnv?: Record<string, string | undefined>): Env {
  if (parsedEnv && !customEnv) {
    return parsedEnv;
  }

  const raw = customEnv || process.env;
  const result = EnvSchema.safeParse(raw);

  if (!result.success) {
    const errors = result.error.errors
      .map((e) => `[${e.path.join('.')}] ${e.message}`)
      .join('\n');
    throw new Error(`Error de configuración de variables de entorno:\n${errors}`);
  }

  if (!customEnv) {
    parsedEnv = result.data;
  }

  return result.data;
}
