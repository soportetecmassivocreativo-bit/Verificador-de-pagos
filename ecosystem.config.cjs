// ecosystem.config.cjs
// Configuración PM2 para el Verificador de Pagos
// Uso: pm2 start ecosystem.config.cjs --env production

module.exports = {
  apps: [
    // ─────────────────────────────────────────────────────────
    // Panel Web (Next.js)
    // ─────────────────────────────────────────────────────────
    {
      name: 'verificador-web',
      cwd: '/opt/verificador/apps/web',
      script: 'node_modules/.bin/next',
      args: 'start',
      interpreter: 'none',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'development',
        PORT: 3000,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      error_file: '/opt/verificador/logs/web-error.log',
      out_file: '/opt/verificador/logs/web-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    },

    // ─────────────────────────────────────────────────────────
    // Worker de Colas (Fastify + BullMQ)
    // ─────────────────────────────────────────────────────────
    {
      name: 'verificador-worker',
      cwd: '/opt/verificador/apps/worker',
      script: 'dist/server.js',
      interpreter: 'node',
      interpreter_args: '--experimental-vm-modules',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      env: {
        NODE_ENV: 'development',
        WORKER_PORT: 4000,
      },
      env_production: {
        NODE_ENV: 'production',
        WORKER_PORT: 4000,
      },
      error_file: '/opt/verificador/logs/worker-error.log',
      out_file: '/opt/verificador/logs/worker-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    },
  ],
};
