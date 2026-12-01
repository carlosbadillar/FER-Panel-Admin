'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  Smartphone,
  Users,
} from 'lucide-react';
import clsx from 'clsx';
import { useAnuncios } from '@/hooks/useAnuncios';
import { useNotificaciones } from '@/hooks/useColecciones';
import { reenviarPushAnuncio } from '@/services/anuncios';
import { solicitarNotificacion } from '@/services/notificaciones';
import { formatFechaHora, isProgramado, isVisible, toDate, toDatetimeLocal } from '@/lib/anuncioUtils';
import { AUDIENCIAS, type Audiencia, type EstadoNotificacion } from '@/types';

const BADGE_ESTADO: Record<EstadoNotificacion, string> = {
  pendiente: 'bg-blue-50 text-fer-blue',
  programada: 'bg-amber-50 text-amber-700',
  enviada: 'bg-emerald-50 text-emerald-700',
  error: 'bg-red-50 text-red-600',
};

const LABEL_ESTADO: Record<EstadoNotificacion, string> = {
  pendiente: 'En cola FCM',
  programada: 'Programada',
  enviada: 'Enviada',
  error: 'Error',
};

export default function NotificacionesPage() {
  const { data: anuncios, loading: loadingAnuncios } = useAnuncios(100);
  const { data: historial } = useNotificaciones(30);

  const publicados = useMemo(() => anuncios.filter((a) => isVisible(a)), [anuncios]);
  const todosConPush = useMemo(
    () => anuncios.filter((a) => a.estado === 'publicado'),
    [anuncios]
  );

  const [anuncioId, setAnuncioId] = useState<string>('');
  const [titulo, setTitulo] = useState('');
  const [cuerpo, setCuerpo] = useState('');
  const [audiencias, setAudiencias] = useState<Audiencia[]>(['becarios']);
  const [programar, setProgramar] = useState(false);
  const [fechaProg, setFechaProg] = useState(() =>
    toDatetimeLocal(new Date(Date.now() + 60 * 60 * 1000))
  );
  const [enviando, setEnviando] = useState(false);
  const [reenviandoId, setReenviandoId] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; texto: string } | null>(null);

  function seleccionarAnuncio(id: string) {
    setAnuncioId(id);
    const encontrado = publicados.find((a) => a.id === id);
    if (encontrado) {
      setTitulo(encontrado.titulo);
      setCuerpo(encontrado.resumen || encontrado.descripcion.slice(0, 140));
      setAudiencias(encontrado.audiencias);
    }
  }

  function toggleAudiencia(a: Audiencia) {
    setAudiencias((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  }

  async function handleReenviar(id: string, nombre: string) {
    setReenviandoId(id);
    setMensaje(null);
    try {
      await reenviarPushAnuncio(id, nombre);
      setMensaje({
        tipo: 'ok',
        texto: `«${nombre}» marcado en cola (notificado: false). El Worker despachará el push en breve.`,
      });
    } catch (err) {
      setMensaje({
        tipo: 'err',
        texto: err instanceof Error ? err.message : 'No se pudo reenviar la notificación.',
      });
    } finally {
      setReenviandoId(null);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    if (!titulo.trim()) return setMensaje({ tipo: 'err', texto: 'El título es obligatorio.' });
    if (!cuerpo.trim()) return setMensaje({ tipo: 'err', texto: 'El mensaje es obligatorio.' });
    if (audiencias.length === 0) return setMensaje({ tipo: 'err', texto: 'Elige al menos un segmento.' });

    let fechaDestino: Date | null = null;
    if (programar) {
      const d = new Date(fechaProg);
      if (isNaN(d.getTime()) || d <= new Date()) {
        return setMensaje({ tipo: 'err', texto: 'La hora programada debe ser futura.' });
      }
      fechaDestino = d;
    }

    setEnviando(true);
    try {
      // Si está vinculado a un anuncio publicado y es inmediato, activa el Worker real sobre ese anuncio
      if (anuncioId && !fechaDestino) {
        await reenviarPushAnuncio(anuncioId, titulo);
      }
      // Y registra también la campaña en `notificaciones` (para historial / Cloud Functions)
      await solicitarNotificacion({
        titulo,
        cuerpo,
        anuncioId: anuncioId || null,
        audiencias,
        programadaPara: fechaDestino,
      }).catch((err) => {
        if (!anuncioId) throw err;
        console.warn('[FER Conecta] Historial notificaciones pendiente de reglas:', err?.message);
      });

      setMensaje({
        tipo: 'ok',
        texto: fechaDestino
          ? 'Campaña programada correctamente.'
          : anuncioId
            ? 'Push activado: el Worker enviará la alerta con enlace directo al anuncio.'
            : 'Campaña registrada en cola de Firebase Cloud Messaging.',
      });
      if (!anuncioId) {
        setTitulo('');
        setCuerpo('');
      }
    } catch (err) {
      setMensaje({
        tipo: 'err',
        texto: err instanceof Error ? err.message : 'No se pudo registrar la notificación.',
      });
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="badge-blue">FIREBASE CLOUD MESSAGING</span>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">Notificaciones Push</h1>
        <p className="text-sm text-gray-400 mt-1">
          Monitoreo de despacho automático al publicar (<code className="font-mono">becarios</code> /{' '}
          <code className="font-mono">aspirantes</code>) y redactor de alertas dirigidas
        </p>
      </div>

      {mensaje && (
        <div
          className={clsx(
            'rounded-lg px-4 py-3 text-sm flex items-start gap-2',
            mensaje.tipo === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-100'
              : 'bg-red-50 text-red-700 border border-red-200'
          )}
        >
          {mensaje.tipo === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          )}
          <span>{mensaje.texto}</span>
        </div>
      )}

      {/* Compositor + Vista previa */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-3 bg-white rounded-xl border border-gray-100 p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
            <Bell className="w-4 h-4 text-fer-blue" /> Redactar / Reenviar alerta push
          </h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Vincular a un anuncio publicado
            </label>
            <select
              value={anuncioId}
              onChange={(e) => seleccionarAnuncio(e.target.value)}
              className="input"
            >
              <option value="">— Mensaje libre (sin vínculo) —</option>
              {publicados.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.titulo}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">Título de la notificación *</label>
              <span className="text-xs text-gray-400">{titulo.length}/120</span>
            </div>
            <input
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              maxLength={120}
              placeholder="Ej. Hoy cierra la convocatoria de renovación"
              className="input"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <label className="text-sm font-medium text-gray-700">Cuerpo del mensaje *</label>
              <span className="text-xs text-gray-400">{cuerpo.length}/300</span>
            </div>
            <textarea
              value={cuerpo}
              onChange={(e) => setCuerpo(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder="Sube tu constancia antes de las 23:59 h desde la app FER Conecta."
              className="input resize-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Segmento destino (Temas FCM) *
            </label>
            <div className="flex gap-2">
              {AUDIENCIAS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAudiencia(a)}
                  className={clsx(
                    'flex-1 px-3 py-2 rounded-lg border text-sm font-medium capitalize transition',
                    audiencias.includes(a)
                      ? 'border-fer-blue bg-blue-50 text-fer-blue'
                      : 'border-gray-200 text-gray-500 hover:border-gray-300'
                  )}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-1 space-y-3">
            <label className="flex items-center gap-2.5 text-sm text-gray-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={programar}
                onChange={(e) => setProgramar(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-fer-blue focus:ring-fer-blue"
              />
              Programar envío para más tarde
            </label>
            {programar && (
              <input
                type="datetime-local"
                value={fechaProg}
                onChange={(e) => setFechaProg(e.target.value)}
                className="input"
              />
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={enviando}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-fer-blue hover:bg-fer-blue-dark text-white font-semibold rounded-lg text-sm shadow-sm transition disabled:opacity-50"
            >
              {programar ? <Clock className="w-4 h-4" /> : <Send className="w-4 h-4" />}
              {enviando ? 'Procesando…' : programar ? 'Programar Push' : 'Enviar Push Ahora'}
            </button>
          </div>
        </form>

        {/* Vista previa móvil */}
        <div className="xl:col-span-2 bg-gradient-to-br from-slate-900 to-slate-800 rounded-xl p-6 text-white flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4" /> Vista previa en Android / iOS
            </p>
            <div className="mt-6 bg-white/95 text-gray-900 rounded-2xl p-4 shadow-xl">
              <div className="flex items-center justify-between text-[11px] text-gray-400 mb-1.5">
                <span className="font-semibold text-fer-blue">FER CONECTA</span>
                <span>ahora</span>
              </div>
              <p className="text-sm font-semibold text-gray-900 line-clamp-2">
                {titulo.trim() || 'Título de tu notificación'}
              </p>
              <p className="text-xs text-gray-600 mt-1 line-clamp-3">
                {cuerpo.trim() || 'Aquí se mostrará el resumen del comunicado en la pantalla de bloqueo.'}
              </p>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-700/70 text-xs text-slate-300 space-y-1.5">
            <p className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              Temas destino: <strong className="capitalize">{audiencias.join(', ') || 'ninguno'}</strong>
            </p>
            {anuncioId && (
              <p className="text-slate-400 truncate">
                Deep-link: <code className="font-mono text-slate-200">anuncioId={anuncioId}</code>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Estado de despacho automático por anuncio (Worker Cloudflare) */}
      <div className="bg-white rounded-xl border border-gray-100">
        <div className="p-6 pb-3">
          <h3 className="text-base font-semibold text-gray-900">
            Estado de entrega automática por anuncio
          </h3>
          <p className="text-xs text-gray-400 mt-0.5">
            Sincronizado en vivo con los campos <code className="font-mono">notificado</code> y{' '}
            <code className="font-mono">notificadoEn</code> de cada anuncio publicado
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-gray-100 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                <th className="text-left px-6 py-3">Anuncio</th>
                <th className="text-left px-4 py-3">Audiencia</th>
                <th className="text-left px-4 py-3">Enviado el</th>
                <th className="text-center px-4 py-3">Estado Push</th>
                <th className="text-center px-6 py-3">Acción</th>
              </tr>
            </thead>
            <tbody>
              {loadingAnuncios ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-400">
                    Cargando anuncios…
                  </td>
                </tr>
              ) : todosConPush.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-400">
                    No hay anuncios publicados todavía.
                  </td>
                </tr>
              ) : (
                todosConPush.map((a) => {
                  const prog = isProgramado(a);
                  const enviado = a.notificado === true;
                  const pendienteWorker = a.notificado === false;
                  return (
                    <tr key={a.id} className="border-b border-gray-50">
                      <td className="px-6 py-3.5">
                        <p className="font-semibold text-gray-900">{a.titulo}</p>
                        <p className="text-xs text-gray-400 line-clamp-1">{a.resumen}</p>
                      </td>
                      <td className="px-4 py-3.5 capitalize text-gray-600">
                        {a.audiencias.join(', ')}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-gray-500 whitespace-nowrap">
                        {formatFechaHora(toDate(a.notificadoEn ?? a.publicarEn))}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {prog ? (
                          <span className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium bg-amber-50 text-amber-700">
                            Programada
                          </span>
                        ) : enviado ? (
                          <span className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700">
                            Enviada
                          </span>
                        ) : pendienteWorker ? (
                          <span className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium bg-blue-50 text-fer-blue">
                            En cola del Worker
                          </span>
                        ) : (
                          <span className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-600">
                            Anterior al Worker
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-center">
                        <button
                          type="button"
                          disabled={reenviandoId === a.id || prog}
                          onClick={() => handleReenviar(a.id, a.titulo)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-fer-blue hover:text-fer-blue-dark disabled:opacity-40"
                        >
                          <RefreshCw
                            className={clsx('w-3.5 h-3.5', reenviandoId === a.id && 'animate-spin')}
                          />
                          Reenviar
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Historial adicional de campañas libres (si existen) */}
      {historial.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100">
          <div className="p-6 pb-3">
            <h3 className="text-base font-semibold text-gray-900">Campañas adicionales registradas</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-gray-100 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                  <th className="text-left px-6 py-3">Mensaje</th>
                  <th className="text-left px-4 py-3">Segmento</th>
                  <th className="text-left px-4 py-3">Solicitado por</th>
                  <th className="text-left px-4 py-3">Fecha</th>
                  <th className="text-center px-6 py-3">Estado</th>
                </tr>
              </thead>
              <tbody>
                {historial.map((n) => (
                  <tr key={n.id} className="border-b border-gray-50">
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-gray-900">{n.titulo}</p>
                      <p className="text-xs text-gray-400 line-clamp-1">{n.cuerpo}</p>
                    </td>
                    <td className="px-4 py-3.5 capitalize text-gray-600">{n.audiencias.join(', ')}</td>
                    <td className="px-4 py-3.5 text-xs text-gray-500">{n.creadoPorEmail ?? n.creadoPor}</td>
                    <td className="px-4 py-3.5 text-xs text-gray-500 whitespace-nowrap">
                      {formatFechaHora(toDate(n.enviadoEn ?? n.programadaPara ?? n.creadoEn))}
                    </td>
                    <td className="px-6 py-3.5 text-center">
                      <span
                        title={n.error ?? ''}
                        className={clsx(
                          'inline-block rounded-full px-2.5 py-0.5 text-xs font-medium',
                          BADGE_ESTADO[n.estado]
                        )}
                      >
                        {LABEL_ESTADO[n.estado]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
