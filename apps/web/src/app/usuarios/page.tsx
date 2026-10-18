'use client';

import React, { useState, useEffect } from 'react';

export default function UsuariosPage() {
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<any[]>([]);
  const [tenants, setTenants] = useState<any[]>([]);
  const [filterMerchantId, setFilterMerchantId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Estado del formulario (Crear o Modificar usuario)
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState('ADMIN');
  const [formMerchantId, setFormMerchantId] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialMerchant = params.get('merchantId') || '';
    if (initialMerchant) {
      setFilterMerchantId(initialMerchant);
    }
    fetchTenants();
    fetchUsers(initialMerchant);
  }, []);

  const fetchTenants = async () => {
    try {
      const res = await fetch('/api/v1/admin/tenants');
      const data = await res.json();
      if (res.ok && data.tenants) {
        setTenants(data.tenants);
        if (data.tenants.length > 0 && !formMerchantId) {
          setFormMerchantId(data.tenants[0].id);
        }
      }
    } catch {}
  };

  const fetchUsers = async (merchantIdParam = '') => {
    setLoading(true);
    try {
      const url = merchantIdParam
        ? `/api/v1/admin/users?merchantId=${encodeURIComponent(merchantIdParam)}`
        : '/api/v1/admin/users';
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && data.users) {
        setUsers(data.users);
      } else {
        throw new Error(data.error || 'Error al cargar usuarios');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingUserId(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormRole('ADMIN');
    setFormMerchantId(filterMerchantId || (tenants[0]?.id ?? ''));
    setFormIsActive(true);
    setShowModal(true);
  };

  const openEditModal = (user: any) => {
    setEditingUserId(user.id);
    setFormName(user.name);
    setFormEmail(user.email);
    setFormPassword('');
    setFormRole(user.role || 'ADMIN');
    setFormMerchantId(user.merchantId);
    setFormIsActive(Boolean(user.isActive));
    setShowModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const method = editingUserId ? 'PUT' : 'POST';
      const payload = editingUserId
        ? {
            userId: editingUserId,
            name: formName,
            email: formEmail,
            ...(formPassword.trim() ? { password: formPassword } : {}),
            role: formRole,
            merchantId: formMerchantId,
            isActive: formIsActive,
          }
        : {
            name: formName,
            email: formEmail,
            password: formPassword,
            role: formRole,
            merchantId: formMerchantId,
            isActive: formIsActive,
          };

      const res = await fetch('/api/v1/admin/users', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar usuario');
      }

      setMessage(
        editingUserId
          ? `Usuario "${formName}" modificado exitosamente.`
          : `Usuario "${formName}" creado exitosamente.`
      );
      setShowModal(false);
      fetchUsers(filterMerchantId);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (user: any) => {
    const confirmed = window.confirm(
      `¿Estás seguro de eliminar al usuario "${user.name}" (${user.email})?`
    );
    if (!confirmed) return;

    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/v1/admin/users?userId=${encodeURIComponent(user.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo eliminar el usuario');
      }
      setMessage(`Usuario "${user.email}" eliminado correctamente.`);
      fetchUsers(filterMerchantId);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.merchantName && u.merchantName.toLowerCase().includes(q))
    );
  });

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            Gestión de Usuarios del Tenant y Empresas
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Crea, modifica contraseñas, asigna roles o elimina usuarios de cualquier empresa registrada
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="/tenants"
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors"
          >
            Ver Empresas
          </a>
          <button
            type="button"
            onClick={openCreateModal}
            className="brand-bg text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-all shadow-sm"
          >
            + Crear Nuevo Usuario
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

      {/* Modal Crear / Modificar Usuario */}
      {showModal && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border-2 border-indigo-500/40 shadow-xl space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                {editingUserId ? 'Modificar Usuario Existente' : 'Crear Nuevo Usuario'}
              </h2>
              <p className="text-xs text-slate-500">
                {editingUserId
                  ? 'Edita los datos de acceso, rol, empresa asignada o cambia su contraseña'
                  : 'Registra un nuevo usuario para el Tenant Maestro o para una empresa cliente'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="text-slate-400 hover:text-slate-600 text-sm font-bold px-2 py-1"
            >
              ✕ Cerrar
            </button>
          </div>

          <form onSubmit={handleSaveUser} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Ej. María Gómez"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                  Correo Electrónico (Login) *
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="usuario@empresa.com"
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                  {editingUserId
                    ? 'Nueva Contraseña (dejar en blanco para mantener actual)'
                    : 'Contraseña de Acceso *'}
                </label>
                <input
                  type="password"
                  required={!editingUserId}
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder={editingUserId ? '•••••••• (sin cambios)' : 'Mínimo 6 caracteres'}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                  Empresa Asignada (Tenant) *
                </label>
                <select
                  required
                  value={formMerchantId}
                  onChange={(e) => setFormMerchantId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm"
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.rif})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1.5">
                  Rol y Nivel de Permisos
                </label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="SUPERADMIN">SUPERADMIN (Control Total del Tenant)</option>
                  <option value="ADMIN">ADMIN (Administrador de Empresa)</option>
                  <option value="OPERATOR">OPERATOR (Verificador de Pagos)</option>
                  <option value="VIEWER">VIEWER (Solo Lectura / Auditoría)</option>
                </select>
              </div>

              <div className="flex items-center pt-6">
                <label className="flex items-center gap-2.5 cursor-pointer text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <span>Usuario Activo (Permitir inicio de sesión)</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="brand-bg px-6 py-2.5 rounded-xl text-white text-sm font-semibold shadow-sm disabled:opacity-50"
              >
                {saving
                  ? 'Guardando...'
                  : editingUserId
                  ? 'Guardar Cambios del Usuario'
                  : 'Crear Usuario'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Barra de Filtros y Búsqueda */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="w-full sm:w-1/2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar usuario por nombre, correo o empresa..."
            className="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm"
          />
        </div>
        <div className="w-full sm:w-auto flex items-center gap-2">
          <span className="text-xs font-semibold uppercase text-slate-500 whitespace-nowrap">
            Filtrar Empresa:
          </span>
          <select
            value={filterMerchantId}
            onChange={(e) => {
              setFilterMerchantId(e.target.value);
              fetchUsers(e.target.value);
            }}
            className="w-full sm:w-auto px-3 py-2 rounded-xl border border-slate-300 text-sm"
          >
            <option value="">Todas las empresas ({users.length})</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.rif})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabla de Usuarios */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-500 text-sm">Cargando usuarios...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-sm">
            No se encontraron usuarios registrados con ese criterio.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 font-semibold">
                  <th className="py-3.5 px-4">Usuario</th>
                  <th className="py-3.5 px-4">Correo (Login)</th>
                  <th className="py-3.5 px-4">Empresa Asignada</th>
                  <th className="py-3.5 px-4">Rol</th>
                  <th className="py-3.5 px-4">Estado</th>
                  <th className="py-3.5 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{u.name}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">{u.email}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: u.merchantColor || '#2563eb' }}
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        />
                        <span className="font-medium text-slate-700">{u.merchantName}</span>
                        <span className="text-xs font-mono text-slate-400">({u.merchantRif})</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-mono">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                          u.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {u.isActive ? 'Activo' : 'Suspendido'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                      >
                        Modificar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u)}
                        className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold border border-red-200 transition-colors"
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
