import { Capacitor } from '@capacitor/core';
import { db } from '../db/AppDatabase';
import type { Note, NoteAudio, NoteImage } from '../../features/notes/types';
import type { Subject } from '../../features/subjects/types';
import type { Professor } from '../../features/professors/types';
import type { ScheduleSlot } from '../../features/schedule/types';
import {
  AGENDA_EVENT_TYPES,
  AGENDA_LIMITS,
  AGENDA_REMINDER_LEADS,
  AGENDA_STUDY_LEADS,
  AGENDA_YEARLY_TYPES,
  type AgendaChecklistItem,
  type AgendaEvent,
  type AgendaStudyLead,
  type AgendaEventType,
  type AgendaReminderLead,
} from '../../features/agenda/types';
import type { StudySession } from '../../features/study/types';
import type { CampusAttachment, CampusCourse, CampusEvent, CampusItemKind } from '../../features/campus/types';
import { storedDone } from '../../features/agenda/utils/agendaCompletion';
import { isDateKey, isTimeValue } from '../../features/agenda/utils/agendaDates';
import { cleanAlertLeads, cleanDailyReminder, cleanRemindAt } from '../../features/agenda/utils/agendaAlerts';
import { WidgetBridge } from '../plugins/widgetBridge';
import { sanitizeNoteHtml } from './sanitizeHtml';
import { SAFE_AUDIO_DATA_URL, SAFE_IMAGE_DATA_URL, blobToDataUrl, dataUrlToBlob } from './dataUrl';
import { exportDocuments, prepareDocuments, replaceAllDocuments } from '../../features/subjects/services/documentStorage';
import { applySettingsBackup, collectSettingsForBackup, parseSettingsBackup } from '../../features/settings/services/settingsBackup';
import { readStoredSettings } from '../../features/settings/hooks/useAppSettings';
import { MARGIN_PRESETS, PAPER_SIZES } from '../../features/notes/utils/pageSetup';
import type { NotePageSetup } from '../../features/notes/types';
import type { BackupScope } from '../../features/settings/types';

export interface ExportResult {
  method: 'downloads' | 'share' | 'file-picker' | 'clipboard' | 'download';
  canceled?: boolean;
  fileName?: string;
}

export interface BackupOptions {
  /**
   * Incluir la sección Archivos (documentos de cada materia, con su contenido). La usa la
   * transferencia entre dispositivos; la copia completa también la lleva.
   */
  includeDocuments?: boolean;
  /**
   * 'full': además, el perfil (nombre, carrera, foto), los colores, el papel tapiz (con su foto) y
   * las preferencias, y los Archivos de las materias. 'data': solo los datos del semestre. Sin
   * valor: lo elegido en Ajustes → Datos y copias de seguridad (de fábrica, 'full').
   */
  scope?: BackupScope;
}

/** Lo elegido en Ajustes para las copias (de fábrica, la completa). */
export function currentBackupScope(): BackupScope {
  return readStoredSettings().backupScope ?? 'full';
}

/**
 * Genera la cadena JSON y el nombre de archivo con todos los datos del semestre actual.
 */
export async function generateBackupData(options: BackupOptions = {}): Promise<{ jsonString: string; fileName: string }> {
  const subjects = await db.subjects.toArray();
  const professors = await db.professors.toArray();
  const scheduleSlots = await db.scheduleSlots.toArray();
  const notes = await db.notes.toArray();
  const rawImages = await db.noteImages.toArray();
  const rawAudios = await db.noteAudios.toArray();
  const agendaEvents = await db.agendaEvents.toArray();
  const studySessions = await db.studySessions.toArray();
  const campusCourses = await db.campusCourses.toArray();
  const campusEvents = await db.campusEvents.toArray();
  const scope = options.scope ?? currentBackupScope();
  const full = scope === 'full';
  const personal = full ? collectSettingsForBackup() : null;

  const serializedImages = await Promise.all(
    rawImages.map(async (img) => ({
      id: img.id,
      noteId: img.noteId,
      name: img.name,
      mimeType: img.mimeType,
      dataUrl: await blobToDataUrl(img.blob),
      createdAt: img.createdAt,
    }))
  );

  const serializedAudios = await Promise.all(
    rawAudios.map(async (audio) => ({
      id: audio.id,
      noteId: audio.noteId,
      name: audio.name,
      mimeType: audio.mimeType,
      durationMs: audio.durationMs,
      dataUrl: await blobToDataUrl(audio.blob),
      createdAt: audio.createdAt,
    }))
  );

  const backupData = {
    version: 2,
    exportedAt: new Date().toISOString(),
    // 'full' = con perfil y personalización (desde 1.7.11.13)
    scope,
    data: {
      subjects,
      professors,
      scheduleSlots,
      notes,
      images: serializedImages,
      // Notas de voz (desde 1.7.10.63); los respaldos anteriores simplemente no traen esta sección
      audios: serializedAudios,
      // Agenda (desde 1.7.10.92); si falta, al restaurar no se toca la agenda actual
      agendaEvents,
      // Modo estudio; si falta (respaldo anterior), al restaurar no se toca el registro actual
      studySessions,
      // Campus virtual: cursos asociados y lo recibido. El enlace (campusConnection) es un secreto y NUNCA va aquí
      campusCourses,
      campusEvents,
      // Archivos de las materias: en la copia completa y en la transferencia. Si falta, al restaurar no se tocan.
      ...(options.includeDocuments || full ? { documents: await exportDocuments() } : {}),
      // Perfil y personalización (copia completa, desde 1.7.11.13). Si falta, al restaurar no se tocan.
      ...(personal ? { settings: personal.settings, ...(personal.wallpaperImage ? { wallpaperImage: personal.wallpaperImage } : {}) } : {}),
    },
  };

  const jsonString = JSON.stringify(backupData, null, 2);
  const fileName = `agenda_universitaria_${full ? 'copia_completa' : 'backup'}_${new Date().toISOString().split('T')[0]}.json`;
  return { jsonString, fileName };
}

/**
 * 1. Guardar directamente en la carpeta de Descargas (Download) de Android
 */
export async function saveBackupToDownloads(): Promise<{ success: boolean; fileName: string }> {
  const { jsonString, fileName } = await generateBackupData();

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await WidgetBridge.saveToDownloads({
        content: jsonString,
        fileName,
      });
      return { success: true, fileName: res.fileName || fileName };
    } catch (e) {
      console.warn('Fallo guardando en MediaStore Downloads:', e);
    }
  }

  // Fallback para navegador web
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
  return { success: true, fileName };
}

/**
 * 2. Compartir respaldo mediante la hoja nativa de Android (WhatsApp, Drive, Gmail, etc.)
 */
export async function shareBackup(): Promise<{ success: boolean; canceled?: boolean }> {
  const { jsonString, fileName } = await generateBackupData();

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await WidgetBridge.shareJsonFile({
        content: jsonString,
        fileName,
      });
      return { success: res.success };
    } catch (e) {
      console.warn('Fallo compartiendo archivo nativo:', e);
    }
  }

  // Fallback web: Web Share API si está disponible
  const blob = new Blob([jsonString], { type: 'application/json' });
  if (typeof navigator !== 'undefined' && 'canShare' in navigator) {
    try {
      const file = new File([blob], fileName, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Respaldo Agenda Universitaria',
          text: 'Copia de seguridad en formato JSON de la Agenda Universitaria.',
        });
        return { success: true };
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { success: false, canceled: true };
      }
    }
  }

  // Si no se puede compartir, copiar al portapapeles como respaldo seguro
  await copyBackupToClipboard();
  return { success: true };
}

/**
 * 3. Guardar como... eligiendo carpeta con Storage Access Framework (SAF) o File System API
 */
export async function saveBackupWithPicker(): Promise<ExportResult> {
  const { jsonString, fileName } = await generateBackupData();
  const blob = new Blob([jsonString], { type: 'application/json' });

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await WidgetBridge.exportJsonFile({
        content: jsonString,
        fileName,
      });
      if (res && res.canceled) {
        return { method: 'file-picker', canceled: true };
      }
      return { method: 'file-picker', canceled: false };
    } catch (e) {
      console.warn('Fallo en selector SAF:', e);
    }
  }

  if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
    try {
      const handle = await (window as unknown as {
        showSaveFilePicker: (options?: unknown) => Promise<{
          createWritable: () => Promise<{
            write: (data: unknown) => Promise<void>;
            close: () => Promise<void>;
          }>;
        }>;
      }).showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: 'Archivo de Respaldo JSON',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return { method: 'file-picker', canceled: false };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { method: 'file-picker', canceled: true };
      }
    }
  }

  // Fallback si el selector no está disponible
  return saveBackupToDownloads().then((r) => ({
    method: 'downloads',
    fileName: r.fileName,
  }));
}

/**
 * 4. Copiar texto JSON completo al portapapeles (Infalible, cero permisos requeridos)
 */
export async function copyBackupToClipboard(): Promise<boolean> {
  const { jsonString } = await generateBackupData();
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(jsonString);
      return true;
    }
  } catch {
    // Continuar a fallback
  }

  // Fallback clásico con textarea oculto
  try {
    const textArea = document.createElement('textarea');
    textArea.value = jsonString;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch (err) {
    console.error('Error al copiar al portapapeles:', err);
    return false;
  }
}

/**
 * Función compatible retrocompatible: exporta de forma inteligente
 */
export async function exportDatabaseBackup(): Promise<ExportResult> {
  if (Capacitor.isNativePlatform()) {
    // En Android, primero intentar guardar en Descargas directamente
    try {
      const res = await saveBackupToDownloads();
      return { method: 'downloads', fileName: res.fileName };
    } catch {
      return saveBackupWithPicker();
    }
  }
  return saveBackupWithPicker();
}

/**
 * Restaura toda la base de datos a partir de una cadena JSON en texto crudo
 */
export async function restoreFromRawJson(rawText: string): Promise<void> {
  let cleanText = (rawText || '').trim();

  // Eliminar Byte Order Mark (BOM) UTF-8 si está presente al inicio del archivo
  if (cleanText.charCodeAt(0) === 0xfeff) {
    cleanText = cleanText.slice(1).trim();
  }

  if (!cleanText || cleanText.length === 0) {
    throw new Error(
      'El archivo de respaldo seleccionado está completamente vacío (0 bytes). Verifica que seleccionaste el archivo correcto o usa la opción "Restaurar Pegando Texto".'
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanText);
  } catch (err: unknown) {
    if (err instanceof SyntaxError) {
      throw new Error(
        'El archivo seleccionado no tiene un formato JSON válido o está incompleto (Unexpected end of JSON input). Si guardaste el respaldo recientemente, asegúrate de que se descargó completo o prueba la opción "Restaurar Pegando Texto".'
      );
    }
    throw err;
  }

  const backup = parseBackupPayload(parsed);
  // Archivos: se validan y convierten ANTES de borrar nada (si algo falla, no se pierde nada)
  const rawDocuments = (parsed as { data?: { documents?: unknown } }).data?.documents;
  const documents = rawDocuments === undefined ? null : prepareDocuments(rawDocuments);
  const rawData = (parsed as { data?: { settings?: unknown; wallpaperImage?: unknown } }).data;
  const personal = parseSettingsBackup(rawData?.settings, rawData?.wallpaperImage);

  await db.transaction('rw', [db.subjects, db.professors, db.scheduleSlots, db.notes, db.noteImages, db.noteAudios, db.agendaEvents, db.studySessions, db.campusCourses, db.campusEvents, db.campusNews], async () => {
    await db.subjects.clear();
    await db.professors.clear();
    await db.scheduleSlots.clear();
    await db.notes.clear();
    await db.noteImages.clear();
    await db.noteAudios.clear();

    if (backup.subjects.length) await db.subjects.bulkAdd(backup.subjects);
    if (backup.professors.length) await db.professors.bulkAdd(backup.professors);
    if (backup.scheduleSlots.length) await db.scheduleSlots.bulkAdd(backup.scheduleSlots);
    if (backup.notes.length) await db.notes.bulkAdd(backup.notes);
    if (backup.images.length) await db.noteImages.bulkAdd(backup.images);
    if (backup.audios.length) await db.noteAudios.bulkAdd(backup.audios);
    // Un respaldo anterior a la Agenda no trae esta sección: la agenda actual se conserva
    if (backup.agendaEvents) {
      await db.agendaEvents.clear();
      if (backup.agendaEvents.length) await db.agendaEvents.bulkAdd(backup.agendaEvents);
      // Lo recibido del campus apunta a los eventos de la agenda: se reemplaza con ella. Un respaldo
      // anterior no lo trae: queda vacío y la próxima importación lo vuelve a enlazar sin duplicar.
      await db.campusEvents.clear();
      if (backup.campusEvents.length) await db.campusEvents.bulkPut(backup.campusEvents);
      // Las novedades hablan de la agenda que se acaba de reemplazar: la bandeja empieza de nuevo
      await db.campusNews.clear();
    }
    if (backup.studySessions) {
      await db.studySessions.clear();
      if (backup.studySessions.length) await db.studySessions.bulkAdd(backup.studySessions);
    }
    if (backup.campusCourses) {
      await db.campusCourses.clear();
      if (backup.campusCourses.length) await db.campusCourses.bulkPut(backup.campusCourses);
    }
  });

  if (documents) await replaceAllDocuments(documents);
  if (personal) applySettingsBackup(personal);
}

type UnknownRecord = Record<string, unknown>;

interface ParsedBackup {
  subjects: Subject[];
  professors: Professor[];
  scheduleSlots: ScheduleSlot[];
  notes: Note[];
  images: NoteImage[];
  audios: NoteAudio[];
  /** null si el respaldo es anterior a la Agenda. */
  agendaEvents: AgendaEvent[] | null;
  /** null = el respaldo no trae la sección (anterior al campus virtual). */
  campusCourses: CampusCourse[] | null;
  campusEvents: CampusEvent[];
  /** null si el respaldo es anterior al modo estudio. */
  studySessions: StudySession[] | null;
}

const INVALID_BACKUP_MESSAGE = 'El archivo no contiene un formato de respaldo válido de Agenda Universitaria.';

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

/**
 * Valida la forma de un respaldo antes de tocar la base de datos. El archivo puede venir de
 * otra persona, así que el HTML de los apuntes se sanitiza y se descartan imágenes no rasterizadas.
 */
function parseBackupPayload(parsed: unknown): ParsedBackup {
  if (!isRecord(parsed) || !isRecord(parsed.data) || !Array.isArray(parsed.data.subjects)) {
    throw new Error(INVALID_BACKUP_MESSAGE);
  }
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
      content: isString(raw.content) ? sanitizeNoteHtml(raw.content) : '',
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
      blob: dataUrlToBlob(raw.dataUrl),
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
      blob: dataUrlToBlob(raw.dataUrl),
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
    studySessions: parseStudySessions(data),
    campusCourses: parseCampusCourses(data),
    campusEvents: parseCampusEvents(data),
  };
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

const CAMPUS_KINDS: readonly CampusItemKind[] = ['due', 'open', 'close', 'other'];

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

/**
 * 5. Restaura toda la base de datos de forma nativa e infalible en Android mediante SAF (Storage Access Framework)
 */
export async function pickAndRestoreBackup(): Promise<{ success: boolean; canceled?: boolean }> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await WidgetBridge.pickAndReadJsonFile();
      if (res.canceled) {
        return { success: false, canceled: true };
      }
      if (res.content) {
        await restoreFromRawJson(res.content);
        return { success: true, canceled: false };
      }
    } catch (e) {
      console.warn('Fallo en selector nativo pickAndReadJsonFile:', e);
      throw e;
    }
  }
  return { success: false, canceled: false };
}

/**
 * Restaura toda la base de datos a partir de un archivo File (.json) en navegadores web
 */
export async function importDatabaseBackup(file: File): Promise<void> {
  let text = '';
  try {
    text = await file.text();
  } catch {
    text = '';
  }

  // Si file.text() devolvió vacío en algún WebView, recurrir a FileReader tradicional
  if (!text || text.trim() === '') {
    text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string) || '');
      reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
      reader.readAsText(file, 'UTF-8');
    });
  }

  if (!text || text.trim() === '') {
    throw new Error('El archivo seleccionado está vacío (0 bytes). Verifica que elegiste la copia de seguridad correcta.');
  }

  await restoreFromRawJson(text);
}
