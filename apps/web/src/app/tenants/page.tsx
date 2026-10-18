'use client';

import React, { useState, useEffect } from 'react';

const PRESET_COLORS = [
  { name: 'Azul Corporativo', hex: '#2563eb' },
  { name: 'Índigo Maestro', hex: '#4f46e5' },
  { name: 'Esmeralda Finanzas', hex: '#059669' },
  { name: 'Violeta Real', hex: '#7c3aed' },
  { name: 'Coral / Carmesí', hex: '#e11d48' },
  { name: 'Ámbar Dorado', hex: '#d97706' },
  { name: 'Cian Tecnológico', hex: '#0891b2' },
  { name: 'Pizarra Ejecutivo', hex: '#334155' },
];

export default function TenantsPage() {
  const [loading, setLoading] = useState(true);
  const [tenants, setTenants] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Modal Crear Empresa
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRif, setNewRif] = useState('J-');
  const [newLogoText, setNewLogoText] = useState('');
  const [newLogoUrl, setNewLogoUrl] = useState('');
  const [newPrimaryColor, setNewPrimaryColor] = useState('#2563eb');
  const [newThemeMode, setNewThemeMode] = useState<'light' | 'dark'>('light');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  useEffect(() => {
    fetchTenants();
  }, []);

  const fetchTenants = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/admin/tenants');
      const data = await res.json();
      if (res.ok && data.tenants) {
        setTenants(data.tenants);
      } else {
        throw new Error(data.error || 'Error al cargar empresas');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setNewLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setMessage(null);

    try {
      const res = await fetch('/api/v1/admin/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName,
          rif: newRif,
          logoText: newLogoText || newName.slice(0, 2).toUpperCase(),
          logoUrl: newLogoUrl,
          primaryColor: newPrimaryColor,
          themeMode: newThemeMode,
          adminName,
          adminEmail,
          adminPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo crear la empresa');
      }

      setMessage(`¡Empresa "${newName}" creada exitosamente!`);
      setShowCreateModal(false);
      setNewName('');
      setNewRif('J-');
      setNewLogoText('');
      setNewLogoUrl('');
      setAdminName('');
      setAdminEmail('');
      setAdminPassword('');
      fetchTenants();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (tenant: any) => {
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/v1/merchant', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantId: tenant.id,
          isActive: !tenant.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al actualizar estado');
      setMessage(
        `Estado de "${tenant.name}" actualizado a ${!tenant.isActive ? 'ACTIVO' : 'SUSPENDIDO'}`
      );
      fetchTenants();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteTenant = async (tenant: any) => {
    const confirmed = window.confirm(
      `¿Estás seguro de eliminar la empresa "${tenant.name}" (${tenant.rif}) y todos sus usuarios y registros asociados? Esta acción no se puede deshacer.`
    );
    if (!confirmed) return;

    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/admin/tenants?merchantId=${encodeURIComponent(tenant.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo eliminar la empresa');
      setMessage(`Empresa "${tenant.name}" eliminada correctamente.`);
      fetchTenants();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Gestión de Empresas del Tenant
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Agrega nuevas empresas con su propio color, logo y usuario administrador, o elimina y personaliza las existentes
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="/usuarios"
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors"
          >
            Gestionar Usuarios
          </a>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="brand-bg text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-all shadow-sm"
          >
            + Agregar Nueva Empresa
          </button>
        </div>
      </div>

      {message && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-xl flex items-center justify-between">
          <span>{message}</span>
          <button onClick={() => setMessage(null)} className="text-xs font-bold underline">
            Cerrar
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-xs font-bold underline">
            Cerrar
          </button>
        </div>
      )}

      {/* Modal para Agregar Nueva Empresa con Personalización y Usuario Admin */}
      {showCreateModal && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border-2 border-indigo-500/40 shadow-xl space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Crear Nueva Empresa en la Plataforma
              </h2>
              <p className="text-xs text-slate-500">
                Configura los datos fiscales, colores de marca, logo y credenciales de acceso de la empresa
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="text-slate-400 hover:text-slate-600 text-sm font-bold px-2 py-1"
            >
              ✕ Cerrar
            </button>
          </div>

          <form onSubmit={handleCreateTenant} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                  Nombre Comercial de la Empresa *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej. Inversiones El Dorado C.A."
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                  RIF Fiscal *
                </label>
                <input
                  type="text"
                  required
                  value={newRif}
                  onChange={(e) => setNewRif(e.target.value.toUpperCase())}
                  placeholder="J-12345678-9"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            {/* Personalización Visual de la Nueva Empresa */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Identidad Visual y Colores de la Empresa
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Siglas del Logo (2-4 letras)
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={newLogoText}
                    onChange={(e) => setNewLogoText(e.target.value.toUpperCase())}
                    placeholder={newName ? newName.slice(0, 2).toUpperCase() : 'ED'}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Subir Logo (Imagen PNG/JPG/SVG)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoFileUpload}
                    className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tema por Defecto
                  </label>
                  <select
                    value={newThemeMode}
                    onChange={(e) => setNewThemeMode(e.target.value as 'light' | 'dark')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  >
                    <option value="light">☀️ Modo Claro</option>
                    <option value="dark">🌙 Modo Oscuro</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-2">
                  Color Corporativo de la Empresa
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setNewPrimaryColor(c.hex)}
                      title={c.name}
                      style={{ backgroundColor: c.hex }}
                      className={`w-8 h-8 rounded-full border-2 transition-transform ${
                        newPrimaryColor === c.hex
                          ? 'scale-110 border-white ring-2 ring-slate-900'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                    />
                  ))}
                  <div className="flex items-center gap-2 ml-2">
                    <input
                      type="color"
                      value={newPrimaryColor}
                      onChange={(e) => setNewPrimaryColor(e.target.value)}
                      className="w-9 h-9 rounded cursor-pointer border-0"
                    />
                    <span className="text-xs font-mono text-slate-600">{newPrimaryColor}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Usuario Administrador Inicial */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                Usuario Administrador para Ingreso (Login de la Empresa)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nombre del Administrador
                  </label>
                  <input
                    type="text"
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    placeholder="Ej. Carlos Pérez"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Correo Electrónico (Login)
                  </label>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@empresa.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Contraseña Inicial
                  </label>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creating}
                style={{ backgroundColor: newPrimaryColor }}
                className="px-6 py-2.5 rounded-xl text-white text-sm font-semibold shadow-sm disabled:opacity-50"
              >
                {creating ? 'Creando Empresa...' : 'Crear Empresa y Usuario'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Listado de Empresas */}
      {loading ? (
        <div className="py-20 text-center text-slate-500 text-sm">
          Cargando directorio de empresas...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tenants.map((t) => (
            <div
              key={t.id}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition-all"
            >
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    {t.logoUrl ? (
                      <img
                        src={t.logoUrl}
                        alt={t.name}
                        className="w-11 h-11 rounded-xl object-cover border border-slate-200"
                      />
                    ) : (
                      <div
                        style={{ backgroundColor: t.primaryColor || '#2563eb' }}
                        className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-extrabold text-sm shadow-sm"
                      >
                        {t.logoText || t.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-mono">
                        {t.rif}
                      </span>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          style={{ backgroundColor: t.primaryColor || '#2563eb' }}
                          className="w-2.5 h-2.5 rounded-full inline-block"
                        />
                        <span className="text-[11px] text-slate-400">
                          {t.themeMode === 'dark' ? '🌙 Oscuro' : '☀️ Claro'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      t.isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {t.isActive ? 'Activo' : 'Suspendido'}
                  </span>
                </div>

                <h3 className="font-bold text-lg text-slate-900 leading-snug">{t.name}</h3>
                <p className="text-xs text-slate-400 font-mono mt-1 select-all break-all">
                  ID: {t.id}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 py-3 border-y border-slate-100 text-center">
                <div>
                  <p className="text-xs text-slate-400">Cuentas</p>
                  <p className="text-base font-bold text-slate-700">{t.stats?.accounts || 0}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Órdenes</p>
                  <p className="text-base font-bold text-slate-700">{t.stats?.orders || 0}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Usuarios</p>
                  <p className="text-base font-bold text-slate-700">{t.stats?.users || 0}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <a
                  href={`/configuracion?merchantId=${t.id}`}
                  style={{ backgroundColor: t.primaryColor || '#2563eb' }}
                  className="text-center py-2 px-3 text-white rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 shadow-sm"
                >
                  Personalizar
                </a>
                <a
                  href={`/usuarios?merchantId=${t.id}`}
                  className="text-center py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
                >
                  Usuarios ({t.stats?.users || 0})
                </a>
                <button
                  type="button"
                  onClick={() => handleToggleActive(t)}
                  className="text-center py-1.5 px-3 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg text-xs font-medium border border-slate-200 transition-colors"
                >
                  {t.isActive ? 'Suspender' : 'Activar'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTenant(t)}
                  className="text-center py-1.5 px-3 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-semibold border border-red-200 transition-colors"
                >
                  Eliminar Empresa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
