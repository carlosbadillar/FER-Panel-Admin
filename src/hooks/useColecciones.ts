'use client';

import { orderBy, where } from 'firebase/firestore';
import { useCollection } from '@/hooks/useFirestore';
import type { Notificacion, RegistroAuditoria, ReporteApp, UsuarioDoc } from '@/types';

const ORDEN_NOTIF = [orderBy('creadoEn', 'desc')];
const ORDEN_AUDIT = [orderBy('fecha', 'desc')];
const SOLO_ADMINS = [where('isAdmin', '==', true)];

export function useNotificaciones(max = 50) {
  return useCollection<Notificacion>('notificaciones', ORDEN_NOTIF, max);
}

export function useAuditoria(max = 50) {
  return useCollection<RegistroAuditoria>('auditoria', ORDEN_AUDIT, max);
}

export function useAdmins() {
  return useCollection<UsuarioDoc>('users', SOLO_ADMINS, 50);
}

export function useReportes(max = 100) {
  return useCollection<ReporteApp>('reportes', undefined, max);
}
