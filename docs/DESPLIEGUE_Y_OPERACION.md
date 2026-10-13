# 🚀 Guía de Despliegue, Operación y Endurecimiento

> **Sistema de Verificación de Pagos Multi-Tenant para Venezuela**  
> Compatible con Banco de Venezuela (0102), Mercantil (0105), Banesco (0134), BNC (0191), BBVA Provincial (0108), Banco del Tesoro (0163) y BDT (0166).

---

## 📑 Tabla de Contenidos
1. [Arquitectura del Sistema](#1-arquitectura-del-sistema)
2. [Endurecimiento y Seguridad](#2-endurecimiento-y-seguridad)
3. [Operación en Desarrollo / Pruebas (Cloudflare Tunnel)](#3-operación-en-desarrollo--pruebas-cloudflare-tunnel)
4. [Despliegue en Producción (VPS Ubuntu con IP Fija)](#4-despliegue-en-producción-vps-ubuntu-con-ip-fija)
5. [Configuración del Proxy Saliente (IP Fija Bancaria)](#5-configuración-del-proxy-saliente-ip-fija-bancaria)
6. [Gestión de Procesos con PM2](#6-gestión-de-procesos-con-pm2)
7. [Migración de SQLite a PostgreSQL / Supabase](#7-migración-de-sqlite-a-postgresql--supabase)
8. [Configuración de Credenciales Bancarias por Comercio](#8-configuración-de-credenciales-bancarias-por-comercio)
9. [Monitoreo y Resolución de Problemas](#9-monitoreo-y-resolución-de-problemas)

---

## 1. Arquitectura del Sistema

El sistema opera bajo un monorepo modular con separación estricta de responsabilidades:

```mermaid
flowchart TD
    Client[Cliente / E-commerce] -->|API REST v1| WebApp[Next.js 14 API / Panel Web :3000]
    WebApp -->|Job Queue| Redis[(Redis 7)]
    WebApp -->|Lectura / Escritura| DB[(Base de Datos: SQLite / PostgreSQL)]
    
    Worker[Worker Fastify + BullMQ :4000] -->|Procesa Colas| Redis
    Worker -->|Conciliación y Auditoría| DB
    Worker -->|Squid Proxy :3128| OutboundIP[IP Fija VPS Whitelisted]
    
    OutboundIP -->|Consulta / C2P| Banks[Bancos: BDV, Mercantil, Banesco, BNC, Provincial, Tesoro, BDT]
    Worker -->|HMAC-SHA256| Webhooks[Webhooks al Comercio]
```

---

## 2. Endurecimiento y Seguridad

### 2.1 Cifrado en Reposo (AES-256-GCM)
Todas las credenciales bancarias de cada comercio (`apiKey`, `apiSecret`, `token`, `password`, `clientId`) se almacenan cifradas con **AES-256-GCM** autenticado en la tabla `bank_credentials`.

- **Generación de llave maestra (64 caracteres hex = 32 bytes):**
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- **Rotación:** Al cambiar `MASTER_ENCRYPTION_KEY`, ejecutar un script de re-cifrado sobre las credenciales activas.
- **Validación:** Se rechaza el arranque si la llave no tiene exactamente 64 caracteres hexadecimales.

### 2.2 Firma Digital de Webhooks (HMAC-SHA256)
Cada webhook enviado a los comercios incluye la cabecera:
```http
X-Webhook-Signature: sha256=<hex_digest>
```
El comercio puede validar que el payload no fue alterado usando su `webhook_secret`.

### 2.3 Aislamiento Multi-Tenant
- Cada consulta requiere un API Token de comercio válido (`X-API-Key` o `Authorization: Bearer <key>`).
- Todas las consultas a la base de datos están limitadas por el `merchant_id` autenticado.
- Las órdenes de pago y movimientos bancarios están estrictamente particionadas por comercio.

---

## 3. Operación en Desarrollo / Pruebas (Cloudflare Tunnel)

Para probar el panel y la API desde Internet sin comprar dominio ni configurar VPS aún:

```bash
# 1. Asegurarse de tener el panel web corriendo en localhost:3000
pnpm dev:web

# 2. En otra terminal, abrir el túnel público temporal:
pnpm tunnel
# O directamente:
npx cloudflared tunnel --url http://localhost:3000
```

Cloudflare generará una URL pública segura tipo:
`https://palabra-aleatoria.trycloudflare.com`

---

## 4. Despliegue en Producción (VPS Ubuntu con IP Fija)

### Requisitos Mínimos Recomendados:
- **VPS:** Ubuntu 22.04 LTS (Hetzner, DigitalOcean, Linode, AWS EC2, etc.)
- **Recursos:** 2 vCPU, 2 GB RAM, 20 GB SSD.
- **Red:** 1 Dirección IPv4 Pública Fija (Static IP) — requerida por los bancos para whitelisting.

### Instalación Automatizada en un Solo Paso:
Ejecutar como `root` en el servidor nuevo:
```bash
curl -fsSL https://raw.githubusercontent.com/soportetecmassivocreativo-bit/Verificador-de-pagos/main/scripts/setup-vps.sh | bash
```

O si ya clonaste el repositorio:
```bash
sudo bash scripts/setup-vps.sh
```

El script instala y configura automáticamente:
1. Node.js 22 LTS y pnpm 12.
2. PM2 para control de demonios.
3. Redis Server para las colas BullMQ.
4. Proxy Squid configurado para localhost.
5. Firewall UFW con reglas seguras.
6. Construcción completa de los paquetes (`@verificador/core`, `@verificador/db`, `@verificador/banks`, worker y web).

---

## 5. Configuración del Proxy Saliente (IP Fija Bancaria)

Los bancos venezolanos exigen que las peticiones a sus APIs provengan de una IP fija previamente autorizada en su whitelist.

El proxy Squid corre en `127.0.0.1:3128`. En el archivo `.env`:
```env
BANK_OUTBOUND_PROXY_URL=http://127.0.0.1:3128
```

Para verificar que las peticiones bancarias salen por la IP del VPS:
```bash
curl -x http://127.0.0.1:3128 https://api.ipify.org
# Debe responder con la IP pública del VPS
```

---

## 6. Gestión de Procesos con PM2

El archivo `ecosystem.config.cjs` administra ambos servicios:
- `verificador-web`: Servidor Next.js (puerto 3000).
- `verificador-worker`: Worker Fastify + BullMQ + Scheduler (puerto 4000).

### Comandos de Operación:
```bash
# Iniciar todos los servicios en modo producción
pnpm pm2:start

# Ver estado de los servicios
pm2 status

# Ver registros en tiempo real
pnpm pm2:logs

# Reiniciar servicios tras actualizar código
pnpm pm2:restart

# Detener servicios
pnpm pm2:stop

# Configurar auto-arranque en reinicio del servidor
pm2 save
pm2 startup
```

---

## 7. Migración de SQLite a PostgreSQL / Supabase

El sistema está desarrollado con compatibilidad dual SQLite / PostgreSQL.

### Opción A: Script Automatizado
```bash
DATABASE_URL="postgresql://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres" \
  bash scripts/migrate-to-postgres.sh
```

### Opción B: Pasos Manuales
1. En `packages/db/prisma/schema.prisma`, cambiar:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
2. En `.env`, actualizar la variable `DATABASE_URL`:
   ```env
   # Para Supabase con pooler (recomendado por compatibilidad IPv4):
   DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
   ```
3. Ejecutar las migraciones:
   ```bash
   pnpm db:generate
   pnpm db:migrate
   ```

---

## 8. Configuración de Credenciales Bancarias por Comercio

Para conectar credenciales reales de un banco para un comercio, se utiliza la API o el cliente de base de datos:

### Ejemplo de Estructura de Credenciales Cifradas:
```typescript
import { encryptCredentials } from '@verificador/core';

const encrypted = encryptCredentials(
  {
    apiKey: 'tu-api-key-banco',
    apiSecret: 'tu-secreto-banco',
    clientId: 'tu-client-id',
    baseUrl: 'https://api.bancodevenezuela.com',
    isSandbox: 'false',
  },
  process.env.MASTER_ENCRYPTION_KEY!
);

// Guardar encrypted en la tabla bank_credentials (campo encrypted_data)
```

---

## 9. Monitoreo y Resolución de Problemas

| Servicio | Endpoint | Salida Esperada |
|---|---|---|
| **Panel Web** | `GET /` | Dashboard HTTP 200 |
| **Worker Health** | `GET http://localhost:4000/health` | `{"status":"OK","service":"verificador-worker","redis":"ready"}` |
| **API Dashboard** | `GET /api/v1/dashboard` | JSON con métricas, cuentas y tasa BCV |

### Logs de Errores:
- Worker: `/opt/verificador/logs/worker-error.log`
- Web: `/opt/verificador/logs/web-error.log`
- Proxy Squid: `/var/log/squid/access.log`
