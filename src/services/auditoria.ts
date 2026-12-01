import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import type { AccionAuditoria } from '@/types';

/**
 * Registra una acción en la bitácora `auditoria` (append-only por reglas).
 * Nunca bloquea la acción principal: si falla, solo deja un warning.
 */
export function registrarAuditoria(
  accion: AccionAuditoria,
  detalle: string,
  anuncioId: string | null = null
): void {
  const user = auth.currentUser;
  if (!user) return;
  addDoc(collection(db, 'auditoria'), {
    accion,
    detalle: detalle.slice(0, 300),
    anuncioId,
    uid: user.uid,
    email: user.email,
    fecha: serverTimestamp(),
  }).catch((err) => console.warn('[FER Conecta] No se pudo registrar auditoría:', err?.message));
}
