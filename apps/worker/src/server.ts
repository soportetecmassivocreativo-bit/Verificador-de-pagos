import Fastify from 'fastify';
import { getRedisConnection, closeRedisConnection } from './config/redis.js';
import { initQueues } from './queues/definitions.js';
import { startWorkers, WorkerInstances } from './processors/index.js';
import { startReconciliationScheduler, stopReconciliationScheduler } from './schedulers/reconciliation-scheduler.js';

const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
  },
});

let workers: WorkerInstances | null = null;

// Endpoint de salud del Worker
fastify.get('/health', async () => {
  const redis = getRedisConnection();
  let redisStatus = 'UNKNOWN';
  try {
    redisStatus = redis.status;
  } catch {
    redisStatus = 'ERROR';
  }

  return {
    status: 'OK',
    service: 'verificador-worker',
    timestamp: new Date().toISOString(),
    redis: redisStatus,
  };
});

export async function startServer(): Promise<void> {
  const port = Number(process.env.WORKER_PORT) || 4000;
  const host = '0.0.0.0';

  try {
    // 1. Inicializar colas y workers
    initQueues();
    workers = startWorkers();

    // 2. Iniciar scheduler periódico (cada 5 min)
    startReconciliationScheduler();

    // 3. Levantar servidor Fastify para health checks e instrumentación
    await fastify.listen({ port, host });
    console.log(`[Worker Service] Corriendo en http://${host}:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

// Cierre ordenado (graceful shutdown)
const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];
signals.forEach((sig) => {
  process.on(sig, async () => {
    console.log(`[Worker Service] Señal ${sig} recibida. Cerrando ordenadamente...`);
    stopReconciliationScheduler();

    if (workers) {
      await Promise.all([
        workers.paymentVerificationWorker.close(),
        workers.bankReconciliationWorker.close(),
        workers.webhookDispatchWorker.close(),
      ]);
    }

    await closeRedisConnection();
    await fastify.close();
    process.exit(0);
  });
});

// Auto-arranque si se ejecuta directamente
if (process.argv[1]?.endsWith('server.ts') || process.argv[1]?.endsWith('server.js')) {
  startServer();
}

export { fastify };
