import KPICard from './KPICard';
import { Bookmark, CalendarCheck, Heart, Send } from 'lucide-react';
import type { DashboardMetrics, Periodo } from '@/lib/metrics';

interface Props {
  m: DashboardMetrics;
  periodo: Periodo;
  loading?: boolean;
}

function Delta({ actual, anterior }: { actual: number; anterior: number }) {
  const diff = actual - anterior;
  if (diff === 0) return <span className="text-gray-400 text-xs">sin cambio</span>;
  const up = diff > 0;
  return (
    <span className={up ? 'badge-green' : 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-600'}>
      {up ? '↑' : '↓'} {Math.abs(diff)}
    </span>
  );
}

export default function KPIRow({ m, periodo, loading }: Props) {
  const v = (n: number | string) => (loading ? '—' : String(n));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
      <KPICard
        label="Anuncios Publicados"
        value={v(m.publicadosPeriodo)}
        icon={<Send className="w-5 h-5 text-white" />}
        iconBg="bg-fer-blue"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <Delta actual={m.publicadosPeriodo} anterior={m.publicadosPeriodoAnterior} />
          <span className="text-gray-400 text-xs">
            vs. {periodo}d · {m.visibles} visibles
            {m.urgentes > 0 && <span className="text-red-500 font-medium"> · {m.urgentes} urg.</span>}
          </span>
        </div>
      </KPICard>

      <KPICard
        label="Likes Recibidos"
        value={v(m.likesPeriodo.toLocaleString('es-MX'))}
        icon={<Heart className="w-5 h-5 text-white" />}
        iconBg="bg-rose-500"
      >
        <span className="text-emerald-600 font-medium">{m.likesPromedio.toFixed(1)}</span>
        <span className="text-gray-400 ml-1 text-xs">promedio por anuncio</span>
      </KPICard>

      <KPICard
        label="Anuncios Guardados"
        value={v(m.guardadosPeriodo.toLocaleString('es-MX'))}
        icon={<Bookmark className="w-5 h-5 text-white" />}
        iconBg="bg-amber-500"
      >
        <span className="text-gray-400 text-xs">
          {m.porAudiencia.becarios} becarios · {m.porAudiencia.aspirantes} aspirantes
        </span>
      </KPICard>

      <KPICard
        label="Eventos Agendados"
        value={v(m.agendadosPeriodo.toLocaleString('es-MX'))}
        icon={<CalendarCheck className="w-5 h-5 text-white" />}
        iconBg="bg-emerald-500"
      >
        <span className="text-gray-400 text-xs">
          {m.eventosProximos} próximos · {m.programados} prog. / {m.borradores} borr.
        </span>
      </KPICard>
    </div>
  );
}
