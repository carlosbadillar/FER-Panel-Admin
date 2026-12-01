import { addDoc, collection, serverTimestamp, Timestamp } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { registrarAuditoria } from '@/services/auditoria';
import type { Audiencia } from '@/types';

export interface NotificacionInput {
  titulo: string;
  cuerpo: string;
  anuncioId: string | null;
  audiencias: Audiencia[];
  /** Si viene una fecha futura, la Cloud Function la envía en ese momento. */
  programadaPara?: Date | null;
}

/**
 * Crea una solicitud de push en `notificaciones`.
 * La Cloud Function `enviarNotificacion` (functions/src/index.ts) la detecta y la envía
 * por Firebase Cloud Messaging a los temas `becarios` / `aspirantes`.
 */
export async function solicitarNotificacion(input: NotificacionInput): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Tu sesión expiró.');
  const programada = input.programadaPara && input.programadaPara > new Date();
  const ref = await addDoc(collection(db, 'notificaciones'), {
    titulo: input.titulo.trim().slice(0, 120),
    cuerpo: input.cuerpo.trim().slice(0, 300),
    anuncioId: input.anuncioId,
    audiencias: input.audiencias,
    estado: programada ? 'programada' : 'pendiente',
    programadaPara: programada ? Timestamp.fromDate(input.programadaPara as Date) : null,
    creadoPor: user.uid,
    creadoPorEmail: user.email,
    creadoEn: serverTimestamp(),
    enviadoEn: null,
    error: null,
  });
  registrarAuditoria(
    'notificar',
    `${programada ? 'Programó' : 'Envió'} push «${input.titulo.trim()}» a ${input.audiencias.join(', ')}`,
    input.anuncioId
  );
  return ref.id;
}
