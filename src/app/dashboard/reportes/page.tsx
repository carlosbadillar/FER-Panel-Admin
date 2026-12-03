'use client';

import { useMemo, useState } from 'react';
import { deleteDoc, doc, updateDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Mail,
  MessageSquareWarning,
  RotateCcw,
  Search,
  Smartphone,
  Trash2,
  User,
} from 'lucide-react';
import clsx from 'clsx';
import { db } from '@/lib/firebase';
import { useReportes } from '@/hooks/useColecciones';
import { formatFechaHora } from '@/lib/anuncioUtils';
import type { ReporteApp } from '@/types';

type Filtro = 'todos' | 'pendientes' | 'resueltos';

function fechaDeReporte(r: ReporteApp): Date | null {
  if (typeof r.timestampMillis === 'number' && r.timestampMillis > 0) {
    return new Date(r.timestampMillis);
  }
  if (r.fecha && typeof r.fecha === 'object' && 'toDate' in r.fecha) {
    return r.fecha.toDate();
  }
  if (typeof r.fecha === 'string') {
    const d = new Date(r.fecha);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}

export default function ReportesPage() {
  const { data, loading, error } = useReportes(150);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const ordenados = useMemo(
    () =>
      [...data].sort(
        (a, b) => (fechaDeReporte(b)?.getTime() ?? 0) - (fechaDeReporte(a)?.getTime() ?? 0)
      ),
    [data]
  );

  const pendientes = useMemo(() => ordenados.filter((r) => !r.resuelto).length, [ordenados]);
  const resueltos = ordenados.length - pendientes;

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return ordenados.filter((r) => {
      if (filtro === 'pendientes' && r.resuelto) return false;
      if (filtro === 'resueltos' && !r.resuelto) return false;
      if (!q) return true;
      const hay = `${r.categoria ?? ''} ${r.descripcion ?? ''} ${r.contacto ?? ''} ${r.tipoUsuario ?? ''} ${r.dispositivo ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [ordenados, filtro, busqueda]);

  async function toggleResuelto(r: ReporteApp) {
    setActionError(null);
    setBusyId(r.id);
    try {
      await updateDoc(doc(db, 'reportes', r.id), { resuelto: !r.resuelto });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo actualizar el reporte.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleEliminar(r: ReporteApp) {
    if (!window.confirm('¿Eliminar este reporte definitivamente?')) return;
    setActionError(null);
    setBusyId(r.id);
    try {
      await deleteDoc(doc(db, 'reportes', r.id));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo eliminar el reporte.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="badge-blue">SOPORTE Y FEEDBACK</span>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">Reportes de la App</h1>
        <p className="text-sm text-gray-400 mt-1">
          Incidencias, dudas y comentarios enviados en tiempo real por becarios y aspirantes desde la app móvil
        </p>
      </div>

      {/* KPIs rápidos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="kpi-card">
          <div className="absolute top-4 right-4 w-10 h-10 bg-fer-blue rounded-xl flex items-center justify-center">
            <MessageSquareWarning className="w-5 h-5 text-white" />
          </div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Total de Reportes</p>
          <p className="text-3xl font-bold text-gray-900">{loading ? '—' : ordenados.length}</p>
        </div>

        <div className="kpi-card">
          <div className="absolute top-4 right-4 w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center">
            <Clock className="w-5 h-5 text-white" />
          </div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Pendientes</p>
          <p className="text-3xl font-bold text-gray-900">{loading ? '—' : pendientes}</p>
        </div>

        <div className="kpi-card">
          <div className="absolute top-4 right-4 w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-white" />
          </div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Resueltos</p>
          <p className="text-3xl font-bold text-gray-900">{loading ? '—' : resueltos}</p>
        </div>
      </div>

      {/* Lista de reportes */}
      <div className="bg-white rounded-xl border border-gray-100">
        <div className="p-6 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gray-100">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar categoría, texto o contacto…"
              className="input pl-9 py-1.5 w-64"
            />
          </div>
          <div className="flex border border-gray-200 rounded-lg overflow-hidden text-sm">
            {([
              ['todos', 'Todos'],
              ['pendientes', 'Pendientes'],
              ['resueltos', 'Resueltos'],
            ] as [Filtro, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFiltro(key)}
                className={clsx(
                  'px-4 py-1.5 font-medium transition',
                  filtro === key
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'bg-gray-50 text-gray-400 hover:text-gray-600'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {(error || actionError) && (
          <p role="alert" className="mx-6 mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {actionError ?? `No se pudieron cargar los reportes: ${error}`}
          </p>
        )}

        {loading ? (
          <p className="px-6 py-10 text-center text-sm text-gray-400">Cargando reportes…</p>
        ) : visibles.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-gray-400">
            No hay reportes en esta vista.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {visibles.map((r) => {
              const busy = busyId === r.id;
              const fecha = fechaDeReporte(r);
              return (
                <li key={r.id} className="p-6 hover:bg-gray-50/50 transition">
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-fer-blue">
                          {r.categoria || 'General'}
                        </span>
                        <span
                          className={clsx(
                            'px-2.5 py-0.5 rounded-full text-xs font-medium',
                            r.resuelto
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          )}
                        >
                          {r.resuelto ? 'Resuelto' : 'Pendiente'}
                        </span>
                        <span className="text-xs text-gray-400">
                          {fecha ? formatFechaHora(fecha) : typeof r.fecha === 'string' ? r.fecha : '—'}
                        </span>
                      </div>

                      <p className="text-sm text-gray-800 whitespace-pre-wrap break-words">
                        {r.descripcion}
                      </p>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 pt-1">
                        {r.tipoUsuario && (
                          <span className="inline-flex items-center gap-1 capitalize">
                            <User className="w-3.5 h-3.5 text-gray-400" />
                            {r.tipoUsuario}
                          </span>
                        )}
                        {r.contacto && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-gray-400" />
                            {r.contacto}
                          </span>
                        )}
                        {r.dispositivo && (
                          <span className="inline-flex items-center gap-1">
                            <Smartphone className="w-3.5 h-3.5 text-gray-400" />
                            {r.dispositivo}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleResuelto(r)}
                        className={clsx(
                          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition disabled:opacity-50',
                          r.resuelto
                            ? 'border-gray-200 text-gray-600 hover:bg-gray-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        )}
                      >
                        {r.resuelto ? (
                          <>
                            <RotateCcw className="w-3.5 h-3.5" /> Reabrir
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Marcar resuelto
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        title="Eliminar reporte"
                        disabled={busy}
                        onClick={() => handleEliminar(r)}
                        className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
