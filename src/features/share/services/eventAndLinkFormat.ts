import {
  AGENDA_DEFAULT_LEAD,
  AGENDA_EVENT_TYPES,
  type AgendaEvent,
  type AgendaEventType,
  type CreateAgendaEventDTO,
} from '../../agenda/types/index.ts';
import type { TimeFormat } from '../../settings/types.ts';

/**
 * Formatos independientes `.agevent` y `agenda_link` (ADR 046 §4).
 * Módulo puro sin dependencias de DOM, Vite ni Capacitor para ejecutarse también en `node --test`.
 */
export const SHARE_APP_ID = 'agenda-universitaria';
export const AGEVENT_TYPE = 'agenda_event';
export const AGEVENT_EXTENSION = '.agevent';
export const AGEVENT_MIME_TYPE = 'application/vnd.agenda-universitaria.event+json';
export const AGEVENT_MAX_CHARS = 131_072; // 128 KiB
export const AGEVENT_FORMAT_VERSION = 1;

export const AGLINK_TYPE = 'agenda_link';
export const AGLINK_MAX_CHARS = 16_384;
export const AGLINK_FORMAT_VERSION = 1;

const TITLE_LIMIT = 120;
const NOTES_LIMIT = 4_000;
const CHECKLIST_LIMIT = 40;
const CHECK_TEXT_LIMIT = 160;
const URL_MAX_LENGTH = 2_000;
const DEFAULT_APP_VERSION = '1.7.11.29';

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_KEY_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export interface AgendaEventSharePayload {
  kind: AgendaEventType;
  title: string;
  date: string;
  endDate?: string;
  time?: string;
  place?: string;
  notes?: string;
  subject?: string;
  checklist?: string[];
}

export interface AgendaEventSharePackage {
  app: typeof SHARE_APP_ID;
  type: typeof AGEVENT_TYPE;
  formatVersion: number;
  exportedAt: string;
  appVersion: string;
  payload: AgendaEventSharePayload;
}

export interface LinkSharePackage {
  name: string;
  url: string;
  subjectName?: string;
  exportedAt: string;
  appVersion: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanLine(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLength).trim();
  return text || undefined;
}

function cleanMultiline(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLength)
    .trim();
  return text || undefined;
}

function safeSlug(name: string, fallback: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60);
  return base || fallback;
}

function isValidLocalDateKey(value: string): boolean {
  if (!DATE_KEY_PATTERN.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const probe = new Date(y, m - 1, d);
  return probe.getFullYear() === y && probe.getMonth() === m - 1 && probe.getDate() === d;
}

function newId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatTimeForText(time: string, timeFormat?: TimeFormat): string {
  if (timeFormat !== '12h') return time;
  const [hh, mm] = time.split(':').map(Number);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return time;
  const suffix = hh >= 12 ? 'p. m.' : 'a. m.';
  const h12 = hh % 12 || 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${suffix}`;
}

function formatDateForText(dateKey: string): string {
  if (!isValidLocalDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}

const EVENT_TYPE_LABEL: Record<AgendaEventType, string> = {
  task: 'Tarea',
  exam: 'Examen',
  lesson: 'Lección',
  forum: 'Foro',
  birthday: 'Cumpleaños',
  reminder: 'Recordatorio',
  holiday: 'Día libre',
};

function parseEnvelope(
  rawJson: string,
  options: { type: string; currentVersion: number; maxChars: number; invalidMessage: string; tooLargeMessage: string; newerVersionMessage: string }
): { body: Record<string, unknown>; formatVersion: number; exportedAt: string; appVersion: string } {
  if (rawJson.length > options.maxChars) throw new Error(options.tooLargeMessage);
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error(options.invalidMessage);
  }
  if (!isRecord(parsed) || parsed.app !== SHARE_APP_ID || parsed.type !== options.type) {
    throw new Error(options.invalidMessage);
  }
  const formatVersion = parsed.formatVersion;
  if (typeof formatVersion !== 'number' || !Number.isInteger(formatVersion) || formatVersion < 1) {
    throw new Error(options.invalidMessage);
  }
  if (formatVersion > options.currentVersion) throw new Error(options.newerVersionMessage);
  const exportedAt =
    typeof parsed.exportedAt === 'string' && !Number.isNaN(Date.parse(parsed.exportedAt))
      ? parsed.exportedAt
      : new Date().toISOString();
  return { body: parsed, formatVersion, exportedAt, appVersion: cleanLine(parsed.appVersion, 20) ?? '' };
}

/** Nombre sugerido para el archivo `.agevent`. */
export function ageventFileName(title: string): string {
  return `Evento_${safeSlug(title, 'evento')}${AGEVENT_EXTENSION}`;
}

/** Construye el JSON `.agevent` compatible con Nativa (`RoomAgendaEvent.kt`). */
export function buildAgevent(event: AgendaEvent, subjectName?: string, appVersion = DEFAULT_APP_VERSION): string {
  const payload: AgendaEventSharePayload = {
    kind: event.type,
    title: event.title.trim().slice(0, TITLE_LIMIT),
    date: event.date,
  };
  if (event.endDate && event.type === 'holiday' && event.endDate >= event.date) payload.endDate = event.endDate;
  if (event.time && TIME_KEY_PATTERN.test(event.time)) payload.time = event.time;
  const place = cleanLine(event.place, TITLE_LIMIT);
  if (place) payload.place = place;
  const notes = cleanMultiline(event.notes, NOTES_LIMIT);
  if (notes) payload.notes = notes;
  const subject = cleanLine(subjectName, TITLE_LIMIT);
  if (subject) payload.subject = subject;
  if (event.checklist && event.checklist.length > 0) {
    const items = event.checklist
      .slice(0, CHECKLIST_LIMIT)
      .map((item) => cleanLine(item.text, CHECK_TEXT_LIMIT))
      .filter((text): text is string => Boolean(text));
    if (items.length > 0) payload.checklist = items;
  }

  const envelope: AgendaEventSharePackage = {
    app: SHARE_APP_ID,
    type: AGEVENT_TYPE,
    formatVersion: AGEVENT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion,
    payload,
  };
  return JSON.stringify(envelope);
}

/** Valida un JSON `.agevent` recibido y devuelve su paquete limpio. */
export function parseAgeventContent(content: string): AgendaEventSharePackage {
  const env = parseEnvelope(content, {
    type: AGEVENT_TYPE,
    currentVersion: AGEVENT_FORMAT_VERSION,
    maxChars: AGEVENT_MAX_CHARS,
    invalidMessage: 'Lo recibido no es un evento válido de Agenda Universitaria.',
    tooLargeMessage: 'El evento recibido es demasiado grande.',
    newerVersionMessage: 'Actualiza Agenda Universitaria para abrir este evento.',
  });

  const rawPayload = env.body.payload;
  if (!isRecord(rawPayload)) throw new Error('Lo recibido no es un evento válido de Agenda Universitaria.');

  const kindRaw = cleanLine(rawPayload.kind, 20);
  const kind = AGENDA_EVENT_TYPES.find((t) => t === kindRaw);
  if (!kind) throw new Error('El tipo del evento recibido no es válido.');

  const title = cleanLine(rawPayload.title, TITLE_LIMIT);
  if (!title) throw new Error('El evento recibido no tiene título.');

  const date = cleanLine(rawPayload.date, 10);
  if (!date || !isValidLocalDateKey(date)) throw new Error('La fecha del evento recibido no es válida.');

  const rawEndDate = cleanLine(rawPayload.endDate, 10);
  const endDate = kind === 'holiday' && rawEndDate && isValidLocalDateKey(rawEndDate) && rawEndDate >= date ? rawEndDate : undefined;

  const rawTime = cleanLine(rawPayload.time, 5);
  const time = rawTime && TIME_KEY_PATTERN.test(rawTime) ? rawTime : undefined;

  const place = cleanLine(rawPayload.place, TITLE_LIMIT);
  const notes = cleanMultiline(rawPayload.notes, NOTES_LIMIT);
  const subject = cleanLine(rawPayload.subject, TITLE_LIMIT);

  let checklist: string[] | undefined;
  if (Array.isArray(rawPayload.checklist)) {
    const cleaned = rawPayload.checklist
      .slice(0, CHECKLIST_LIMIT)
      .map((entry) => cleanLine(entry, CHECK_TEXT_LIMIT))
      .filter((entry): entry is string => Boolean(entry));
    if (cleaned.length > 0) checklist = cleaned;
  }

  const payload: AgendaEventSharePayload = {
    kind,
    title,
    date,
    ...(endDate ? { endDate } : {}),
    ...(time ? { time } : {}),
    ...(place ? { place } : {}),
    ...(notes ? { notes } : {}),
    ...(subject ? { subject } : {}),
    ...(checklist ? { checklist } : {}),
  };

  return {
    app: SHARE_APP_ID,
    type: AGEVENT_TYPE,
    formatVersion: env.formatVersion,
    exportedAt: env.exportedAt,
    appVersion: env.appVersion,
    payload,
  };
}

/** Convierte un paquete `.agevent` en un evento nuevo listo para guardar (IDs y checklist reiniciados). */
export function toImportedEventDto(pkg: AgendaEventSharePackage, subjectId?: string): CreateAgendaEventDTO {
  const { payload } = pkg;
  return {
    type: payload.kind,
    title: payload.title,
    date: payload.date,
    ...(payload.endDate ? { endDate: payload.endDate } : {}),
    ...(payload.time ? { time: payload.time } : {}),
    ...(subjectId ? { subjectId } : {}),
    ...(payload.place ? { place: payload.place } : {}),
    ...(payload.notes ? { notes: payload.notes } : {}),
    remind: AGENDA_DEFAULT_LEAD[payload.kind],
    done: false,
    ...(payload.checklist
      ? { checklist: payload.checklist.map((text) => ({ id: newId(), text, done: false })) }
      : {}),
  };
}

function normalizeTitleForMatch(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Busca un evento ya existente con el mismo tipo, fecha y título normalizado. */
export function findDuplicateAgendaEvent(
  pkg: AgendaEventSharePackage,
  existing: readonly AgendaEvent[]
): AgendaEvent | undefined {
  const targetTitle = normalizeTitleForMatch(pkg.payload.title);
  return existing.find(
    (item) =>
      item.type === pkg.payload.kind &&
      item.date === pkg.payload.date &&
      normalizeTitleForMatch(item.title) === targetTitle
  );
}

/** Resumen legible del evento para enviarlo como texto por WhatsApp, correo u otra app. */
export function formatEventAsText(event: AgendaEvent, subjectName?: string, timeFormat?: TimeFormat): string {
  const lines: string[] = [`${EVENT_TYPE_LABEL[event.type]}: ${event.title}`];
  const datePart =
    event.endDate && event.endDate > event.date
      ? `${formatDateForText(event.date)} – ${formatDateForText(event.endDate)}`
      : [formatDateForText(event.date), event.time ? formatTimeForText(event.time, timeFormat) : undefined]
          .filter(Boolean)
          .join(' · ');
  lines.push(datePart);
  if (subjectName?.trim()) lines.push(`Materia: ${subjectName.trim()}`);
  if (event.place?.trim()) lines.push(`Lugar: ${event.place.trim()}`);
  if (event.notes?.trim()) {
    lines.push('');
    lines.push(event.notes.trim());
  }
  if (event.checklist && event.checklist.length > 0) {
    lines.push('');
    for (const item of event.checklist) lines.push(`• ${item.text}`);
  }
  return lines.join('\n').trimEnd();
}

/** Solo esquemas web seguros (`http://` o `https://`); bloquea `javascript:`, `file:`, `data:`, `content:`. */
export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > URL_MAX_LENGTH) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\s\u0000-\u001f\u007f]/.test(trimmed)) return false;
  if (!/^https?:\/\/[^\s/?#]+/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/** Construye el sobre JSON `agenda_link` para compartir un enlace de Biblioteca. */
export function buildAglink(
  doc: { name: string; externalUrl?: string },
  subjectName?: string,
  appVersion = DEFAULT_APP_VERSION
): string {
  const rawUrl = doc.externalUrl?.trim() ?? '';
  if (!isSafeHttpUrl(rawUrl)) throw new Error('El enlace no tiene una dirección web válida.');
  const payload: { name: string; url: string; subject?: string } = {
    name: cleanLine(doc.name, TITLE_LIMIT) ?? 'Enlace',
    url: rawUrl,
  };
  const subject = cleanLine(subjectName, TITLE_LIMIT);
  if (subject) payload.subject = subject;
  return JSON.stringify({
    app: SHARE_APP_ID,
    type: AGLINK_TYPE,
    formatVersion: AGLINK_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion,
    payload,
  });
}

/** Valida un paquete JSON `agenda_link` recibido. */
export function parseAglinkContent(content: string): LinkSharePackage {
  const env = parseEnvelope(content, {
    type: AGLINK_TYPE,
    currentVersion: AGLINK_FORMAT_VERSION,
    maxChars: AGLINK_MAX_CHARS,
    invalidMessage: 'Lo recibido no es un enlace válido de Agenda Universitaria.',
    tooLargeMessage: 'El enlace recibido es demasiado grande.',
    newerVersionMessage: 'Actualiza Agenda Universitaria para abrir este enlace.',
  });
  const payload = env.body.payload;
  if (!isRecord(payload)) throw new Error('Lo recibido no es un enlace válido de Agenda Universitaria.');
  const rawUrl = typeof payload.url === 'string' ? payload.url.trim() : '';
  if (!isSafeHttpUrl(rawUrl)) throw new Error('El enlace recibido no tiene una dirección web segura.');
  const fallbackName = rawUrl.replace(/^https?:\/\//i, '').split('/')[0] || 'Enlace';
  return {
    name: cleanLine(payload.name, TITLE_LIMIT) ?? fallbackName,
    url: rawUrl,
    ...(cleanLine(payload.subject, TITLE_LIMIT) ? { subjectName: cleanLine(payload.subject, TITLE_LIMIT) } : {}),
    exportedAt: env.exportedAt,
    appVersion: env.appVersion,
  };
}
