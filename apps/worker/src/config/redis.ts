import { Redis } from 'ioredis';

let redisInstance: Redis | null = null;

export function getRedisConnection(): Redis {
  if (!redisInstance) {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    redisInstance = new Redis(redisUrl, {
      maxRetriesPerRequest: null, // Requerido por BullMQ
      enableReadyCheck: false,
      retryStrategy(times) {
        // Backoff exponencial para reconexiones a Redis
        return Math.min(times * 100, 3000);
      },
    });

    redisInstance.on('error', (err) => {
      // Registrar sin tumbar el worker si Redis está transitoriamente no disponible
      console.warn(`[Redis Connection Warning]: ${err.message}`);
    });
  }

  return redisInstance;
}

export async function closeRedisConnection(): Promise<void> {
  if (redisInstance) {
    await redisInstance.quit();
    redisInstance = null;
  }
}
