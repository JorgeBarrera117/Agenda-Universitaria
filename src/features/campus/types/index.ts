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
}

export type CampusSource = 'link' | 'file';

/** Elección del estudiante para un curso: id de materia, 'ignore' o '' (por asociar). */
export type CampusCourseChoice = string;
export const IGNORE_COURSE = 'ignore';
