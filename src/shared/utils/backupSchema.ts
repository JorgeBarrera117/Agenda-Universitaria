import type { Note, NoteAudio, NoteImage, NotePageSetup } from '../../features/notes/types/index.ts';
import type { Subject } from '../../features/subjects/types/index.ts';
import type { Professor } from '../../features/professors/types/index.ts';
import type { ScheduleSlot } from '../../features/schedule/types/index.ts';
import {
  AGENDA_EVENT_TYPES,
  AGENDA_LIMITS,
  AGENDA_REMINDER_LEADS,
  AGENDA_STUDY_LEADS,
  AGENDA_YEARLY_TYPES,
  type AgendaChecklistItem,
  type AgendaEvent,
  type AgendaEventType,
  type AgendaReminderLead,
  type AgendaSound,
  type AgendaStudyLead,
} from '../../features/agenda/types/index.ts';
import type { StudySession } from '../../features/study/types/index.ts';
import type { CampusAttachment, CampusCourse, CampusEvent, CampusItemKind } from '../../features/campus/types/index.ts';
import { storedDone } from '../../features/agenda/utils/agendaCompletion.ts';
import { isDateKey, isTimeValue } from '../../features/agenda/utils/agendaDates.ts';
import { cleanAlertLeads, cleanDailyReminder, cleanRemindAt } from '../../features/agenda/utils/agendaAlerts.ts';
import { MARGIN_PRESETS, PAPER_SIZES } from '../../features/notes/utils/pageSetup.ts';
import { SAFE_AUDIO_DATA_URL, SAFE_IMAGE_DATA_URL, dataUrlToBlob } from './dataUrl.ts';

/**
 * Validación y parseo puro de respaldos JSON (versión 2).
 *
 * No depende de Dexie, DOM ni Capacitor, para poder probarse directamente en Node 24
 * (`npm run test:backup`). El sanitizador HTML se inyecta desde el llamador.
 */

export const INVALID_BACKUP_MESSAGE = 'El archivo no contiene un formato de respaldo válido de Agenda Universitaria.';

export type UnknownRecord = Record<string, unknown>;

export interface ParsedBackup {
  subjects: Subject[];
  professors: Professor[];
  scheduleSlots: ScheduleSlot[];
  notes: Note[];
  images: NoteImage[];
  audios: NoteAudio[];
  /** null si el respaldo es anterior a la Agenda. */
  agendaEvents: AgendaEvent[] | null;
  /** Grabaciones para los avisos; null si el respaldo no trae la sección. */
  agendaSounds: AgendaSound[] | null;
  /** null = el respaldo no trae la sección (anterior al campus virtual). */
  campusCourses: CampusCourse[] | null;
  campusEvents: CampusEvent[];
  /** null si el respaldo es anterior al modo estudio. */
  studySessions: StudySession[] | null;
}

export interface ParseBackupOptions {
  /** Sanitiza HTML de apuntes (en la app: `sanitizeNoteHtml` con DOMPurify). */
  sanitizeHtml: (html: string) => string;
  /** Conversor de data URL a Blob (por defecto `dataUrlToBlob`). */
  toBlob?: (dataUrl: string) => Blob;
}

export interface ValidatedDocumentMeta {
  id: string;
  subjectId: string;
  name: string;
  fileExtension: string;
  mimeType: string;
  sizeBytes?: number;
  createdAt: string;
  isExternalLink?: boolean;
  externalUrl?: string;
}

export interface ValidatedDocumentsPayload {
  metadata: ValidatedDocumentMeta[];
  blobs: { id: string; blob: Blob }[];
}

const SAFE_EXTERNAL_URL = /^https?:\/\//i;
/** Una grabación dura 10 s: más de esto no es una de las nuestras. */
const MAX_SOUND_BYTES = 2 * 1024 * 1024;
const MAX_SOUND_MS = 60_000;
const CAMPUS_KINDS: readonly CampusItemKind[] = ['due', 'open', 'close', 'other'];

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function readRecords(data: UnknownRecord, key: string, requiredStrings: readonly string[]): UnknownRecord[] {
  const value = data[key];
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new Error(`${INVALID_BACKUP_MESSAGE} (la sección "${key}" no es una lista).`);
  }
  return value.map((item, index) => {
    if (!isRecord(item) || !requiredStrings.every((field) => isString(item[field]))) {
      throw new Error(`${INVALID_BACKUP_MESSAGE} (registro ${index + 1} de "${key}" incompleto).`);
    }
    return item;
  });
}

/** Configuración de página de un apunte (tamaño, márgenes y número de página), si es válida. */
function parsePageSetup(value: unknown): { pageSetup: NotePageSetup } | null {
  if (!isRecord(value)) return null;
  const pageSetup: NotePageSetup = {};
  if (isString(value.size) && value.size in PAPER_SIZES) pageSetup.size = value.size as NotePageSetup['size'];
  if (isString(value.margins) && value.margins in MARGIN_PRESETS) pageSetup.margins = value.margins as NotePageSetup['margins'];
  if (typeof value.pageNumbers === 'boolean') pageSetup.pageNumbers = value.pageNumbers;
  return Object.keys(pageSetup).length > 0 ? { pageSetup } : null;
}

/** Sesiones del modo estudio de un respaldo: solo las que tienen fecha y minutos válidos. */
function parseStudySessions(data: UnknownRecord): StudySession[] | null {
  if (data.studySessions === undefined) return null;
  const sessions: StudySession[] = [];
  for (const raw of readRecords(data, 'studySessions', ['id', 'startedAt'])) {
    if (typeof raw.minutes !== 'number' || !Number.isFinite(raw.minutes) || raw.minutes <= 0) continue;
    if (Number.isNaN(Date.parse(raw.startedAt as string))) continue;
    sessions.push({
      id: (raw.id as string).slice(0, 80),
      subjectId: isString(raw.subjectId) && raw.subjectId ? raw.subjectId.slice(0, 80) : undefined,
      startedAt: raw.startedAt as string,
      minutes: Math.min(600, Math.round(raw.minutes)),
    });
  }
  return sessions;
}

/** Subtareas de una tarea del respaldo (con texto, hasta el máximo del contrato). */
function parseChecklist(value: unknown): AgendaChecklistItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: AgendaChecklistItem[] = [];
  for (const raw of value.slice(0, AGENDA_LIMITS.steps)) {
    if (!isRecord(raw) || !isString(raw.text) || !raw.text.trim()) continue;
    items.push({ id: isString(raw.id) ? raw.id.slice(0, 80) : crypto.randomUUID(), text: raw.text.trim().slice(0, AGENDA_LIMITS.step), done: raw.done === true });
  }
  return items.length ? items : undefined;
}

/** Avisos de repaso de un examen del respaldo (solo los conocidos, sin repetir). */
function parseStudy(value: unknown): AgendaStudyLead[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const leads = AGENDA_STUDY_LEADS.filter((lead) => value.includes(lead));
  return leads.length ? leads : undefined;
}

function parseCampusCourses(data: UnknownRecord): CampusCourse[] | null {
  if (data.campusCourses === undefined) return null;
  return readRecords(data, 'campusCourses', ['code']).map((raw) => ({
    code: (raw.code as string).slice(0, 120),
    name: isString(raw.name) && raw.name ? raw.name.slice(0, 300) : undefined,
    ...(raw.ignored === true ? { ignored: true } : { subjectId: isString(raw.subjectId) && raw.subjectId ? raw.subjectId.slice(0, 80) : undefined }),
    lastSubjectId: isString(raw.lastSubjectId) && raw.lastSubjectId ? raw.lastSubjectId.slice(0, 80) : undefined,
    updatedAt: isString(raw.updatedAt) ? raw.updatedAt : new Date().toISOString(),
  }));
}

function parseCampusAttachments(value: unknown): CampusAttachment[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list = value
    .filter((item): item is UnknownRecord => isRecord(item) && isString(item.name) && isString(item.url) && /^https?:\/\/[^\s]{1,990}$/.test(item.url))
    .slice(0, 40)
    .map((item) => ({ name: (item.name as string).slice(0, 200), url: item.url as string, kind: item.kind === 'file' ? ('file' as const) : ('link' as const) }));
  return list.length ? list : undefined;
}

function parseCampusEvents(data: UnknownRecord): CampusEvent[] {
  return readRecords(data, 'campusEvents', ['uid', 'course', 'title', 'date']).flatMap((raw) =>
    isDateKey(raw.date)
      ? [
          {
            uid: (raw.uid as string).slice(0, 200),
            course: (raw.course as string).slice(0, 120),
            kind: CAMPUS_KINDS.includes(raw.kind as CampusItemKind) ? (raw.kind as CampusItemKind) : 'other',
            title: (raw.title as string).slice(0, 140),
            date: raw.date,
            time: isTimeValue(raw.time) ? raw.time : undefined,
            description: isString(raw.description) ? raw.description.slice(0, 8000) : '',
            eventId: isString(raw.eventId) && raw.eventId ? raw.eventId : undefined,
            url: isString(raw.url) && /^https:\/\/[^\s]{1,490}$/.test(raw.url) ? raw.url : undefined,
            statement: isString(raw.statement) && raw.statement ? raw.statement.slice(0, 20000) : undefined,
            attachments: parseCampusAttachments(raw.attachments),
            inCalendar: typeof raw.inCalendar === 'boolean' ? raw.inCalendar : undefined,
          },
        ]
      : []
  );
}

/** Avisos extra de un evento del respaldo (ADR 043). */
function parseAlerts(raw: UnknownRecord): Pick<AgendaEvent, 'reminders' | 'remindAt' | 'dailyReminder'> {
  const reminders = Array.isArray(raw.reminders) ? cleanAlertLeads(raw.reminders) : [];
  const remindAt = Array.isArray(raw.remindAt) ? cleanRemindAt(raw.remindAt) : [];
  return {
    reminders: reminders.length ? reminders : undefined,
    remindAt: remindAt.length ? remindAt : undefined,
    dailyReminder: cleanDailyReminder(raw.dailyReminder),
  };
}

/** Eventos de la agenda de un respaldo (puede venir de otra persona): se valida cada campo. */
function parseAgendaEvents(data: UnknownRecord): AgendaEvent[] | null {
  if (data.agendaEvents === undefined) return null;
  const now = new Date().toISOString();
  const text = (value: unknown, max: number) => (isString(value) && value.trim() ? value.trim().slice(0, max) : undefined);
  const events: AgendaEvent[] = [];
  for (const raw of readRecords(data, 'agendaEvents', ['id', 'title', 'date'])) {
    if (!isDateKey(raw.date)) continue;
    const type: AgendaEventType = AGENDA_EVENT_TYPES.includes(raw.type as AgendaEventType) ? (raw.type as AgendaEventType) : 'reminder';
    const remind: AgendaReminderLead = AGENDA_REMINDER_LEADS.includes(raw.remind as AgendaReminderLead) ? (raw.remind as AgendaReminderLead) : 'none';
    events.push({
      id: raw.id as string,
      type,
      title: (raw.title as string).slice(0, AGENDA_LIMITS.title),
      date: raw.date,
      endDate: type === 'holiday' && isDateKey(raw.endDate) && raw.endDate > raw.date ? raw.endDate : undefined,
      time: type !== 'holiday' && isTimeValue(raw.time) ? raw.time : undefined,
      subjectId: type !== 'holiday' ? text(raw.subjectId, 80) : undefined,
      place: text(raw.place, AGENDA_LIMITS.place),
      notes: text(raw.notes, AGENDA_LIMITS.notes),
      remind: type === 'holiday' ? 'none' : remind,
      // Avisos de ADR 043: solo valores conocidos; una lista vacía no se guarda
      ...(type === 'holiday' ? {} : parseAlerts(raw)),
      sound: type !== 'holiday' ? text(raw.sound, 80) : undefined,
      yearly: AGENDA_YEARLY_TYPES.includes(type) && raw.yearly === true ? true : undefined,
      done: storedDone(type, raw.done === true),
      checklist: type === 'task' ? parseChecklist(raw.checklist) : undefined,
      study: type === 'exam' ? parseStudy(raw.study) : undefined,
      seriesId: text(raw.seriesId, 80),
      createdAt: isString(raw.createdAt) ? raw.createdAt : now,
      updatedAt: isString(raw.updatedAt) ? raw.updatedAt : now,
    });
  }
  return events;
}

/** Grabaciones de los avisos (ADR 051): solo audio de formatos conocidos y de tamaño razonable. */
function parseAgendaSounds(data: UnknownRecord, toBlob: (dataUrl: string) => Blob): AgendaSound[] | null {
  if (data.agendaSounds === undefined) return null;
  const sounds: AgendaSound[] = [];
  for (const raw of readRecords(data, 'agendaSounds', ['id'])) {
    const id = raw.id as string;
    const match = isString(raw.dataUrl) ? SAFE_AUDIO_DATA_URL.exec(raw.dataUrl) : null;
    if (!id || id.length > 80 || !match || !isString(raw.dataUrl)) continue;
    const blob = toBlob(raw.dataUrl);
    if (blob.size === 0 || blob.size > MAX_SOUND_BYTES) continue;
    sounds.push({
      id,
      name: (isString(raw.name) && raw.name.trim().slice(0, 80)) || 'Mi grabación',
      mimeType: match[1],
      blob,
      durationMs: typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs) ? Math.min(MAX_SOUND_MS, Math.max(0, Math.round(raw.durationMs))) : 0,
      createdAt: isString(raw.createdAt) ? raw.createdAt : new Date().toISOString(),
    });
  }
  return sounds;
}

/**
 * Valida la forma de un respaldo antes de tocar la base de datos. El archivo puede venir de
 * otra persona, así que el HTML de los apuntes se sanitiza y se descartan imágenes no rasterizadas.
 */
export function parseBackupPayload(parsed: unknown, options: ParseBackupOptions): ParsedBackup {
  if (!isRecord(parsed) || !isRecord(parsed.data) || !Array.isArray(parsed.data.subjects)) {
    throw new Error(INVALID_BACKUP_MESSAGE);
  }
  const { sanitizeHtml, toBlob = dataUrlToBlob } = options;
  const data = parsed.data;

  const subjects = readRecords(data, 'subjects', ['id', 'name']) as unknown as Subject[];
  const professors = readRecords(data, 'professors', ['id', 'name']).map((raw) => ({
    ...raw,
    subjectIds: Array.isArray(raw.subjectIds) ? raw.subjectIds.filter(isString) : [],
  })) as unknown as Professor[];
  const scheduleSlots = readRecords(data, 'scheduleSlots', ['id', 'subjectId']) as unknown as ScheduleSlot[];

  const notes: Note[] = readRecords(data, 'notes', ['id', 'subjectId']).map((raw) => {
    const now = new Date().toISOString();
    return {
      id: raw.id as string,
      subjectId: raw.subjectId as string,
      title: isString(raw.title) ? raw.title : '',
      content: isString(raw.content) ? sanitizeHtml(raw.content) : '',
      tags: Array.isArray(raw.tags) ? raw.tags.filter(isString) : [],
      ...(raw.docFormat === 'apa' ? { docFormat: 'apa' as const } : {}),
      ...(parsePageSetup(raw.pageSetup) ?? {}),
      createdAt: isString(raw.createdAt) ? raw.createdAt : now,
      updatedAt: isString(raw.updatedAt) ? raw.updatedAt : now,
    };
  });

  const images: NoteImage[] = [];
  for (const raw of readRecords(data, 'images', ['id', 'noteId'])) {
    const match = isString(raw.dataUrl) ? SAFE_IMAGE_DATA_URL.exec(raw.dataUrl) : null;
    if (!match || !isString(raw.dataUrl)) continue;
    images.push({
      id: raw.id as string,
      noteId: raw.noteId as string,
      name: isString(raw.name) ? raw.name : 'imagen',
      mimeType: match[1],
      blob: toBlob(raw.dataUrl),
      createdAt: isString(raw.createdAt) ? raw.createdAt : new Date().toISOString(),
    });
  }

  // Notas de voz: solo formatos de audio conocidos (el respaldo puede venir de otra persona)
  const audios: NoteAudio[] = [];
  for (const raw of readRecords(data, 'audios', ['id', 'noteId'])) {
    const match = isString(raw.dataUrl) ? SAFE_AUDIO_DATA_URL.exec(raw.dataUrl) : null;
    if (!match || !isString(raw.dataUrl)) continue;
    audios.push({
      id: raw.id as string,
      noteId: raw.noteId as string,
      name: isString(raw.name) ? raw.name.slice(0, 80) : 'Nota de voz',
      mimeType: match[1],
      blob: toBlob(raw.dataUrl),
      durationMs: typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs) ? Math.max(0, raw.durationMs) : 0,
      createdAt: isString(raw.createdAt) ? raw.createdAt : new Date().toISOString(),
    });
  }

  return {
    subjects,
    professors,
    scheduleSlots,
    notes,
    images,
    audios,
    agendaEvents: parseAgendaEvents(data),
    agendaSounds: parseAgendaSounds(data, toBlob),
    studySessions: parseStudySessions(data),
    campusCourses: parseCampusCourses(data),
    campusEvents: parseCampusEvents(data),
  };
}

/**
 * Valida y convierte la lista de archivos de Biblioteca recibida en un respaldo SIN tocar nada todavía.
 */
export function validateDocumentsPayload(raw: unknown, options: { toBlob?: (dataUrl: string) => Blob } = {}): ValidatedDocumentsPayload {
  const { toBlob = dataUrlToBlob } = options;
  if (!Array.isArray(raw)) throw new Error('La lista de archivos recibida no es válida.');
  const metadata: ValidatedDocumentMeta[] = [];
  const blobs: { id: string; blob: Blob }[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) throw new Error('Un archivo recibido no es válido.');
    const doc = item as Record<string, unknown>;
    if (!isString(doc.id) || !isString(doc.subjectId) || !isString(doc.name) || !isString(doc.createdAt)) {
      throw new Error('Un archivo recibido no tiene sus datos completos.');
    }
    const isLink = doc.isExternalLink === true;
    if (isLink && !(isString(doc.externalUrl) && SAFE_EXTERNAL_URL.test(doc.externalUrl))) {
      throw new Error(`El enlace «${doc.name}» no es válido.`);
    }
    if (!isLink && !(isString(doc.dataUrl) && doc.dataUrl.startsWith('data:'))) {
      throw new Error(`El archivo «${doc.name}» llegó sin contenido.`);
    }
    metadata.push({
      id: doc.id,
      subjectId: doc.subjectId,
      name: doc.name,
      fileExtension: isString(doc.fileExtension) ? doc.fileExtension : 'bin',
      mimeType: isString(doc.mimeType) ? doc.mimeType : 'application/octet-stream',
      sizeBytes: typeof doc.sizeBytes === 'number' ? doc.sizeBytes : undefined,
      createdAt: doc.createdAt,
      isExternalLink: isLink || undefined,
      externalUrl: isLink ? (doc.externalUrl as string) : undefined,
    });
    if (!isLink) blobs.push({ id: doc.id, blob: toBlob(doc.dataUrl as string) });
  }
  return { metadata, blobs };
}
