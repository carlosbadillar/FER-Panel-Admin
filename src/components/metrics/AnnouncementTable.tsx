'use client';

import { useMemo, useState } from 'react';
import { Archive, Bell, Bookmark, CalendarClock, CalendarPlus, Heart, Paperclip, Pencil, Search, Send, Trash2, Users } from 'lucide-react';
import clsx from 'clsx';
import { useAnuncios } from '@/hooks/useAnuncios';
import {
  archivarAnuncio,
  eliminarAnuncio,
  publicarAnuncio,
} from '@/services/anuncios';
import { solicitarNotificacion } from '@/services/notificaciones';
import { formatFechaCorta, formatFechaHora, isProgramado, isVisible, toDate } from '@/lib/anuncioUtils';
import type { Anuncio, EstadoAnuncio } from '@/types';

type Tab = 'todos' | 'activos' | 'programados' | 'borradores' | 'archivados';

const tabs: { key: Tab; label: string }[] = [
  { key: 'todos', label: 'Todos' },
  { key: 'activos', label: 'Activos' },
  { key: 'programados', label: 'Programados' },
  { key: 'borradores', label: 'Borradores' },
  { key: 'archivados', label: 'Archivados' },
];

const ESTADO_LABEL: Record<EstadoAnuncio, string> = {
  borrador: 'Borrador',
  publicado: 'Publicado',
  archivado: 'Archivado',
};

const ESTADO_BADGE: Record<EstadoAnuncio, string> = {
  borrador: 'bg-gray-100 text-gray-600',
  publicado: 'bg-emerald-50 text-emerald-700',
  archivado: 'bg-amber-50 text-amber-700',
};

const ESTADO_DOT: Record<EstadoAnuncio, string> = {
  borrador: 'bg-gray-300',
  publicado: 'bg-emerald-500',
  archivado: 'bg-amber-500',
};

function matchesTab(a: Anuncio, tab: Tab) {
  if (tab === 'activos') return isVisible(a);
  if (tab === 'programados') return isProgramado(a);
  if (tab === 'borradores') return a.estado === 'borrador';
  if (tab === 'archivados') return a.estado === 'archivado';
  return true;
}

function matchesSearch(a: Anuncio, q: string) {
  if (!q) return true;
  const hay = `${a.titulo} ${a.resumen} ${(a.tags ?? []).join(' ')}`.toLowerCase();
  return hay.includes(q.toLowerCase());
}

interface Props {
  /** Abre el formulario de edición (AnuncioForm) para este anuncio */
  onEdit?: (anuncio: Anuncio) => void;
  /** Modo compacto para el dashboard: sin pestañas ni buscador, solo los N más recientes */
  limit?: number;
  title?: string;
  subtitle?: string;
  /** Búsqueda inicial (p. ej. desde el buscador del header: /dashboard/anuncios?q=...) */
  initialSearch?: string;
}

export default function AnnouncementTable({
  onEdit,
  limit,
  title = 'Anuncios',
  subtitle = 'Comunicados oficiales para becarios y aspirantes',
  initialSearch = '',
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>('todos');
  const [search, setSearch] = useState(initialSearch);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<Anuncio | null>(null);
  const [pushEnviado, setPushEnviado] = useState(false);

  const { data, loading, error } = useAnuncios();
  const compact = typeof limit === 'number';

  const rows = useMemo(() => {
    const filtered = data.filter((a) => matchesTab(a, activeTab) && matchesSearch(a, search.trim()));
    return compact ? filtered.slice(0, limit) : filtered;
  }, [data, activeTab, search, compact, limit]);

  async function run(id: string, fn: () => Promise<void>) {
    setActionError(null);
    setBusyId(id);
    try {
      await fn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo completar la acción.');
    } finally {
      setBusyId(null);
    }
  }

  function handlePublicar(a: Anuncio) {
    const destino = a.audiencias.join(' y ');
    if (!window.confirm(`El anuncio será visible y enviará push automático a: ${destino}. ¿Publicar?`)) return;
    run(a.id, async () => {
      await publicarAnuncio(a.id, a.titulo);
      setPushEnviado(true);
      setAviso(a);
    });
  }

  function handleEnviarPush(a: Anuncio) {
    run(a.id, async () => {
      await solicitarNotificacion({
        titulo: a.titulo,
        cuerpo: a.resumen || a.descripcion.slice(0, 140),
        anuncioId: a.id,
        audiencias: a.audiencias,
        segmentos: a.segmentos,
      });
      setPushEnviado(true);
    });
  }

  function handleArchivar(a: Anuncio) {
    if (!window.confirm('El anuncio dejará de verse en la app. ¿Archivar?')) return;
    run(a.id, () => archivarAnuncio(a.id, a.titulo));
  }

  function handleEliminar(a: Anuncio) {
    if (!window.confirm(`¿Eliminar «${a.titulo}» definitivamente? No se puede deshacer.`)) return;
    run(a.id, () => eliminarAnuncio(a));
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100">
      <div className="p-6 pb-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          <p className="text-sm text-gray-400 mt-0.5">{subtitle}</p>
        </div>
        {!compact && (
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar anuncio o etiqueta…"
            className="input pl-9 py-1.5 w-56"
          />
        </div>
        <div className="flex border border-gray-200 rounded-lg overflow-hidden text-sm">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={clsx(
                'px-4 py-1.5 font-medium transition',
                activeTab === tab.key
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'bg-gray-50 text-gray-400 hover:text-gray-600'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        </div>
        )}
      </div>

      {aviso && (
        <div className="mx-6 mt-4 rounded-lg border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-900">
          <p className="font-semibold">«{aviso.titulo}» ya es visible en la app.</p>
          <p className="mt-1">
            {pushEnviado
              ? `Notificación push automática encolada para ${aviso.audiencias.join(' y ')} (vía Worker + FCM).`
              : `¿Quieres avisar a ${aviso.audiencias.join(' y ')} con una notificación push?`}
          </p>
          <div className="mt-2 flex gap-3">
            {!pushEnviado && (
              <button
                type="button"
                disabled={busyId === aviso.id}
                className="inline-flex items-center gap-1.5 font-medium underline disabled:opacity-50"
                onClick={() => handleEnviarPush(aviso)}
              >
                <Bell className="w-3.5 h-3.5" /> Enviar push ahora
              </button>
            )}
            <button type="button" className="font-medium underline" onClick={() => setAviso(null)}>
              Cerrar
            </button>
          </div>
        </div>
      )}

      {(error || actionError) && (
        <p role="alert" className="mx-6 mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError ?? `No se pudieron cargar los anuncios: ${error}`}
        </p>
      )}

      <div className="overflow-x-auto mt-4">
        <table className="w-full">
          <thead>
            <tr className="border-y border-gray-100">
              <th className="text-left px-6 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Anuncio
              </th>
              <th className="text-left px-4 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Fecha
              </th>
              <th className="text-left px-4 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Audiencia
              </th>
              <th className="text-center px-4 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Interacción
              </th>
              <th className="text-center px-4 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Estado
              </th>
              <th className="text-center px-4 py-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-sm text-gray-400">
                  Cargando anuncios…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-sm text-gray-400">
                  No hay anuncios en esta vista.
                </td>
              </tr>
            ) : (
              rows.map((a) => {
                const busy = busyId === a.id;
                return (
                  <tr key={a.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className={clsx('w-3 h-3 rounded-full flex-shrink-0', ESTADO_DOT[a.estado])} />
                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {a.titulo}
                            {a.prioridad === 'urgente' && (
                              <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-red-600">
                                Urgente
                              </span>
                            )}
                            {a.isFeatured && (
                              <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-fer-blue">
                                Destacado
                              </span>
                            )}
                            {a.fechaEvento && (
                              <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-700">
                                Evento
                              </span>
                            )}
                            {(a.adjuntos?.length ?? 0) > 0 && (
                              <span title={`${a.adjuntos?.length} adjunto(s)`} className="ml-2 inline-flex items-center text-gray-400">
                                <Paperclip className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{a.resumen}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500 whitespace-nowrap">
                      {formatFechaCorta(toDate(a.fecha))}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-1.5 text-sm text-gray-600">
                        <Users className="w-4 h-4 text-gray-400" />
                        <span className="capitalize">{a.audiencias.join(', ')}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-center gap-3 text-sm text-gray-600 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1" title="Likes">
                          <Heart className="w-4 h-4 text-rose-400" />
                          {(a.likes ?? 0).toLocaleString('es-MX')}
                        </span>
                        <span className="inline-flex items-center gap-1" title="Guardados">
                          <Bookmark className="w-4 h-4 text-amber-400" />
                          {(a.guardados ?? 0).toLocaleString('es-MX')}
                        </span>
                        {a.fechaEvento && (
                          <span className="inline-flex items-center gap-1" title="Agendados en calendario">
                            <CalendarPlus className="w-4 h-4 text-emerald-500" />
                            {(a.agendados ?? 0).toLocaleString('es-MX')}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center">
                      {isProgramado(a) ? (
                        <span
                          title={`Se publica el ${formatFechaHora(toDate(a.publicarEn))}`}
                          className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium bg-blue-50 text-fer-blue whitespace-nowrap"
                        >
                          <CalendarClock className="w-3 h-3" />
                          {formatFechaHora(toDate(a.publicarEn))}
                        </span>
                      ) : (
                      <span
                        className={clsx(
                          'inline-block rounded-full px-2.5 py-0.5 text-xs font-medium',
                          ESTADO_BADGE[a.estado]
                        )}
                      >
                        {ESTADO_LABEL[a.estado]}
                      </span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-center gap-1">
                        {onEdit && (
                          <button
                            type="button"
                            title="Editar"
                            disabled={busy}
                            onClick={() => onEdit(a)}
                            className="p-1.5 rounded text-gray-400 hover:text-fer-blue hover:bg-gray-100 transition disabled:opacity-40"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {(a.estado !== 'publicado' || isProgramado(a)) && (
                          <button
                            type="button"
                            title={
                              isProgramado(a)
                                ? 'Publicar ahora'
                                : a.estado === 'archivado'
                                  ? 'Republicar'
                                  : 'Publicar'
                            }
                            disabled={busy}
                            onClick={() => handlePublicar(a)}
                            className="p-1.5 rounded text-gray-400 hover:text-emerald-600 hover:bg-gray-100 transition disabled:opacity-40"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        )}
                        {a.estado === 'publicado' && (
                          <button
                            type="button"
                            title="Archivar"
                            disabled={busy}
                            onClick={() => handleArchivar(a)}
                            className="p-1.5 rounded text-gray-400 hover:text-amber-600 hover:bg-gray-100 transition disabled:opacity-40"
                          >
                            <Archive className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Eliminar"
                          disabled={busy}
                          onClick={() => handleEliminar(a)}
                          className="p-1.5 rounded text-gray-400 hover:text-red-600 hover:bg-gray-100 transition disabled:opacity-40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="px-6 py-4 flex items-center gap-2 text-sm text-gray-400 border-t border-gray-100">
        <span className="w-2 h-2 bg-emerald-500 rounded-full" />
        Mostrando {rows.length} anuncio{rows.length === 1 ? '' : 's'}
        {compact && data.length > rows.length && ` de ${data.length}`}
      </div>
    </div>
  );
}