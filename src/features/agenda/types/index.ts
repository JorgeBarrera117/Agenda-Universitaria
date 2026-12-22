/**
 * Agenda: tareas, exámenes, lecciones, foros, cumpleaños, recordatorios y días libres con fecha
 * concreta (a diferencia del horario, que se repite cada semana). Los mismos valores usa la
 * versión nativa de Android, así que viajan igual en las copias.
 */
export type AgendaEventType = 'task' | 'exam' | 'lesson' | 'forum' | 'birthday' | 'reminder' | 'holiday';

/**
 * Aviso «clásico» de un evento (`remind`). Lo entienden las versiones anteriores y la nativa, así que
 * no admite valores nuevos: la lista completa va en `reminders` (ADR 043).
 * Sin hora, el evento cuenta como a las 08:00 de su día.
 */
export type AgendaReminderLead = 'none' | 'at' | '1h' | '1d' | '2d';

/** Cada uno de los avisos que se pueden elegir a la vez (ADR 043). */
export type AgendaAlertLead = 'at' | '15m' | '30m' | '1h' | '3h' | '1d' | '2d' | '3d' | '1w';

/** «Avisarme cada día»: desde `days` días antes hasta el día del evento, a la hora `time`. */
export interface AgendaDailyReminder {
  days: number;
  /** "HH:mm" (24 h). */
  time: string;
}

/** Avisos de repaso de un examen: días antes, a las 18:00. */
export type AgendaStudyLead = '7d' | '3d' | '1d';

/** Paso de una tarea (subtarea) que se marca por separado. */
export interface AgendaChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

/** Unidad de una repetición al crear. */
export type AgendaRepeatUnit = 'day' | 'week' | 'month';

/** Repetición al crear: se crean eventos reales (uno por fecha) unidos por seriesId. */
export interface AgendaRepeat {
  unit: AgendaRepeatUnit;
  /** Cada cuántas unidades (cada 2 semanas = { unit: 'week', every: 2 }). */
  every: 1 | 2;
  /** Último día posible, "YYYY-MM-DD". */
  until: string;
}

export interface AgendaEvent {
  id: string;
  type: AgendaEventType;
  title: string;
  /** Día, "YYYY-MM-DD" (hora local). */
  date: string;
  /** Último día de un período libre (vacaciones), "YYYY-MM-DD"; solo para 'holiday'. */
  endDate?: string;
  /** Hora opcional, "HH:mm" (24 h). */
  time?: string;
  /** Materia opcional: le da el color y el nombre en la tarjeta. */
  subjectId?: string;
  /** Aula o lugar (exámenes). */
  place?: string;
  notes?: string;
  remind: AgendaReminderLead;
  /**
   * Todos los avisos elegidos (ADR 043). Manda sobre `remind` mientras `remind` siga siendo su versión
   * compatible (`compatibleLead`); si otra versión cambió `remind`, se usa solo `remind`.
   */
  reminders?: AgendaAlertLead[];
  /** Avisos en un día y hora concretos, "YYYY-MM-DDTHH:mm" (hora local). */
  remindAt?: string[];
  /** Aviso diario hasta el evento (lo completado deja de avisar). */
  dailyReminder?: AgendaDailyReminder;
  /** Grabación propia que suena en sus avisos en vez del tono (id de AgendaSound; ADR 051). */
  sound?: string;
  /** Cumpleaños y recordatorios: se repite cada año (la fecha pasa sola al año siguiente). */
  yearly?: boolean;
  /** Completado: tarea hecha, examen rendido, recordatorio listo… (ADR 047; no en cumpleaños ni días libres). */
  done?: boolean;
  /** Solo tareas: subtareas. */
  checklist?: AgendaChecklistItem[];
  /** Solo exámenes: avisos de repaso. */
  study?: AgendaStudyLead[];
  /** Eventos creados juntos con "Se repite" comparten este id. */
  seriesId?: string;
  createdAt: string;
  updatedAt: string;
}

/** Una grabación con la voz del estudiante para los avisos (ADR 051). La misma sirve para varios eventos. */
export interface AgendaSound {
  id: string;
  name: string;
  mimeType: string;
  blob: Blob;
  durationMs: number;
  createdAt: string;
}

export type CreateAgendaEventDTO = Omit<AgendaEvent, 'id' | 'createdAt' | 'updatedAt'>;
export type UpdateAgendaEventDTO = Partial<CreateAgendaEventDTO>;

export const AGENDA_EVENT_TYPES: readonly AgendaEventType[] = ['task', 'exam', 'lesson', 'forum', 'birthday', 'reminder', 'holiday'];
export const AGENDA_REMINDER_LEADS: readonly AgendaReminderLead[] = ['none', 'at', '1h', '1d', '2d'];
/** Del más cercano al evento al más lejano. */
export const AGENDA_ALERT_LEADS: readonly AgendaAlertLead[] = ['at', '15m', '30m', '1h', '3h', '1d', '2d', '3d', '1w'];
/** Minutos antes del evento de cada aviso. */
export const AGENDA_ALERT_MINUTES: Record<AgendaAlertLead, number> = {
  at: 0,
  '15m': 15,
  '30m': 30,
  '1h': 60,
  '3h': 180,
  '1d': 24 * 60,
  '2d': 48 * 60,
  '3d': 72 * 60,
  '1w': 7 * 24 * 60,
};
export const AGENDA_ALERT_LABEL: Record<AgendaAlertLead, string> = {
  at: 'A la hora',
  '15m': '15 min antes',
  '30m': '30 min antes',
  '1h': '1 hora antes',
  '3h': '3 horas antes',
  '1d': '1 día antes',
  '2d': '2 días antes',
  '3d': '3 días antes',
  '1w': '1 semana antes',
};
/**
 * Cuánto cabe en un evento. Es el mismo contrato para el formulario, el repositorio, la restauración de
 * copias y el MCP: si cada uno tuviera el suyo, al restaurar se recortaría lo que otro dejó guardar.
 * `electron/mcpProtocol.cjs` no puede importar de src: lo comprueba `npm run test:agenda`.
 */
export const AGENDA_LIMITS = { title: 140, place: 200, notes: 4_000, steps: 40, step: 160 } as const;
/** Límites de los avisos de un evento. */
export const AGENDA_MAX_ALERTS = 5;
export const AGENDA_MAX_REMIND_AT = 3;
/** Días que se pueden elegir para «Avisarme cada día». */
export const AGENDA_DAILY_DAYS: readonly number[] = [2, 3, 5, 7, 14];
/** Tipos que se pueden repetir cada año. */
export const AGENDA_YEARLY_TYPES: readonly AgendaEventType[] = ['birthday', 'reminder'];

export const AGENDA_TYPE_LABEL: Record<AgendaEventType, string> = {
  task: 'Tarea',
  exam: 'Examen',
  lesson: 'Lección',
  forum: 'Foro',
  birthday: 'Cumpleaños',
  reminder: 'Recordatorio',
  holiday: 'Día libre',
};

/** Aviso por defecto de cada tipo al crear (el estudiante lo puede cambiar). */
export const AGENDA_DEFAULT_LEAD: Record<AgendaEventType, AgendaReminderLead> = {
  task: '1d',
  exam: '1d',
  lesson: '1d',
  forum: '1d',
  birthday: 'at',
  reminder: 'at',
  holiday: 'none',
};

export const AGENDA_STUDY_LEADS: readonly AgendaStudyLead[] = ['7d', '3d', '1d'];

export const AGENDA_STUDY_LABEL: Record<AgendaStudyLead, string> = {
  '7d': '1 semana antes',
  '3d': '3 días antes',
  '1d': '1 día antes',
};

export const AGENDA_STUDY_DAYS: Record<AgendaStudyLead, number> = { '7d': 7, '3d': 3, '1d': 1 };

/** Máximo de fechas que crea una repetición (un semestre largo de clases semanales). */
export const AGENDA_REPEAT_MAX = 30;

export const AGENDA_LEAD_LABEL: Record<AgendaReminderLead, string> = {
  none: 'Sin aviso',
  at: 'A la hora',
  '1h': '1 hora antes',
  '1d': '1 día antes',
  '2d': '2 días antes',
};
