'use client';

import React, { useState, useEffect } from 'react';

const PRESET_COLORS = [
  { name: 'Índigo Maestro', hex: '#4f46e5' },
  { name: 'Azul Corporativo', hex: '#2563eb' },
  { name: 'Esmeralda Finanzas', hex: '#059669' },
  { name: 'Violeta Real', hex: '#7c3aed' },
  { name: 'Coral / Carmesí', hex: '#e11d48' },
  { name: 'Ámbar Dorado', hex: '#d97706' },
  { name: 'Cian Tecnológico', hex: '#0891b2' },
  { name: 'Pizarra Ejecutivo', hex: '#334155' },
];

export default function ConfiguracionPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isTenantHost, setIsTenantHost] = useState(false);
  const [activeTab, setActiveTab] = useState<'tenant' | 'company'>('company');

  // Lista de empresas para selector en Tenant
  const [tenants, setTenants] = useState<any[]>([]);
  const [selectedMerchantId, setSelectedMerchantId] = useState<string>('');

  // Datos de la Empresa seleccionada
  const [merchant, setMerchant] = useState<any>(null);
  const [name, setName] = useState('');
  const [rif, setRif] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoText, setLogoText] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#2563eb');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');

  // Datos exclusivos del Tenant Maestro
  const [tenantName, setTenantName] = useState('Consola Maestra del Tenant');
  const [tenantSubtitle, setTenantSubtitle] = useState('tenant.verificador-pagos-operaciones.com');
  const [tenantLogoUrl, setTenantLogoUrl] = useState('');
  const [tenantLogoText, setTenantLogoText] = useState('TM');
  const [tenantPrimaryColor, setTenantPrimaryColor] = useState('#4f46e5');
  const [tenantThemeMode, setTenantThemeMode] = useState<'light' | 'dark'>('dark');

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hostname = window.location.hostname;
    const isTenant = hostname.startsWith('tenant-') || hostname.startsWith('tenant.');
    setIsTenantHost(isTenant);

    const params = new URLSearchParams(window.location.search);
    const initialMerchantId = params.get('merchantId') || '';

    if (isTenant && !initialMerchantId) {
      setActiveTab('tenant');
    } else {
      setActiveTab('company');
    }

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
        const m = data.merchant;
        setMerchant(m);
        setSelectedMerchantId(m.id);
        setName(m.name || '');
        setRif(m.rif || '');
        setSubtitle(m.subtitle || 'verificador-pagos-operaciones.com');
        setLogoUrl(m.logoUrl || '');
        setLogoText(m.logoText || (m.name ? m.name.slice(0, 2).toUpperCase() : 'VP'));
        setPrimaryColor(m.primaryColor || '#2563eb');
        setThemeMode(m.themeMode === 'dark' ? 'dark' : 'light');
        setWebhookUrl(m.webhookUrl || '');
        setWebhookSecret(m.webhookSecret || '');

        if (data.tenantBranding) {
          setTenantName(data.tenantBranding.tenantName || 'Consola Maestra del Tenant');
          setTenantSubtitle(
            data.tenantBranding.tenantSubtitle || 'tenant.verificador-pagos-operaciones.com'
          );
          setTenantLogoUrl(data.tenantBranding.tenantLogoUrl || '');
          setTenantLogoText(data.tenantBranding.tenantLogoText || 'TM');
          setTenantPrimaryColor(data.tenantBranding.tenantPrimaryColor || '#4f46e5');
          setTenantThemeMode(data.tenantBranding.tenantThemeMode === 'light' ? 'light' : 'dark');
        }
      } else {
        throw new Error(data.error || 'No se pudo cargar la información');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'tenant' | 'company'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        if (target === 'tenant') {
          setTenantLogoUrl(reader.result);
        } else {
          setLogoUrl(reader.result);
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveTenantBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch('/api/v1/merchant', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isTenantBranding: true,
          tenantName,
          tenantSubtitle,
          tenantLogoUrl,
          tenantLogoText,
          tenantPrimaryColor,
          tenantThemeMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al guardar personalización del Tenant');

      setMessage('¡Personalización del Tenant Maestro actualizada en vivo!');
      window.dispatchEvent(
        new CustomEvent('vpo-brand-updated', {
          detail: {
            title: tenantName,
            subtitle: tenantSubtitle,
            logoUrl: tenantLogoUrl,
            logoText: tenantLogoText,
            primaryColor: tenantPrimaryColor,
            themeMode: tenantThemeMode,
          },
        })
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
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
          rif,
          subtitle,
          logoUrl,
          logoText,
          primaryColor,
          themeMode,
          webhookUrl,
          webhookSecret,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Fallo al guardar cambios de la empresa');
      }

      setMessage(`¡Personalización de "${name}" guardada exitosamente!`);
      setMerchant(data.merchant);

      // Si estamos en el portal de empresa, actualizar el header inmediatamente
      if (!isTenantHost) {
        window.dispatchEvent(
          new CustomEvent('vpo-brand-updated', {
            detail: {
              title: name,
              subtitle,
              logoUrl,
              logoText,
              primaryColor,
              themeMode,
            },
          })
        );
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20 text-slate-500 text-sm">
        Cargando centro de personalización...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Encabezado y Pestañas en el Tenant */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isTenantHost
              ? 'Centro de Personalización del Tenant y Empresas'
              : 'Personalización de Mi Empresa'}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {isTenantHost
              ? 'Personaliza el nombre, logo, colores y tema oscuro/claro tanto del Tenant Maestro como de cada empresa'
              : 'Personaliza el nombre, logo, color corporativo, modo oscuro/claro y webhooks de tu empresa'}
          </p>
        </div>

        {isTenantHost && (
          <div className="flex bg-slate-200/70 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('tenant');
                setMessage(null);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'tenant'
                  ? 'brand-bg text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              🎨 Identidad del Tenant
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('company');
                setMessage(null);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'company'
                  ? 'brand-bg text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              🏢 Personalizar Empresas
            </button>
          </div>
        )}
      </div>

      {message && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-xl flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
          {error}
        </div>
      )}

      {/* ================================================================= */}
      {/* PESTAÑA 1: PERSONALIZACIÓN DEL TENANT MAESTRO                      */}
      {/* ================================================================= */}
      {isTenantHost && activeTab === 'tenant' && (
        <form
          onSubmit={handleSaveTenantBranding}
          className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Identidad Visual de la Consola Maestra del Tenant
              </h2>
              <p className="text-xs text-slate-500">
                Cambia el nombre, subtítulo, logo, colores y tema (Oscuro/Claro) del portal administrativo principal
              </p>
            </div>
            {/* Vista Previa del Logo del Tenant */}
            <div className="flex items-center gap-3 bg-slate-900 text-white px-4 py-2.5 rounded-xl border border-slate-700">
              {tenantLogoUrl ? (
                <img
                  src={tenantLogoUrl}
                  alt="Preview"
                  className="w-9 h-9 rounded-lg object-cover bg-white"
                />
              ) : (
                <div
                  style={{ backgroundColor: tenantPrimaryColor }}
                  className="w-9 h-9 rounded-lg flex items-center justify-center font-extrabold text-xs text-white"
                >
                  {tenantLogoText || 'TM'}
                </div>
              )}
              <div className="text-left">
                <p className="text-xs font-bold leading-tight">{tenantName}</p>
                <p className="text-[10px] font-mono text-indigo-300">{tenantSubtitle}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                Nombre del Tenant Maestro *
              </label>
              <input
                type="text"
                required
                value={tenantName}
                onChange={(e) => setTenantName(e.target.value)}
                placeholder="Consola Maestra del Tenant"
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                Subtítulo / Dominio Visible
              </label>
              <input
                type="text"
                value={tenantSubtitle}
                onChange={(e) => setTenantSubtitle(e.target.value)}
                placeholder="tenant.verificador-pagos-operaciones.com"
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                Siglas del Logo (Si no usas imagen)
              </label>
              <input
                type="text"
                maxLength={4}
                value={tenantLogoText}
                onChange={(e) => setTenantLogoText(e.target.value.toUpperCase())}
                placeholder="TM"
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-bold uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                Tema Visual del Tenant (Oscuro / Claro)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTenantThemeMode('light')}
                  className={`py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    tenantThemeMode === 'light'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <span>☀️</span> Modo Claro
                </button>
                <button
                  type="button"
                  onClick={() => setTenantThemeMode('dark')}
                  className={`py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    tenantThemeMode === 'dark'
                      ? 'border-indigo-500 bg-slate-900 text-white ring-2 ring-indigo-500/40'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <span>🌙</span> Modo Oscuro
                </button>
              </div>
            </div>
          </div>

          {/* Logo del Tenant: Subida de Imagen o URL */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <label className="block text-xs font-semibold uppercase text-slate-600">
              Logo Personalizado del Tenant (Subir Archivo o pegar URL)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e, 'tenant')}
                  className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tenantLogoUrl}
                  onChange={(e) => setTenantLogoUrl(e.target.value)}
                  placeholder="https://... o imagen cargada"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
                {tenantLogoUrl && (
                  <button
                    type="button"
                    onClick={() => setTenantLogoUrl('')}
                    className="px-3 py-2 bg-red-50 text-red-600 rounded-lg text-xs font-semibold whitespace-nowrap"
                  >
                    Quitar Logo
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Selector de Colores del Tenant */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <label className="block text-xs font-semibold uppercase text-slate-600">
              Color Principal de Personalización del Tenant
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setTenantPrimaryColor(c.hex)}
                  title={c.name}
                  style={{ backgroundColor: c.hex }}
                  className={`w-9 h-9 rounded-full border-2 transition-transform ${
                    tenantPrimaryColor === c.hex
                      ? 'scale-110 border-white ring-2 ring-slate-900'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
              <div className="flex items-center gap-2 pl-2 border-l border-slate-300">
                <input
                  type="color"
                  value={tenantPrimaryColor}
                  onChange={(e) => setTenantPrimaryColor(e.target.value)}
                  className="w-10 h-10 rounded cursor-pointer border-0"
                />
                <input
                  type="text"
                  value={tenantPrimaryColor}
                  onChange={(e) => setTenantPrimaryColor(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              style={{ backgroundColor: tenantPrimaryColor }}
              className="px-6 py-2.5 text-white font-semibold rounded-xl text-sm shadow-sm transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? 'Aplicando Cambios...' : 'Guardar Personalización del Tenant'}
            </button>
          </div>
        </form>
      )}

      {/* ================================================================= */}
      {/* PESTAÑA 2: PERSONALIZACIÓN DE EMPRESA (O VISTA EN PORTAL EMPRESA) */}
      {/* ================================================================= */}
      {(!isTenantHost || activeTab === 'company') && (
        <form
          onSubmit={handleSaveCompany}
          className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Personalización e Identidad de la Empresa
              </h2>
              <p className="text-xs text-slate-500">
                Configura nombre, logo, colores corporativos, modo claro/oscuro y webhooks de esta empresa
              </p>
            </div>

            {isTenantHost && tenants.length > 0 && (
              <div>
                <label className="block text-[11px] font-bold uppercase text-indigo-600 mb-1">
                  Seleccionar Empresa a Editar:
                </label>
                <select
                  value={selectedMerchantId}
                  onChange={(e) => {
                    setSelectedMerchantId(e.target.value);
                    fetchMerchant(e.target.value);
                  }}
                  className="px-4 py-2 rounded-xl border border-indigo-300 bg-indigo-50/50 text-slate-800 text-sm font-semibold"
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

          {/* Vista Previa de la Cabecera de la Empresa */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={name}
                  className="w-10 h-10 rounded-xl object-cover border border-slate-200 bg-white"
                />
              ) : (
                <div
                  style={{ backgroundColor: primaryColor }}
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-extrabold text-sm shadow-sm"
                >
                  {logoText || (name ? name.slice(0, 2).toUpperCase() : 'VP')}
                </div>
              )}
              <div>
                <p className="font-bold text-base text-slate-800">{name || 'Nombre de Empresa'}</p>
                <p style={{ color: primaryColor }} className="text-xs font-mono">
                  {subtitle || 'verificador-pagos-operaciones.com'}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600">
              Vista Previa
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Nombre Comercial de la Empresa *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                RIF del Comercio
              </label>
              <input
                type="text"
                value={rif}
                onChange={(e) => setRif(e.target.value.toUpperCase())}
                disabled={!isTenantHost}
                className={`w-full px-4 py-2.5 rounded-lg border text-sm font-mono ${
                  isTenantHost
                    ? 'border-slate-300'
                    : 'border-slate-200 bg-slate-50 text-slate-500 cursor-not-allowed'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Subtítulo / Etiqueta de Dominio
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="verificador-pagos-operaciones.com"
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Siglas del Logo (2-4 letras)
              </label>
              <input
                type="text"
                maxLength={4}
                value={logoText}
                onChange={(e) => setLogoText(e.target.value.toUpperCase())}
                placeholder="VPO"
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-bold uppercase"
              />
            </div>
          </div>

          {/* Subida de Logo de la Empresa */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <label className="block text-xs font-semibold uppercase text-slate-600">
              Logo de la Empresa (Subir Imagen o URL)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImageUpload(e, 'company')}
                className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://... o imagen cargada"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono"
                />
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl('')}
                    className="px-3 py-2 bg-red-50 text-red-600 rounded-lg text-xs font-semibold whitespace-nowrap"
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Color Corporativo y Modo Oscuro/Claro de la Empresa */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <label className="block text-xs font-semibold uppercase text-slate-600">
                Color de Personalización de la Empresa
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setPrimaryColor(c.hex)}
                    title={c.name}
                    style={{ backgroundColor: c.hex }}
                    className={`w-8 h-8 rounded-full border-2 transition-transform ${
                      primaryColor === c.hex
                        ? 'scale-110 border-white ring-2 ring-slate-900'
                        : 'border-transparent opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-9 h-9 rounded cursor-pointer border-0 ml-1"
                />
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <label className="block text-xs font-semibold uppercase text-slate-600">
                Tema por Defecto de la Empresa (Claro / Oscuro)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setThemeMode('light')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                    themeMode === 'light'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  ☀️ Modo Claro
                </button>
                <button
                  type="button"
                  onClick={() => setThemeMode('dark')}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                    themeMode === 'dark'
                      ? 'border-indigo-500 bg-slate-900 text-white'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  🌙 Modo Oscuro
                </button>
              </div>
            </div>
          </div>

          <h2 className="text-base font-semibold text-slate-800 border-b pb-3 pt-2">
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
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
              />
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
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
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

          <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-slate-200 text-sm">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-slate-700">Merchant ID:</span>
              <code className="bg-white px-2.5 py-1 rounded border font-mono text-xs text-blue-700 select-all">
                {merchant?.id}
              </code>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              style={{ backgroundColor: primaryColor }}
              className="px-6 py-2.5 text-white font-semibold rounded-xl text-sm transition-opacity hover:opacity-90 shadow-sm disabled:opacity-50"
            >
              {saving ? 'Guardando...' : 'Guardar Cambios de Empresa'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
