import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';

initializeApp();
const db = getFirestore();

interface NotifData {
  titulo: string;
  cuerpo: string;
  anuncioId?: string | null;
  audiencias: string[];
  estado: 'pendiente' | 'programada' | 'enviada' | 'error';
  programadaPara?: Timestamp | null;
}

async function despacharPush(docId: string, d: NotifData): Promise<void> {
  const ref = db.collection('notificaciones').doc(docId);
  try {
    const temasValidos = (d.audiencias ?? []).filter(
      (t) => t === 'becarios' || t === 'aspirantes'
    );
    if (temasValidos.length === 0) {
      throw new Error('Sin temas FCM válidos.');
    }

    // Condición FCM: "'becarios' in topics || 'aspirantes' in topics"
    // Así un usuario suscrito a ambos temas NO recibe notificación duplicada.
    const condition = temasValidos.map((t) => `'${t}' in topics`).join(' || ');

    await getMessaging().send({
      condition,
      notification: {
        title: d.titulo,
        body: d.cuerpo,
      },
      data: {
        ...(d.anuncioId ? { anuncioId: String(d.anuncioId) } : {}),
        audiencias: temasValidos.join(','),
      },
      android: {
        priority: 'high',
        notification: { channelId: 'fer_anuncios' },
      },
    });

    await ref.update({
      estado: 'enviada',
      enviadoEn: FieldValue.serverTimestamp(),
      error: null,
    });
  } catch (err) {
    await ref.update({
      estado: 'error',
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/** Envía de inmediato cualquier documento creado con estado == 'pendiente'. */
export const enviarNotificacion = onDocumentCreated(
  'notificaciones/{id}',
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const d = snap.data() as NotifData;
    if (d.estado !== 'pendiente') return;
    await despacharPush(snap.id, d);
  }
);

/** Revisa cada 5 minutos las notificaciones programadas cuya hora ya llegó. */
export const despacharProgramadas = onSchedule('every 5 minutes', async () => {
  const ahora = Timestamp.now();
  const snap = await db
    .collection('notificaciones')
    .where('estado', '==', 'programada')
    .where('programadaPara', '<=', ahora)
    .limit(25)
    .get();

  await Promise.all(
    snap.docs.map((docSnap) => despacharPush(docSnap.id, docSnap.data() as NotifData))
  );
});
