'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [isTenantHost, setIsTenantHost] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hostname = window.location.hostname;
    setIsTenantHost(hostname.startsWith('tenant-') || hostname.startsWith('tenant.'));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Credenciales inválidas');
      }

      router.push('/');
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-12 bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
      <div className="text-center mb-8">
        <div
          className={`w-12 h-12 rounded-xl mx-auto flex items-center justify-center text-white font-bold text-xl shadow-md mb-3 ${
            isTenantHost ? 'bg-indigo-600' : 'bg-blue-600'
          }`}
        >
          {isTenantHost ? 'TM' : 'VPO'}
        </div>
        <span
          className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-2 ${
            isTenantHost
              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
              : 'bg-blue-50 text-blue-700 border border-blue-200'
          }`}
        >
          {isTenantHost ? 'Administración Central' : 'Portal de Empresas'}
        </span>
        <h1 className="text-2xl font-bold text-slate-800">
          {isTenantHost ? 'Acceso Maestro del Tenant' : 'Acceso de Empresa'}
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          {isTenantHost
            ? 'Ingresa tus credenciales de administrador global del sistema'
            : 'Ingresa con las credenciales de tu empresa para gestionar tus pagos'}
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
            Correo Electrónico
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={isTenantHost ? 'admin@comerciodemo.com' : 'admin@tuempresa.com'}
            required
            className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-2">
            Contraseña
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`w-full py-3 text-white font-medium rounded-xl text-sm transition-colors shadow-sm disabled:opacity-50 ${
            isTenantHost ? 'bg-indigo-600 hover:bg-indigo-500' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {loading ? 'Ingresando...' : 'Iniciar Sesión'}
        </button>
      </form>

      <div className="mt-8 pt-6 border-t border-slate-100 text-center text-sm text-slate-500">
        {isTenantHost ? '¿Deseas dar de alta un nuevo comercio?' : '¿Aún no has registrado tu empresa?'}{' '}
        <a
          href="/registro"
          className={`font-semibold hover:underline ${
            isTenantHost ? 'text-indigo-600' : 'text-blue-600'
          }`}
        >
          Registrar Empresa
        </a>
      </div>
    </div>
  );
}
