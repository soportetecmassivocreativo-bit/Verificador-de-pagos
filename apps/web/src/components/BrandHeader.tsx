'use client';

import React, { useEffect, useState } from 'react';
import LogoutButton from './LogoutButton';

interface BrandHeaderProps {
  isTenantPortal: boolean;
  sessionEmail?: string | null;
  initialBrand: {
    title: string;
    subtitle: string;
    logoUrl: string;
    logoText: string;
    primaryColor: string;
    themeMode: string;
  };
}

export default function BrandHeader({
  isTenantPortal,
  sessionEmail,
  initialBrand,
}: BrandHeaderProps) {
  const [brand, setBrand] = useState(initialBrand);
  const [theme, setTheme] = useState<'light' | 'dark'>(
    initialBrand.themeMode === 'dark' ? 'dark' : 'light'
  );

  // Sincronizar tema y variables CSS al montar o cambiar
  useEffect(() => {
    const storageKey = isTenantPortal ? 'vpo_tenant_theme' : 'vpo_company_theme';
    const brandStorageKey = isTenantPortal ? 'vpo_tenant_brand' : 'vpo_company_brand';

    const savedBrandRaw = localStorage.getItem(brandStorageKey);
    if (savedBrandRaw) {
      try {
        const parsed = JSON.parse(savedBrandRaw);
        setBrand((prev) => ({ ...prev, ...parsed }));
      } catch {}
    }

    const savedTheme = localStorage.getItem(storageKey) as 'light' | 'dark' | null;
    const effectiveTheme = savedTheme || (initialBrand.themeMode === 'dark' ? 'dark' : 'light');
    applyThemeAndColor(effectiveTheme, brand.primaryColor || initialBrand.primaryColor);

    const handleBrandUpdate = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail) {
        setBrand((prev) => {
          const next = { ...prev, ...detail };
          localStorage.setItem(brandStorageKey, JSON.stringify(next));
          return next;
        });
        if (detail.themeMode) {
          localStorage.setItem(storageKey, detail.themeMode);
          applyThemeAndColor(detail.themeMode, detail.primaryColor || brand.primaryColor);
        } else if (detail.primaryColor) {
          applyThemeAndColor(theme, detail.primaryColor);
        }
      }
    };

    window.addEventListener('vpo-brand-updated', handleBrandUpdate);
    return () => window.removeEventListener('vpo-brand-updated', handleBrandUpdate);
  }, [isTenantPortal]);

  const applyThemeAndColor = (newTheme: 'light' | 'dark', color: string) => {
    setTheme(newTheme);
    const root = document.documentElement;
    if (newTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (color) {
      root.style.setProperty('--brand-color', color);
    }
  };

  const toggleTheme = async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    const storageKey = isTenantPortal ? 'vpo_tenant_theme' : 'vpo_company_theme';
    localStorage.setItem(storageKey, nextTheme);
    applyThemeAndColor(nextTheme, brand.primaryColor);

    // Guardar preferencia en el backend si hay sesión activa
    if (sessionEmail) {
      try {
        await fetch('/api/v1/merchant', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            isTenantPortal
              ? { isTenantBranding: true, tenantThemeMode: nextTheme }
              : { themeMode: nextTheme }
          ),
        });
      } catch {}
    }
  };

  const isDarkHeader = theme === 'dark' || isTenantPortal;

  return (
    <header
      className={`border-b shadow-sm sticky top-0 z-50 transition-colors ${
        isDarkHeader
          ? 'bg-slate-900 border-slate-800 text-white'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Identidad Visual (Logo + Nombre + Dominio) */}
        <div className="flex items-center space-x-3 min-w-0">
          <a href={sessionEmail ? '/' : '/login'} className="flex items-center space-x-3 min-w-0">
            {brand.logoUrl ? (
              <img
                src={brand.logoUrl}
                alt={brand.title}
                className="w-10 h-10 rounded-xl object-cover border border-white/20 shadow-sm flex-shrink-0 bg-white"
              />
            ) : (
              <div
                style={{ backgroundColor: brand.primaryColor }}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-extrabold text-sm shadow-sm flex-shrink-0"
              >
                {brand.logoText || (isTenantPortal ? 'TM' : 'VPO')}
              </div>
            )}

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`font-bold text-base sm:text-lg tracking-tight leading-tight truncate ${
                    isDarkHeader ? 'text-white' : 'text-slate-800'
                  }`}
                >
                  {brand.title}
                </span>
                <span
                  style={{
                    backgroundColor: `${brand.primaryColor}22`,
                    color: isDarkHeader ? '#e0e7ff' : brand.primaryColor,
                    borderColor: `${brand.primaryColor}55`,
                  }}
                  className="hidden sm:inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border"
                >
                  {isTenantPortal ? 'Master Tenant' : 'Empresa'}
                </span>
              </div>
              <span
                style={{ color: isDarkHeader ? '#a5b4fc' : brand.primaryColor }}
                className="text-xs font-mono truncate"
              >
                {brand.subtitle}
              </span>
            </div>
          </a>
        </div>

        {/* Navegación + Botón Modo Oscuro/Claro */}
        <nav
          className={`flex items-center space-x-3 sm:space-x-5 text-sm font-medium ${
            isDarkHeader ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          {/* Botón Modificable Oscuro / Claro */}
          <button
            type="button"
            onClick={toggleTheme}
            title="Cambiar entre Modo Claro y Modo Oscuro"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
              theme === 'dark'
                ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <span>{theme === 'dark' ? '☀️' : '🌙'}</span>
            <span className="hidden md:inline">{theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}</span>
          </button>

          {sessionEmail ? (
            <>
              {isTenantPortal ? (
                <>
                  <a href="/" className="hover:text-white transition-colors hidden sm:inline">
                    Consola
                  </a>
                  <a href="/tenants" className="hover:text-white transition-colors">
                    Empresas
                  </a>
                  <a href="/usuarios" className="hover:text-white transition-colors">
                    Usuarios
                  </a>
                  <a href="/configuracion" className="hover:text-white transition-colors">
                    Personalizar
                  </a>
                </>
              ) : (
                <>
                  <a href="/" className="hover:opacity-80 transition-opacity hidden sm:inline">
                    Mi Panel
                  </a>
                  <a href="/verificar" className="hover:opacity-80 transition-opacity">
                    Verificar Pago
                  </a>
                  <a href="/configuracion" className="hover:opacity-80 transition-opacity">
                    Personalizar
                  </a>
                </>
              )}
              <div
                className={`h-4 w-px mx-1 ${
                  isDarkHeader ? 'bg-slate-700' : 'bg-slate-200'
                }`}
              />
              <div className="flex items-center gap-2">
                <span
                  className={`hidden lg:inline-block text-xs px-2 py-1 rounded-md font-mono ${
                    isDarkHeader
                      ? 'bg-slate-800 text-indigo-300'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                  title={sessionEmail}
                >
                  {sessionEmail.split('@')[0]}
                </span>
                <LogoutButton />
              </div>
            </>
          ) : (
            <>
              <a href="/login" className="hover:opacity-80 transition-opacity">
                Iniciar Sesión
              </a>
              <a
                href="/registro"
                style={{ backgroundColor: brand.primaryColor }}
                className="text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90 shadow-sm"
              >
                + Registro
              </a>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
