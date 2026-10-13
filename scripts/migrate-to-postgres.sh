#!/usr/bin/env bash
# =============================================================================
# migrate-to-postgres.sh — Migración de SQLite → PostgreSQL/Supabase
# Verificador de Pagos
#
# Uso:
#   DATABASE_URL="postgresql://postgres:pass@host:5432/postgres" bash migrate-to-postgres.sh
# =============================================================================
set -euo pipefail

DB_DIR="packages/db"
SCHEMA_FILE="$DB_DIR/prisma/schema.prisma"
BACKUP_DIR="./backup-sqlite-$(date +%Y%m%d-%H%M%S)"

echo "════════════════════════════════════════"
echo "  Migración SQLite → PostgreSQL"
echo "════════════════════════════════════════"

# Verificar DATABASE_URL configurada
if [[ "${DATABASE_URL:-}" != postgresql* ]]; then
  echo "❌ ERROR: DATABASE_URL debe ser una URL de PostgreSQL"
  echo "   Ejemplo: DATABASE_URL=postgresql://user:pass@host:5432/db"
  exit 1
fi

echo "✅ PostgreSQL URL detectada"

# ─────────────────────────────────────────────
# 1. Respaldar SQLite actual
# ─────────────────────────────────────────────
echo ""
echo "[1/4] Respaldando base de datos SQLite..."
mkdir -p "$BACKUP_DIR"

if [ -f "$DB_DIR/prisma/dev.db" ]; then
  cp "$DB_DIR/prisma/dev.db" "$BACKUP_DIR/dev.db"
  echo "✅ Backup guardado en $BACKUP_DIR/dev.db"
else
  echo "⚠️  No se encontró dev.db (base de datos vacía)"
fi

# ─────────────────────────────────────────────
# 2. Cambiar provider en schema.prisma
# ─────────────────────────────────────────────
echo ""
echo "[2/4] Actualizando schema.prisma a PostgreSQL..."

# Backup del schema actual
cp "$SCHEMA_FILE" "$BACKUP_DIR/schema.prisma.bak"

# Cambiar provider
sed -i 's/provider = "sqlite"/provider = "postgresql"/' "$SCHEMA_FILE"

# Restaurar tipos nativos de PostgreSQL:
# String → Enums nativos y campos especiales
# (los campos ya son String/Decimal/Json, Prisma los manejará correctamente con PostgreSQL)

echo "✅ Schema actualizado a PostgreSQL"
echo ""
echo "⚠️  Revisar manualmente $SCHEMA_FILE si tienes campos @default o índices especiales"

# ─────────────────────────────────────────────
# 3. Crear y ejecutar migración
# ─────────────────────────────────────────────
echo ""
echo "[3/4] Ejecutando migración inicial en PostgreSQL..."
cd "$DB_DIR"

# Generar cliente Prisma para PostgreSQL
DATABASE_URL="$DATABASE_URL" npx prisma generate

# Crear migración inicial
DATABASE_URL="$DATABASE_URL" npx prisma migrate dev --name "initial_postgres_migration" 2>&1 || \
  DATABASE_URL="$DATABASE_URL" npx prisma migrate deploy

echo "✅ Migración ejecutada"

# ─────────────────────────────────────────────
# 4. Actualizar .env
# ─────────────────────────────────────────────
cd ../..
echo ""
echo "[4/4] Actualizando .env..."

# Reemplazar la línea DATABASE_URL
if [ -f ".env" ]; then
  sed -i "s|DATABASE_URL=file:.*|DATABASE_URL=$DATABASE_URL|" .env
  echo "✅ .env actualizado"
fi

echo ""
echo "════════════════════════════════════════"
echo "  Migración completada."
echo ""
echo "  Backup SQLite guardado en: $BACKUP_DIR/"
echo ""
echo "  Verificar con:"
echo "    cd packages/db"
echo "    DATABASE_URL=\"$DATABASE_URL\" npx prisma studio"
echo "════════════════════════════════════════"
