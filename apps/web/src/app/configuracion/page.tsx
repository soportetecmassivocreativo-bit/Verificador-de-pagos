'use client';

import React, { useState, useEffect } from 'react';

export default function ConfiguracionPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isTenantHost, setIsTenantHost] = useState(false);
  const [tenants, setTenants] = useState<any[]>([]);
  const [selectedMerchantId, setSelectedMerchantId] = useState<string>('');
  const [merchant, setMerchant] = useState<any>(null);
  const [name, setName] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hostname = window.location.hostname;
    const isTenant = hostname.startsWith('tenant-') || hostname.startsWith('tenant.');
    setIsTenantHost(isTenant);

    const params = new URLSearchParams(window.location.search);
    const initialMerchantId = params.get('merchantId') || '';
    if (initialMerchantId) {
      setSelectedMerchantId(initialMerchantId);
    }

    if (isTenant) {
      fetch('/api/v1/admin/tenants')
        .then((r) => r.json())
        .then((d) => {
          if (d.tenants) setTenants(d.tenants);
        })
        .catch(() => {});
    }

    fetchMerchant(initialMerchantId);
  }, []);

  const fetchMerchant = async (merchantIdParam = '') => {
    setLoading(true);
    try {
      const url = merchantIdParam
        ? `/api/v1/merchant?merchantId=${encodeURIComponent(merchantIdParam)}`
        : '/api/v1/merchant';
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && data.merchant) {
        setMerchant(data.merchant);
        setSelectedMerchantId(data.merchant.id);
        setName(data.merchant.name || '');
        setWebhookUrl(data.merchant.webhookUrl || '');
        setWebhookSecret(data.merchant.webhookSecret || '');
      } else {
        throw new Error(data.error || 'No se pudo cargar la información');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch('/api/v1/merchant', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId: selectedMerchantId,
          name,
          webhookUrl,
          webhookSecret,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Fallo al guardar cambios');
      }

      setMessage('¡Configuración guardada exitosamente!');
      setMerchant(data.merchant);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20 text-slate-500 text-sm">
        Cargando configuración...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isTenantHost
              ? 'Personalización Global del Tenant y Empresas'
              : 'Personalización y Configuración de Mi Empresa'}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {isTenantHost
              ? 'Administra los parámetros maestros del sistema o selecciona una empresa cliente para editarla'
              : 'Ajusta los datos de tu empresa, credenciales de conexión y parámetros de integración'}
          </p>
        </div>

        {isTenantHost && tenants.length > 0 && (
          <div>
            <label className="block text-xs font-semibold text-indigo-600 uppercase mb-1">
              Empresa Seleccionada:
            </label>
            <select
              value={selectedMerchantId}
              onChange={(e) => {
                setSelectedMerchantId(e.target.value);
                fetchMerchant(e.target.value);
              }}
              className="px-4 py-2 rounded-xl border border-indigo-200 bg-indigo-50/50 text-slate-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.rif})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {message && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-xl flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
          {error}
        </div>
      )}

      {/* Formulario de Configuración */}
      <form onSubmit={handleSave} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <h2 className="text-base font-semibold text-slate-800 border-b pb-3">
          Datos Comerciales de la Empresa
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Nombre Comercial
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              RIF del Comercio
            </label>
            <input
              type="text"
              value={merchant?.rif || ''}
              disabled
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 text-sm font-mono cursor-not-allowed"
            />
            <p className="text-xs text-slate-400 mt-1">Identificador fiscal vinculado al tenant</p>
          </div>
        </div>

        <h2 className="text-base font-semibold text-slate-800 border-b pb-3 pt-4">
          Integración y Webhooks
        </h2>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              URL de Webhook (Recepción de Notificaciones de Pago)
            </label>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://tutienda.com/api/webhooks/pagos"
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-mono"
            />
            <p className="text-xs text-slate-500 mt-1">
              Aquí enviaremos un POST firmado con HMAC cada vez que se confirme un Pago Móvil o Transferencia
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Clave Secreta del Webhook (HMAC Secret)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="whsec_..."
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() =>
                  setWebhookSecret(`whsec_${Math.random().toString(36).substring(2)}${Date.now()}`)
                }
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg whitespace-nowrap"
              >
                Generar Nuevo
              </button>
            </div>
          </div>
        </div>

        <h2 className="text-base font-semibold text-slate-800 border-b pb-3 pt-4">
          Credenciales API de Integración
        </h2>

        <div className="bg-slate-50 p-4 rounded-xl space-y-3 border border-slate-200 text-sm">
          <div className="flex justify-between items-center">
            <span className="font-semibold text-slate-700">Merchant ID:</span>
            <code className="bg-white px-2.5 py-1 rounded border font-mono text-xs text-blue-700 select-all">
              {merchant?.id}
            </code>
          </div>
          <p className="text-xs text-slate-500">
            Usa este ID en la cabecera <code>X-Merchant-Id</code> cuando realices consultas desde tu tienda online.
          </p>
        </div>

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={saving}
            className={`px-6 py-2.5 text-white font-medium rounded-xl text-sm transition-colors shadow-sm disabled:opacity-50 ${
              isTenantHost ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </form>
    </div>
  );
}
