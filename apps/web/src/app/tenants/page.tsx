'use client';

import React, { useState, useEffect } from 'react';

export default function TenantsPage() {
  const [loading, setLoading] = useState(true);
  const [tenants, setTenants] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTenants();
  }, []);

  const fetchTenants = async () => {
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

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Directorio de Empresas (Tenants)</h1>
          <p className="text-slate-500 text-sm mt-1">
            Gestión y supervisión multi-tenant de todas las empresas operando en la plataforma
          </p>
        </div>
        <a
          href="/registro"
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-xl text-sm transition-colors shadow-sm text-center"
        >
          + Registrar Nueva Empresa
        </a>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-20 text-center text-slate-500 text-sm">Cargando directorio de empresas...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tenants.map((t) => (
            <div
              key={t.id}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4 hover:border-blue-300 transition-all"
            >
              <div>
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-mono">
                    {t.rif}
                  </span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      t.isActive ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                </div>
                <h3 className="font-bold text-lg text-slate-900 leading-snug">{t.name}</h3>
                <p className="text-xs text-slate-400 font-mono mt-1 select-all break-all">ID: {t.id}</p>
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

              <div className="flex gap-2 pt-1">
                <a
                  href={`/configuracion`}
                  className="w-full text-center py-2 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium transition-colors border"
                >
                  Personalizar
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
