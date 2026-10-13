#!/usr/bin/env bash
# =============================================================================
# setup-vps.sh — Script de Instalación en VPS Ubuntu 22.04 LTS
# Verificador de Pagos — IP Fija para integración bancaria
#
# Ejecutar como root:  bash setup-vps.sh
# =============================================================================
set -euo pipefail

REPO_URL="https://github.com/soportetecmassivocreativo-bit/Verificador-de-pagos.git"
DEPLOY_DIR="/opt/verificador"
NODE_VERSION="22"
PNPM_VERSION="12"

echo "════════════════════════════════════════"
echo "  Verificador de Pagos — Setup VPS"
echo "════════════════════════════════════════"

# ─────────────────────────────────────────────
# 1. Sistema Base
# ─────────────────────────────────────────────
echo "[1/9] Actualizando sistema..."
apt-get update -qq
apt-get upgrade -y -qq
apt-get install -y -qq curl git build-essential ufw

# ─────────────────────────────────────────────
# 2. Node.js vía nvm
# ─────────────────────────────────────────────
echo "[2/9] Instalando Node.js $NODE_VERSION..."
curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
apt-get install -y -qq nodejs
node --version
npm --version

# ─────────────────────────────────────────────
# 3. pnpm
# ─────────────────────────────────────────────
echo "[3/9] Instalando pnpm..."
npm install -g pnpm@${PNPM_VERSION}
pnpm --version

# ─────────────────────────────────────────────
# 4. PM2
# ─────────────────────────────────────────────
echo "[4/9] Instalando PM2..."
npm install -g pm2
pm2 --version

# ─────────────────────────────────────────────
# 5. Redis
# ─────────────────────────────────────────────
echo "[5/9] Instalando Redis..."
apt-get install -y -qq redis-server
systemctl enable redis-server
systemctl start redis-server
redis-cli ping

# ─────────────────────────────────────────────
# 6. Proxy Squid (IP Fija saliente para bancos)
# ─────────────────────────────────────────────
echo "[6/9] Instalando Squid (proxy saliente)..."
apt-get install -y -qq squid

# Configuración mínima: solo permite tráfico de localhost (el worker)
cat > /etc/squid/squid.conf << 'SQUID_EOF'
# Squid proxy — solo localhost puede usar este proxy
acl localnet src 127.0.0.1/32
http_access allow localnet
http_access deny all

# Puerto del proxy
http_port 3128

# Logs
access_log /var/log/squid/access.log squid
cache_log /var/log/squid/cache.log

# Sin caché (solo routing)
cache deny all
SQUID_EOF

systemctl enable squid
systemctl restart squid
echo "Squid corriendo en puerto 3128"

# ─────────────────────────────────────────────
# 7. Firewall UFW
# ─────────────────────────────────────────────
echo "[7/9] Configurando firewall..."
ufw --force enable
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 3000/tcp   # Panel web
ufw allow 4000/tcp   # Worker API (opcional, solo si se expone)
ufw status

# ─────────────────────────────────────────────
# 8. Clonar y construir el proyecto
# ─────────────────────────────────────────────
echo "[8/9] Clonando repositorio..."
if [ -d "$DEPLOY_DIR" ]; then
  echo "Directorio existe, actualizando..."
  cd "$DEPLOY_DIR"
  git pull origin main
else
  git clone "$REPO_URL" "$DEPLOY_DIR"
  cd "$DEPLOY_DIR"
fi

mkdir -p /opt/verificador/logs

echo "Instalando dependencias..."
pnpm install --frozen-lockfile

echo "Construyendo paquetes..."
pnpm --filter @verificador/core build
pnpm --filter @verificador/db build
pnpm --filter @verificador/banks build

echo "Construyendo worker..."
pnpm --filter @verificador/worker build

echo "Construyendo panel web..."
pnpm --filter @verificador/web build

# ─────────────────────────────────────────────
# 9. Configurar .env de producción
# ─────────────────────────────────────────────
echo "[9/9] Configurando variables de entorno..."
if [ ! -f "$DEPLOY_DIR/.env" ]; then
  cat > "$DEPLOY_DIR/.env" << 'ENV_EOF'
# COMPLETAR ESTOS VALORES ANTES DE ARRANCAR
NODE_ENV=production
PORT=3000
WORKER_PORT=4000
LOG_LEVEL=info

# Base de datos (PostgreSQL/Supabase en producción)
DATABASE_URL=postgresql://postgres:CONTRASEÑA@host:5432/postgres

# Redis local
REDIS_URL=redis://127.0.0.1:6379

# Seguridad — GENERAR NUEVO: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
MASTER_ENCRYPTION_KEY=REEMPLAZAR_CON_64_CHARS_HEX
JWT_SECRET=REEMPLAZAR_CON_SECRET_LARGO

# BCV
BCV_API_URL=https://ve.dolarapi.com/v1/dolares/oficial
BCV_CACHE_TTL_SECONDS=3600

# Proxy saliente (IP fija del VPS)
BANK_OUTBOUND_PROXY_URL=http://127.0.0.1:3128

# Bancos en modo producción (eliminar estas líneas para usar credenciales reales)
# BDV_SANDBOX_MODE=true
# MERCANTIL_SANDBOX_MODE=true
# BANESCO_SANDBOX_MODE=true
ENV_EOF
  echo ""
  echo "⚠️  IMPORTANTE: Editar /opt/verificador/.env con los valores reales"
  echo "    antes de ejecutar: pm2 start ecosystem.config.cjs --env production"
fi

# ─────────────────────────────────────────────
# Prisma Migrate
# ─────────────────────────────────────────────
echo "Ejecutando migraciones de base de datos..."
cd "$DEPLOY_DIR/packages/db"
npx prisma migrate deploy 2>/dev/null || echo "⚠️  Migración pendiente — completar .env primero"

# ─────────────────────────────────────────────
# Arranque con PM2
# ─────────────────────────────────────────────
echo ""
echo "════════════════════════════════════════"
echo "  Setup completado."
echo ""
echo "  Próximos pasos:"
echo "  1. Editar: nano /opt/verificador/.env"
echo "  2. Arrancar: cd /opt/verificador && pm2 start ecosystem.config.cjs --env production"
echo "  3. Guardar arranque automático: pm2 save && pm2 startup"
echo "  4. Exponer con Cloudflare Tunnel: npx cloudflared tunnel --url http://localhost:3000"
echo "════════════════════════════════════════"
