import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { registrarAuditoria } from '@/services/auditoria';
import { borrarArchivo } from '@/services/storage';
import type { Adjunto, Anuncio, Audiencia, Prioridad } from '@/types';

export interface AnuncioInput {
  titulo: string;
  resumen: string;
  descripcion: string;
  tags: string[];
  isFeatured: boolean;
  fecha: Date;
  autor: string;
  autorFotoUrl: string | null;
  audiencias: Audiencia[];
  prioridad: Prioridad;
  imagenPrincipal: string | null;
  imagenesSecundarias: string[];
  fechaEvento: Date | null;
  fechaFin: Date | null;
  lugar: string | null;
  adjuntos: Adjunto[];
  segmentos: string[];
}

function campos(input: AnuncioInput) {
  return {
    titulo: input.titulo.trim(),
    resumen: input.resumen.trim(),
    descripcion: input.descripcion.trim(),
    tags: input.tags,
    isFeatured: input.isFeatured,
    fecha: Timestamp.fromDate(input.fecha),
    autor: input.autor,
    autorFotoUrl: input.autorFotoUrl,
    audiencias: input.audiencias,
    prioridad: input.prioridad,
    imagenPrincipal: input.imagenPrincipal,
    imagenesSecundarias: input.imagenesSecundarias,
    fechaEvento: input.fechaEvento ? Timestamp.fromDate(input.fechaEvento) : null,
    fechaFin: input.fechaFin ? Timestamp.fromDate(input.fechaFin) : null,
    lugar: input.lugar,
    adjuntos: input.adjuntos,
    segmentos: input.segmentos,
  };
}

/**
 * @param publicarEn Opcional. Si se manda una fecha futura junto con publicar=true,
 * el anuncio queda "programado": la app solo debe mostrarlo cuando publicarEn <= ahora.
 * @param enviarPush Si es true (por defecto), deja `notificado: false` para que el Worker de Cloudflare
 * mande la notificación push automáticamente; si es false, lo marca `notificado: true` para omitirla.
 */
export async function crearAnuncio(
  input: AnuncioInput,
  uid: string,
  publicar: boolean,
  publicarEn?: Date,
  enviarPush = true
): Promise<string> {
  const ref = doc(collection(db, 'anuncios'));
  await setDoc(ref, {
    ...campos(input),
    estado: publicar ? 'publicado' : 'borrador',
    publicarEn: publicarEn ? Timestamp.fromDate(publicarEn) : serverTimestamp(),
    likes: 0,
    guardados: 0,
    agendados: 0,
    notificado: publicar ? !enviarPush : false,
    creadoPor: uid,
    creadoEn: serverTimestamp(),
    actualizadoEn: serverTimestamp(),
  });
  registrarAuditoria(
    'crear',
    `${publicar ? (publicarEn ? 'Programó' : 'Publicó') : 'Creó borrador'}: «${input.titulo.trim()}»`,
    ref.id
  );
  return ref.id;
}

// No cambia el estado ni notificado. publicarEn solo cambia si se manda explícitamente.
export async function actualizarAnuncio(
  id: string,
  input: AnuncioInput,
  publicarEn?: Date
): Promise<void> {
  await updateDoc(doc(db, 'anuncios', id), {
    ...campos(input),
    ...(publicarEn ? { publicarEn: Timestamp.fromDate(publicarEn) } : {}),
    actualizadoEn: serverTimestamp(),
  });
  registrarAuditoria('editar', `Editó «${input.titulo.trim()}»`, id);
}

export async function publicarAnuncio(id: string, titulo = ''): Promise<void> {
  await updateDoc(doc(db, 'anuncios', id), {
    estado: 'publicado',
    publicarEn: serverTimestamp(),
    notificado: false, // activa el Worker de Cloudflare para enviar el push
    actualizadoEn: serverTimestamp(),
  });
  registrarAuditoria('publicar', `Publicó «${titulo}»`, id);
}

/** Vuelve a poner `notificado: false` para que el Worker de Cloudflare despache el push del anuncio. */
export async function reenviarPushAnuncio(id: string, titulo = ''): Promise<void> {
  await updateDoc(doc(db, 'anuncios', id), {
    notificado: false,
    actualizadoEn: serverTimestamp(),
  });
  registrarAuditoria('notificar', `Solicitó push de «${titulo}» al Worker`, id);
}

export async function archivarAnuncio(id: string, titulo = ''): Promise<void> {
  await updateDoc(doc(db, 'anuncios', id), {
    estado: 'archivado',
    actualizadoEn: serverTimestamp(),
  });
  registrarAuditoria('archivar', `Archivó «${titulo}»`, id);
}

/** Elimina el anuncio y sus adjuntos subidos a Cloud Storage. */
export async function eliminarAnuncio(anuncio: Pick<Anuncio, 'id' | 'titulo' | 'adjuntos'>): Promise<void> {
  await deleteDoc(doc(db, 'anuncios', anuncio.id));
  registrarAuditoria('eliminar', `Eliminó «${anuncio.titulo}»`, anuncio.id);
  await Promise.all((anuncio.adjuntos ?? []).map((a) => borrarArchivo(a.path)));
}
