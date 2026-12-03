import type { Timestamp } from 'firebase/firestore';

export const AUDIENCIAS = ['becarios', 'aspirantes'] as const;
export type Audiencia = (typeof AUDIENCIAS)[number];

export type EstadoAnuncio = 'borrador' | 'publicado' | 'archivado';
export type Prioridad = 'normal' | 'urgente';

export interface Adjunto {
  nombre: string;
  url: string;
  tipo: string;      // MIME, p. ej. application/pdf
  tamano: number;    // bytes
  path: string;      // ruta en Cloud Storage
}

export interface Anuncio {
  id: string;
  titulo: string;
  resumen: string;
  descripcion: string;
  tags: string[];
  isFeatured: boolean;
  fecha: Timestamp;
  autor: string;
  autorFotoUrl: string | null;
  imagenPrincipal: string | null;     // URL
  imagenesSecundarias: string[];      // URLs
  likes: number;
  audiencias: Audiencia[];
  estado: EstadoAnuncio;
  prioridad: Prioridad;
  publicarEn: Timestamp;
  creadoPor: string;
  creadoEn: Timestamp;
  actualizadoEn: Timestamp;
  fechaEvento?: Timestamp | null;     // inicio, con hora
  fechaFin?: Timestamp | null;
  lugar?: string | null;
  // Estado de notificación push gestionado por el Worker de Cloudflare
  notificado?: boolean;
  notificadoEn?: Timestamp | null;
  notificacionIntentos?: number;
  // Interacciones que suma la app móvil (+1 / -1)
  guardados?: number;
  agendados?: number;
  adjuntos?: Adjunto[];
  segmentos?: string[];
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAdmin: boolean;
  /** false si no se pudo leer users/{uid} (reglas sin desplegar): se usa el respaldo por proveedor. */
  adminVerificado: boolean;
  provider: string | null;
  ultimoAcceso: string | null;
}

export type EstadoNotificacion = 'pendiente' | 'programada' | 'enviada' | 'error';

export interface Notificacion {
  id: string;
  titulo: string;
  cuerpo: string;
  anuncioId: string | null;
  audiencias: Audiencia[];
  estado: EstadoNotificacion;
  programadaPara: Timestamp | null;
  creadoPor: string;
  creadoPorEmail: string | null;
  creadoEn: Timestamp;
  enviadoEn?: Timestamp | null;
  error?: string | null;
  segmentos?: string[];
}

export type AccionAuditoria =
  | 'crear'
  | 'editar'
  | 'publicar'
  | 'archivar'
  | 'eliminar'
  | 'notificar'
  | 'login';

export interface RegistroAuditoria {
  id: string;
  accion: AccionAuditoria;
  detalle: string;
  anuncioId: string | null;
  uid: string;
  email: string | null;
  fecha: Timestamp;
}

export interface UsuarioDoc {
  id: string;
  isAdmin?: boolean;
  email?: string | null;
  nombre?: string | null;
}

/** Reporte enviado desde la app móvil a la colección `reportes`. */
export interface ReporteApp {
  id: string;
  categoria?: string;
  descripcion: string;
  contacto?: string;
  tipoUsuario?: string;
  dispositivo?: string;
  fecha?: Timestamp | string;
  timestampMillis?: number;
  resuelto?: boolean;
}

export interface KPIMetric {
  id: string;
  label: string;
  value: string | number;
  icon: string;
  iconBgColor: string;
  subtitle: string;
  badge?: {
    text: string;
    type: 'success' | 'warning' | 'info';
  };
}

export interface ChartDataPoint {
  week: string;
  dateRange: string;
  pushOpens: number;
  linkClicks: number;
}

export type DateFilter = '7d' | '30d' | '90d' | '12m';
export type TableTab = 'todos' | 'activos' | 'archivados';
