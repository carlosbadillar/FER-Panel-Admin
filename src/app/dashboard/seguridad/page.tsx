'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileLock2,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '@/context/AuthContext';
import { useAdmins, useAuditoria } from '@/hooks/useColecciones';
import { formatFechaHora, toDate } from '@/lib/anuncioUtils';
import type { AccionAuditoria } from '@/types';

const BADGE_ACCION: Record<AccionAuditoria, string> = {
  crear: 'bg-blue-50 text-fer-blue',
  editar: 'bg-amber-50 text-amber-700',
  publicar: 'bg-emerald-50 text-emerald-700',
  archivar: 'bg-gray-100 text-gray-700',
  eliminar: 'bg-red-50 text-red-600',
  notificar: 'bg-indigo-50 text-indigo-700',
  login: 'bg-slate-100 text-slate-700',
};

const CONTROLES = [
  {
    titulo: 'Verificación de rol en servidor (RBAC)',
    detalle:
      'firestore.rules exige sesión no anónima + documento users/{uid}.isAdmin == true. El campo isAdmin está bloqueado contra escritura desde clientes.',
    icon: UserCheck,
  },
  {
    titulo: 'Protección de contadores contra manipulación',
    detalle:
      'Los usuarios móviles solo pueden variar likes, guardados o agendados en ±1 sobre anuncios publicados; los admins no pueden inflar contadores al editar.',
    icon: Lock,
  },
  {
    titulo: 'Validación de esquema y Storage restringido',
    detalle:
      'Límites estrictos de longitud y tipos en Firestore. Cloud Storage acepta únicamente imágenes y PDF menores a 10 MB subidos por administradores.',
    icon: FileLock2,
  },
  {
    titulo: 'Cabeceras HTTP y Bitácora Inmutable',
    detalle:
      'HSTS, X-Frame-Options: DENY, nosniff y Referrer-Policy activos en Next.js. La colección auditoria es append-only (update/delete denegados).',
    icon: KeyRound,
  },
];

export default function SeguridadPage() {
  const { user } = useAuth();
  const { data: admins, loading: loadingAdmins } = useAdmins();
  const { data: bitacora, loading: loadingAudit } = useAuditoria(60);
  const [copiado, setCopiado] = useState(false);

  function copiarUid() {
    if (!user?.uid) return;
    navigator.clipboard.writeText(user.uid);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="badge-blue">CIBERSEGURIDAD Y AUDITORÍA</span>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">Seguridad y Accesos</h1>
        <p className="text-sm text-gray-400 mt-1">
          Estado de controles de acceso, cuentas administrativas autorizadas y bitácora inmutable de actividad
        </p>
      </div>

      {/* Estado de tu sesión */}
      <div
        className={clsx(
          'rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4',
          user?.adminVerificado
            ? 'bg-emerald-50/60 border-emerald-200'
            : 'bg-amber-50/70 border-amber-200'
        )}
      >
        <div className="flex items-start gap-3">
          {user?.adminVerificado ? (
            <ShieldCheck className="w-6 h-6 text-emerald-600 flex-shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-6 h-6 text-amber-600 flex-shrink-0 mt-0.5" />
          )}
          <div>
            <p className="text-sm font-semibold text-gray-900">
              Sesión activa: {user?.email}{' '}
              <span className="font-normal text-gray-500">
                ({user?.adminVerificado ? 'verificada en users/{uid}' : 'pendiente desplegar reglas de users'})
              </span>
            </p>
            <p className="text-xs text-gray-600 mt-1">
              Para dar de alta un nuevo administrador, crea su usuario en Firebase Auth y agrega el documento{' '}
              <code className="font-mono bg-white/80 px-1.5 py-0.5 rounded">users/&#123;uid&#125;</code> con{' '}
              <code className="font-mono bg-white/80 px-1.5 py-0.5 rounded">isAdmin: true</code> desde Firebase Console.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={copiarUid}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 whitespace-nowrap self-start sm:self-center"
        >
          <Copy className="w-3.5 h-3.5" />
          {copiado ? 'UID copiado' : `Copiar mi UID (${user?.uid.slice(0, 8)}…)`}
        </button>
      </div>

      {/* Controles implementados */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {CONTROLES.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.titulo} className="bg-white rounded-xl border border-gray-100 p-5 flex gap-4">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-fer-blue flex items-center justify-center flex-shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-gray-900">{c.titulo}</h3>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                </div>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">{c.detalle}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Administradores + Bitácora */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <h3 className="text-base font-semibold text-gray-900">Administradores autorizados</h3>
          <p className="text-xs text-gray-400 mt-0.5 mb-4">
            Documentos en <code className="font-mono">users</code> con <code className="font-mono">isAdmin == true</code>
          </p>
          {loadingAdmins ? (
            <p className="text-sm text-gray-400 py-4">Cargando…</p>
          ) : admins.length === 0 ? (
            <p className="text-xs text-gray-400 py-4">
              No se encontraron documentos listados (verifica haber desplegado las nuevas reglas con{' '}
              <code className="font-mono">firebase deploy --only firestore:rules</code>).
            </p>
          ) : (
            <ul className="divide-y divide-gray-50 text-sm">
              {admins.map((a) => (
                <li key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 truncate">{a.email || a.nombre || 'Admin'}</p>
                    <p className="text-[11px] font-mono text-gray-400 truncate">{a.id}</p>
                  </div>
                  <span className="badge-green">isAdmin</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="xl:col-span-2 bg-white rounded-xl border border-gray-100">
          <div className="p-6 pb-3">
            <h3 className="text-base font-semibold text-gray-900">Bitácora de auditoría</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Registro inmutable en tiempo real de inicios de sesión, cambios en anuncios y envíos push
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-gray-100 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                  <th className="text-left px-6 py-2.5">Acción</th>
                  <th className="text-left px-4 py-2.5">Detalle</th>
                  <th className="text-left px-4 py-2.5">Administrador</th>
                  <th className="text-left px-6 py-2.5">Fecha</th>
                </tr>
              </thead>
              <tbody>
                {loadingAudit ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-gray-400">
                      Cargando bitácora…
                    </td>
                  </tr>
                ) : bitacora.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-gray-400">
                      Aún no hay eventos registrados en la bitácora.
                    </td>
                  </tr>
                ) : (
                  bitacora.map((r) => (
                    <tr key={r.id} className="border-b border-gray-50">
                      <td className="px-6 py-3">
                        <span
                          className={clsx(
                            'inline-block rounded-full px-2.5 py-0.5 text-xs font-medium capitalize',
                            BADGE_ACCION[r.accion]
                          )}
                        >
                          {r.accion}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{r.detalle}</td>
                      <td className="px-4 py-3 text-xs text-gray-500">{r.email ?? r.uid.slice(0, 10)}</td>
                      <td className="px-6 py-3 text-xs text-gray-400 whitespace-nowrap">
                        {formatFechaHora(toDate(r.fecha))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
