'use client';

import React, { useState } from 'react';
import { VENEZUELAN_BANKS } from '@verificador/core';

export default function ManualVerificationPage() {
  const [channel, setChannel] = useState<'PAGO_MOVIL' | 'TRANSFERENCIA'>('PAGO_MOVIL');
  const [amount, setAmount] = useState('100.00');
  const [originBank, setOriginBank] = useState('0134'); // Banesco por defecto
  const [ref4, setRef4] = useState('5678');
  const [ref6, setRef6] = useState('654321');
  const [phone, setPhone] = useState('04141234567');
  const [document, setDocument] = useState('V-12345678');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      // 1. Obtener primera cuenta bancaria activa
      const dashRes = await fetch('/api/v1/dashboard');
      const dashData = await dashRes.json();
      const accountId = dashData.bankAccounts?.[0]?.id;

      if (!accountId) {
        throw new Error('No se encontró una cuenta bancaria receptora registrada.');
      }

      const payload = {
        type: channel,
        bankAccountId: accountId,
        originBankCode: originBank,
        amount,
        paymentDate: new Date().toISOString(),
        ...(channel === 'PAGO_MOVIL'
          ? { referenceLast4: ref4, payerPhone: phone }
          : { referenceLast6: ref6, payerDocument: document }),
      };

      const res = await fetch('/api/v1/verifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Fallo en la verificación');
      }

      setResult(data.verification);
    } catch (err: any) {
      setError(err.message || 'Error inesperado al conectar con el servidor');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h1 className="text-xl font-bold text-slate-800">Verificación Manual de Pagos</h1>
        <p className="text-sm text-slate-500 mt-1">
          Consulta directamente contra la API del banco receptor (BDV o Mock Sandbox).
        </p>

        {/* Selector de Canal */}
        <div className="grid grid-cols-2 gap-3 mt-6 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setChannel('PAGO_MOVIL')}
            className={`py-2 text-sm font-semibold rounded-md transition-all ${
              channel === 'PAGO_MOVIL'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            📱 Pago Móvil (Últimos 4 Dígitos)
          </button>
          <button
            type="button"
            onClick={() => setChannel('TRANSFERENCIA')}
            className={`py-2 text-sm font-semibold rounded-md transition-all ${
              channel === 'TRANSFERENCIA'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            🏦 Transferencia (Últimos 6 Dígitos)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-6">
          {/* Monto */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Monto en VES</label>
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="100.00"
              className="w-full px-3 py-2 border rounded-lg text-slate-800 text-sm focus:ring-2 focus:ring-blue-500 font-mono"
              required
            />
          </div>

          {/* Banco Emisor */}
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">Banco Emisor (De dónde enviaron)</label>
            <select
              value={originBank}
              onChange={(e) => setOriginBank(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-slate-800 text-sm focus:ring-2 focus:ring-blue-500"
            >
              {Object.values(VENEZUELAN_BANKS).map((bank) => (
                <option key={bank.code} value={bank.code}>
                  {bank.code} - {bank.name}
                </option>
              ))}
            </select>
          </div>

          {channel === 'PAGO_MOVIL' ? (
            <>
              {/* Referencia 4 dígitos */}
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Últimos 4 Dígitos de Referencia
                </label>
                <input
                  type="text"
                  maxLength={8}
                  value={ref4}
                  onChange={(e) => setRef4(e.target.value)}
                  placeholder="5678"
                  className="w-full px-3 py-2 border rounded-lg text-slate-800 text-sm focus:ring-2 focus:ring-blue-500 font-mono"
                  required
                />
              </div>

              {/* Teléfono */}
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Número de Teléfono del Pagador
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="04141234567"
                  className="w-full px-3 py-2 border rounded-lg text-slate-800 text-sm focus:ring-2 focus:ring-blue-500 font-mono"
                  required
                />
              </div>
            </>
          ) : (
            <>
              {/* Referencia 6 dígitos */}
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Últimos 6 Dígitos de Referencia
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={ref6}
                  onChange={(e) => setRef6(e.target.value)}
                  placeholder="654321"
                  className="w-full px-3 py-2 border rounded-lg text-slate-800 text-sm focus:ring-2 focus:ring-blue-500 font-mono"
                  required
                />
              </div>

              {/* Cédula/RIF */}
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Cédula o RIF del Titular
                </label>
                <input
                  type="text"
                  value={document}
                  onChange={(e) => setDocument(e.target.value)}
                  placeholder="V-12345678"
                  className="w-full px-3 py-2 border rounded-lg text-slate-800 text-sm focus:ring-2 focus:ring-blue-500 font-mono"
                  required
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-4 rounded-lg text-sm transition-colors shadow-sm disabled:opacity-50"
          >
            {loading ? 'Consultando al Banco...' : 'Verificar Pago Ahora'}
          </button>
        </form>
      </div>

      {/* Resultados de la verificación */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm font-medium">
          ❌ {error}
        </div>
      )}

      {result && (
        <div
          className={`p-6 rounded-xl border shadow-sm ${
            result.status === 'CONFIRMED'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg">
              {result.status === 'CONFIRMED' ? '✅ Pago Verificado y Confirmado' : '⚠️ Pago No Encontrado'}
            </h3>
            <span className="font-mono text-xs bg-white/70 px-2 py-1 rounded">
              {result.executionTimeMs} ms
            </span>
          </div>

          <p className="text-sm mt-2">
            {result.status === 'CONFIRMED'
              ? 'El banco receptor confirmó la recepción de los fondos satisfactoriamente.'
              : result.errorMessage || 'No se localizó un movimiento que coincida con los datos suministrados.'}
          </p>

          {result.matchedMovement && (
            <div className="mt-4 p-3 bg-white/80 rounded-lg text-xs space-y-1 font-mono border border-emerald-100">
              <p><strong>Referencia Banco:</strong> {result.matchedMovement.reference}</p>
              <p><strong>Monto:</strong> {result.matchedMovement.amount} VES</p>
              <p><strong>Banco Origen:</strong> {result.matchedMovement.originBankCode} ({result.matchedMovement.originBankName})</p>
              <p><strong>Fecha Operación:</strong> {new Date(result.matchedMovement.movementDate).toLocaleString('es-VE')}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
