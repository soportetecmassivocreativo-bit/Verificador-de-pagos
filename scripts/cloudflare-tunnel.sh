#!/usr/bin/env bash
# =============================================================================
# cloudflare-tunnel.sh — Exponer el panel públicamente vía Cloudflare Tunnel
# Sin necesidad de dominio propio ni VPS todavía
#
# Uso: bash scripts/cloudflare-tunnel.sh
# Requiere: npx cloudflared (incluido en devDependencies o disponible globalmente)
# =============================================================================

echo "═══════════════════════════════════════════"
echo "  Cloudflare Tunnel — Verificador de Pagos"
echo "═══════════════════════════════════════════"
echo ""
echo "  Panel web corriendo en: http://localhost:3000"
echo "  Exponiendo públicamente via Cloudflare..."
echo ""
echo "  Presiona Ctrl+C para detener el túnel."
echo ""

# Abrir el túnel apuntando al panel web (Next.js en puerto 3000)
npx cloudflared tunnel --url http://localhost:3000
