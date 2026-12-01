'use client';

import { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Users,
} from 'lucide-react';
import clsx from 'clsx';
import { useAnuncios } from '@/hooks/useAnuncios';
import AnuncioForm from '@/components/anuncios/AnuncioForm';
import { formatFechaHora, isEvento, isProgramado, toDate } from '@/lib/anuncioUtils';
import type { Anuncio } from '@/types';

const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function claveDia(d: Date) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export default function EventosPage() {
  const { data, loading } = useAnuncios(200);
  const hoy = new Date();
  const [cursorMes, setCursorMes] = useState(() => new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const [diaSeleccionado, setDiaSeleccionado] = useState<string | null>(null);
  const [formState, setFormState] = useState<null | 'nuevo' | Anuncio>(null);

  const eventos = useMemo(
    () =>
      data
        .filter((a) => isEvento(a) && a.estado !== 'archivado')
        .sort((a, b) => {
          const da = (toDate(a.fechaEvento) ?? toDate(a.fecha))?.getTime() ?? 0;
          const db = (toDate(b.fechaEvento) ?? toDate(b.fecha))?.getTime() ?? 0;
          return da - db;
        }),
    [data]
  );

  const programados = useMemo(
    () =>
      data
        .filter((a) => isProgramado(a))
        .sort((a, b) => (toDate(a.publicarEn)?.getTime() ?? 0) - (toDate(b.publicarEn)?.getTime() ?? 0)),
    [data]
  );

  const proximos = useMemo(() => {
    const inicioHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    return eventos.filter((a) => {
      const d = toDate(a.fechaEvento) ?? toDate(a.fecha);
      return !!d && d >= inicioHoy;
    });
  }, [eventos, hoy]);

  const totalAgendados = useMemo(
    () => eventos.reduce((sum, a) => sum + (a.agendados ?? 0), 0),
    [eventos]
  );

  // Mapa día -> eventos de ese día
  const porDia = useMemo(() => {
    const map = new Map<string, Anuncio[]>();
    for (const ev of eventos) {
      const d = toDate(ev.fechaEvento) ?? toDate(ev.fecha);
      if (!d) continue;
      const k = claveDia(d);
      map.set(k, [...(map.get(k) ?? []), ev]);
    }
    return map;
  }, [eventos]);

  // Celdas del mes actual (empezando en lunes)
  const celdas = useMemo(() => {
    const year = cursorMes.getFullYear();
    const month = cursorMes.getMonth();
    const primerDia = new Date(year, month, 1);
    const offsetLunes = (primerDia.getDay() + 6) % 7;
    const diasEnMes = new Date(year, month + 1, 0).getDate();
    const arr: (Date | null)[] = Array(offsetLunes).fill(null);
    for (let d = 1; d <= diasEnMes; d++) arr.push(new Date(year, month, d));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [cursorMes]);

  const nombreMes = cursorMes.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  const listaVisible = diaSeleccionado ? porDia.get(diaSeleccionado) ?? [] : proximos;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <span className="badge-blue">AGENDA INSTITUCIONAL</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-2">Eventos y Agenda</h1>
          <p className="text-sm text-gray-400 mt-1">
            Calendario de convocatorias, talleres, sesiones y seguimiento de eventos agendados en la app
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormState('nuevo')}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-fer-blue hover:bg-fer-blue-dark text-white font-semibold rounded-lg transition shadow-sm text-sm"
        >
          <Plus className="w-4 h-4" />
          Nuevo evento / anuncio
        </button>
      </div>

      {/* KPIs rápidos de eventos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="kpi-card">
          <div className="absolute top-4 right-4 w-10 h-10 bg-fer-blue rounded-xl flex items-center justify-center">
            <CalendarDays className="w-5 h-5 text-white" />
          </div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Próximos Eventos</p>
          <p className="text-3xl font-bold text-gray-900 mb-1">{loading ? '—' : proximos.length}</p>
          <p className="text-xs text-gray-400">{eventos.length} eventos registrados en total</p>
        </div>

        <div className="kpi-card">
          <div className="absolute top-4 right-4 w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center">
            <CalendarCheck className="w-5 h-5 text-white" />
          </div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Agendados por Becarios</p>
          <p className="text-3xl font-bold text-gray-900 mb-1">
            {loading ? '—' : totalAgendados.toLocaleString('es-MX')}
          </p>
          <p className="text-xs text-gray-400">Usuarios que guardaron eventos en su calendario</p>
        </div>

        <div className="kpi-card">
          <div className="absolute top-4 right-4 w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center">
            <CalendarClock className="w-5 h-5 text-white" />
          </div>
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Publicaciones Programadas</p>
          <p className="text-3xl font-bold text-gray-900 mb-1">{loading ? '—' : programados.length}</p>
          <p className="text-xs text-gray-400">Comunicados listos para salir automáticamente</p>
        </div>
      </div>

      {/* Calendario + Lista */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        {/* Calendario mensual */}
        <div className="xl:col-span-3 bg-white rounded-xl border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-gray-900 capitalize">{nombreMes}</h2>
            <div className="flex items-center gap-1">
              {diaSeleccionado && (
                <button
                  type="button"
                  onClick={() => setDiaSeleccionado(null)}
                  className="mr-2 text-xs text-fer-blue hover:underline font-medium"
                >
                  Ver todos los próximos
                </button>
              )}
              <button
                type="button"
                onClick={() => setCursorMes(new Date(cursorMes.getFullYear(), cursorMes.getMonth() - 1, 1))}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorMes(new Date(hoy.getFullYear(), hoy.getMonth(), 1))}
                className="px-2.5 py-1 rounded-lg text-xs font-medium text-gray-600 hover:bg-gray-100"
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => setCursorMes(new Date(cursorMes.getFullYear(), cursorMes.getMonth() + 1, 1))}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-gray-400 mb-2">
            {DIAS_SEMANA.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {celdas.map((fechaCelda, idx) => {
              if (!fechaCelda) return <div key={`empty-${idx}`} className="h-20 rounded-lg bg-gray-50/40" />;
              const k = claveDia(fechaCelda);
              const delDia = porDia.get(k) ?? [];
              const esHoy = k === claveDia(hoy);
              const activo = diaSeleccionado === k;

              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDiaSeleccionado(activo ? null : k)}
                  className={clsx(
                    'h-20 rounded-xl border p-2 text-left flex flex-col justify-between transition',
                    activo
                      ? 'border-fer-blue bg-blue-50/60 ring-2 ring-fer-blue/20'
                      : delDia.length > 0
                        ? 'border-emerald-200 bg-emerald-50/30 hover:border-emerald-300'
                        : 'border-gray-100 hover:bg-gray-50'
                  )}
                >
                  <span
                    className={clsx(
                      'inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold',
                      esHoy ? 'bg-fer-blue text-white' : 'text-gray-700'
                    )}
                  >
                    {fechaCelda.getDate()}
                  </span>
                  {delDia.length > 0 && (
                    <div className="space-y-0.5 overflow-hidden">
                      <p className="text-[11px] font-medium text-emerald-800 truncate">{delDia[0].titulo}</p>
                      {delDia.length > 1 && (
                        <p className="text-[10px] text-emerald-600 font-semibold">+{delDia.length - 1} más</p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Próximos eventos + Programados */}
        <div className="xl:col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-gray-100 p-6">
            <h3 className="text-base font-semibold text-gray-900">
              {diaSeleccionado ? 'Eventos del día seleccionado' : 'Próximos eventos'}
            </h3>
            <p className="text-xs text-gray-400 mt-0.5 mb-4">
              Con conteo en vivo de usuarios que lo agendaron en la app
            </p>

            {listaVisible.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">
                No hay eventos {diaSeleccionado ? 'en esta fecha' : 'próximos registrados'}.
              </p>
            ) : (
              <ul className="space-y-3">
                {listaVisible.slice(0, 8).map((ev) => {
                  const inicio = toDate(ev.fechaEvento) ?? toDate(ev.fecha);
                  const fin = toDate(ev.fechaFin);
                  return (
                    <li
                      key={ev.id}
                      className="rounded-xl border border-gray-100 p-3.5 hover:border-gray-200 transition"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">{ev.titulo}</p>
                          <div className="mt-1 space-y-1 text-xs text-gray-500">
                            <p className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-gray-400" />
                              {formatFechaHora(inicio)}
                              {fin && ` → ${formatFechaHora(fin)}`}
                            </p>
                            {ev.lugar && (
                              <p className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-gray-400" />
                                {ev.lugar}
                              </p>
                            )}
                            <p className="flex items-center gap-1.5 capitalize">
                              <Users className="w-3.5 h-3.5 text-gray-400" />
                              {ev.audiencias.join(', ')}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className="badge-green whitespace-nowrap" title="Usuarios que lo agendaron">
                            <CalendarCheck className="w-3 h-3" /> {ev.agendados ?? 0}
                          </span>
                          <button
                            type="button"
                            onClick={() => setFormState(ev)}
                            className="p-1.5 text-gray-400 hover:text-fer-blue rounded-lg hover:bg-gray-50"
                            title="Editar evento"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {programados.length > 0 && (
            <div className="bg-white rounded-xl border border-gray-100 p-6">
              <h3 className="text-base font-semibold text-gray-900">Cola de publicación programada</h3>
              <p className="text-xs text-gray-400 mt-0.5 mb-3">
                Se vuelven visibles automáticamente al llegar su hora
              </p>
              <ul className="divide-y divide-gray-50 text-sm">
                {programados.map((p) => (
                  <li key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="font-medium text-gray-800 truncate">{p.titulo}</span>
                    <span className="text-xs text-fer-blue bg-blue-50 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                      {formatFechaHora(toDate(p.publicarEn))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {formState !== null && (
        <AnuncioForm
          key={formState === 'nuevo' ? 'nuevo' : formState.id}
          anuncio={formState === 'nuevo' ? null : formState}
          onClose={() => setFormState(null)}
        />
      )}
    </div>
  );
}
