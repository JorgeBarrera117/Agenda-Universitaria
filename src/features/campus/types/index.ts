import type { AgendaEventType } from '../../agenda/types';

/**
 * Campus virtual (Moodle) por calendario iCal (ADR 019). Lo que manda el campus vive aquí, separado
 * de los eventos de la agenda, que son del estudiante.
 */

/** Qué anuncia el título: entrega, apertura o cierre de un cuestionario, u otra cosa. */
export type CampusItemKind = 'due' | 'open' | 'close' | 'other';

/** Archivo del campus (se abre en el navegador, con la sesión del estudiante) o enlace externo. */
export interface CampusAttachment {
  name: string;
  url: string;
  kind: 'file' | 'link';
}

/** Un evento del `.ics` tal como llegó (una fila por UID). */
export interface CampusEvent {
  uid: string;
  /** Código del curso en el campus (CATEGORIES); '' = evento personal, sin curso. */
  course: string;
  kind: CampusItemKind;
  /** Título sin el prefijo («Vencimiento de», «Se abre»…). */
  title: string;
  /** Día local, "YYYY-MM-DD". */
  date: string;
  /** Hora local, "HH:mm"; sin ella, es de todo el día. */
  time?: string;
  /** Enunciado completo, como texto (solo con la sesión del estudiante). */
  statement?: string;
  /** Archivos y enlaces que el profesor puso en el enunciado. */
  attachments?: CampusAttachment[];
  /** Página de la actividad en el campus (solo la da la sesión del estudiante; el .ics no la trae). */
  url?: string;
  /** Lo que escribió el profesor: texto no confiable, se muestra siempre como texto plano. */
  description: string;
  /**
   * Evento de la agenda creado con él. Si ese evento ya no existe, el estudiante lo borró y no se
   * vuelve a crear. Sin valor: todavía no se llevó a la agenda (ya había pasado o su curso se ignora).
   */
  eventId?: string;
  /**
   * ¿Venía en la última lectura del calendario? (ADR 048) `true`: sí. `false`: dejó de venir aunque su
   * fecha no ha pasado, «ya no aparece en el campus». Sin valor: no se sabe (solo se leyó con la sesión,
   * o cambió el enlace o el archivo con el que se compara), y entonces nunca se da por retirada.
   */
  inCalendar?: boolean;
}

/** Día y hora locales de algo del campus; sin hora, es de todo el día. */
export interface CampusMoment {
  date: string;
  time?: string;
}

/** Qué pasó con una actividad entre dos lecturas del campus. `back`: se había retirado y volvió. */
export type CampusNewsKind = 'new' | 'moved' | 'gone' | 'back';

/** Cuál de sus fechas cambió: la única (entrega, evento), la apertura o el cierre. */
export type CampusMomentField = 'date' | 'opens' | 'closes';

/**
 * Una novedad de la bandeja del campus (ADR 048). Es el registro de este equipo: no va en copias ni
 * transferencias. Guarda el título y la fecha de ese momento, para que se entienda aunque luego cambien.
 */
export interface CampusNews {
  id: string;
  kind: CampusNewsKind;
  /** Evento de la agenda al que lleva. */
  eventId: string;
  course: string;
  title: string;
  type: Exclude<AgendaEventType, 'holiday'>;
  moment: CampusMoment;
  /** La fecha que cambió. Sin `from`: antes no tenía (p. ej. apareció su cierre). */
  change?: { field: CampusMomentField; from?: CampusMoment; to: CampusMoment };
  /** Cuándo se detectó (ISO). */
  at: string;
  /** Cuándo se leyó (ISO); sin valor, está sin leer. */
  readAt?: string;
}

/** Qué hacer con un curso del campus. */
export interface CampusCourse {
  /** Código del curso, igual que en CampusEvent.course. */
  code: string;
  /** Nombre del curso en el campus, si el estudiante lo identificó con su sesión. */
  name?: string;
  /** Materia asociada; sin ella, el curso está por asociar (salvo que se ignore). */
  subjectId?: string;
  /** Última materia que tuvo: si se ignora o se deja por asociar, dice dónde quedó lo ya importado. */
  lastSubjectId?: string;
  /** Sus actividades no se llevan a la agenda. */
  ignored?: boolean;
  updatedAt: string;
}

/**
 * Conexión de este equipo con el campus. El enlace lleva un token: es un secreto y por eso no va en
 * AppSettings ni en las copias de seguridad, transferencias, Sala Local o herramientas MCP.
 */
export interface CampusConnection {
  id: 'connection';
  url?: string;
  /** Última importación correcta (ISO). */
  lastImportAt?: string;
  lastSource?: CampusSource;
  /** Última vez que la actualización sola falló (ISO); se borra al lograr una. */
  lastErrorAt?: string;
  /** «Más tarde» en la campana: hasta cuándo no se recuerda (ISO). */
  reminderHiddenUntil?: string;
}

export type CampusSource = 'link' | 'file';

/** Elección del estudiante para un curso: id de materia, 'ignore' o '' (por asociar). */
export type CampusCourseChoice = string;
export const IGNORE_COURSE = 'ignore';
