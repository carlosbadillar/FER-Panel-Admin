import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { storage } from '@/lib/firebase';
import type { Adjunto } from '@/types';

// Evita que el SDK reintente por 2 minutos si Storage no está activado o bloqueado por reglas
storage.maxUploadRetryTime = 10_000;
storage.maxOperationRetryTime = 8_000;

export const MAX_ARCHIVO_MB = 10;
const MAX_BYTES = MAX_ARCHIVO_MB * 1024 * 1024;
const MAX_LADO_IMAGEN = 1600; // px
const CALIDAD_JPEG = 0.8;
const TIMEOUT_SUBIDA_MS = 15_000;

function nombreSeguro(nombre: string) {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(-80);
}

function rutaNueva(carpeta: 'imagenes' | 'adjuntos', nombre: string) {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `anuncios/${carpeta}/${id}-${nombreSeguro(nombre)}`;
}

/**
 * RNF06 – Compresión de multimedia: reduce la imagen a máx. 1600 px por lado y la
 * recomprime a JPEG 80 % antes de subirla. GIF/SVG se suben tal cual.
 */
export async function comprimirImagen(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const bitmap = await createImageBitmap(file);
  const escala = Math.min(1, MAX_LADO_IMAGEN / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.fillStyle = '#fff'; // PNG con transparencia → fondo blanco en JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', CALIDAD_JPEG));
  return blob && blob.size < file.size ? blob : file;
}

function mensajeStorage(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'storage/canceled') return 'Subida cancelada.';
  if (code === 'storage/unauthorized')
    return 'Sin permiso en Cloud Storage: falta desplegar storage.rules (npx firebase-tools deploy --only storage). Mientras tanto puedes pegar una URL https.';
  if (
    code === 'storage/unknown' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/retry-limit-exceeded'
  ) {
    return 'Cloud Storage aún no está habilitado o configurado en Firebase Console (sección Storage → Comenzar). Mientras tanto puedes pegar una URL https.';
  }
  return err instanceof Error ? err.message : 'No se pudo subir el archivo.';
}

async function ejecutarSubida(
  path: string,
  data: Blob,
  contentType: string,
  onTask?: (task: UploadTask) => void
): Promise<string> {
  const r = ref(storage, path);
  const task = uploadBytesResumable(r, data, { contentType });
  onTask?.(task);

  await new Promise<void>((resolve, reject) => {
    // Si en 15s no avanzó nada (ej. bucket inexistente o bloqueado por CORS), corta rápido
    const timer = setTimeout(() => {
      if (task.snapshot.bytesTransferred === 0) {
        task.cancel();
        reject({ code: 'storage/bucket-not-found' });
      }
    }, TIMEOUT_SUBIDA_MS);

    task.on(
      'state_changed',
      undefined,
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
      () => {
        clearTimeout(timer);
        resolve();
      }
    );
  });

  return await getDownloadURL(r);
}

/** Sube una imagen (comprimida) y devuelve su URL pública. */
export async function subirImagen(file: File, onTask?: (task: UploadTask) => void): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('El archivo no es una imagen.');
  try {
    const blob = await comprimirImagen(file);
    if (blob.size > MAX_BYTES) throw new Error(`La imagen supera ${MAX_ARCHIVO_MB} MB.`);
    const tipo = blob === file ? file.type : 'image/jpeg';
    const nombre = tipo === 'image/jpeg' ? file.name.replace(/\.\w+$/, '.jpg') : file.name;
    return await ejecutarSubida(rutaNueva('imagenes', nombre), blob, tipo, onTask);
  } catch (err) {
    throw new Error(mensajeStorage(err));
  }
}

/** Sube un PDF (o imagen) como adjunto del anuncio. */
export async function subirAdjunto(file: File, onTask?: (task: UploadTask) => void): Promise<Adjunto> {
  const permitido = file.type === 'application/pdf' || file.type.startsWith('image/');
  if (!permitido) throw new Error('Solo se permiten PDF o imágenes como adjuntos.');
  if (file.size > MAX_BYTES) throw new Error(`«${file.name}» supera ${MAX_ARCHIVO_MB} MB.`);
  try {
    const path = rutaNueva('adjuntos', file.name);
    const url = await ejecutarSubida(path, file, file.type, onTask);
    return { nombre: file.name, url, tipo: file.type, tamano: file.size, path };
  } catch (err) {
    throw new Error(mensajeStorage(err));
  }
}

/** Borra un archivo de Storage; ignora si ya no existe. */
export async function borrarArchivo(path: string): Promise<void> {
  try {
    await deleteObject(ref(storage, path));
  } catch (err) {
    if ((err as { code?: string })?.code !== 'storage/object-not-found') {
      console.warn('[FER Conecta] No se pudo borrar de Storage:', path);
    }
  }
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
