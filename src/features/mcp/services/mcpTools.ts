import { agendaRepository } from '../../agenda/repositories/agendaRepository';
import { AGENDA_TYPE_LABEL, type AgendaEvent } from '../../agenda/types';
import { isCompletable } from '../../agenda/utils/agendaCompletion';
import { addDaysToKey, holidayOn, longDayLabel, relativeDayLabel, scheduleWeekday, toDateKey } from '../../agenda/utils/agendaDates';
import { fold, optionalBoolean, optionalInteger, optionalString, rejectUnknownKeys, requiredString, resolveDay, type ToolArgs } from './mcpArgs';
import { noteRepository } from '../../notes/repositories/noteRepository';
import { noteAudioRepository } from '../../notes/repositories/noteAudioRepository';
import { noteImageRepository } from '../../notes/repositories/noteImageRepository';
import type { Note, NoteAudio, NoteImage } from '../../notes/types';
import { VOICE_NOTE_ATTR } from '../../notes/utils/voiceNoteEmbeds';
import { professorRepository } from '../../professors/repositories/professorRepository';
import type { Professor } from '../../professors/types';
import { scheduleRepository } from '../../schedule/repositories/scheduleRepository';
import { DAY_NAMES, type DayOfWeek, type ScheduleSlot } from '../../schedule/types';
import { subjectRepository } from '../../subjects/repositories/subjectRepository';
import type { Subject } from '../../subjects/types';
import { studyRepository } from '../../study/repositories/studyRepository';
import { readableSettings } from '../../settings/services/settingsBackup';
import { documentRepository } from '../../subjects/repositories/documentRepository';
import { APP_INFO } from '../../../shared/constants/appInfo';
import { fromDateKey } from '../../../shared/utils/calendarDates';
import { blobToDataUrl } from '../../../shared/utils/dataUrl';
import { mcpUi } from '../state/mcpUiBridge';
import {
  MCP_TOOL_NAMES,
  type McpAgendaItem,
  type McpClassInfo,
  type McpDayClasses,
  type McpMediaExport,
  type McpNoteContent,
  type McpNoteMedia,
  type McpNoteSummary,
  type McpPendingAgenda,
  type McpSubjectInfo,
  type McpToolName,
} from '../types';

/**
 * Herramientas de solo lectura para asistentes de IA (MCP, ADR 015 y ADR 018). Leen con los
 * repositorios de siempre (nunca Dexie directamente), así cada respuesta sale de IndexedDB tal como
 * está ahora. Devuelven datos simples en español; los errores se lanzan con un mensaje para el
 * asistente. Nunca devuelven imágenes ni audios en base64: solo sus datos (exportar_media_apunte
 * entrega el contenido al proceso principal, que lo guarda en archivos).
 */

export interface McpToolContext {
  /** Permisos actuales que manda el proceso principal (para estado_app). */
  permissions?: { write: boolean; autoApply: boolean; areas?: Record<string, boolean> };
}

const MAX_NOTE_CHARS = 20_000;
const MAX_NOTE_RESULTS = 50;
const SNIPPET_RADIUS = 140;
const MAX_RANGE_DAYS = 366;

/** Fecha local AAAA-MM-DD de un instante ISO (no la de UTC). */
const localDay = (iso: string) => toDateKey(new Date(iso));

function byId<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

/* ─────────────────────────────── Estado ─────────────────────────────── */

async function estadoApp(ctx: McpToolContext) {
  const [subjects, notes, events, documentsCount] = await Promise.all([
    subjectRepository.getAll(),
    noteRepository.getAll(),
    agendaRepository.getAll(),
    documentRepository.count(),
  ]);
  const ui = mcpUi().current();
  const write = ctx.permissions?.write === true;
  return {
    app: 'Agenda Universitaria',
    version: APP_INFO.version,
    hoy: toDateKey(new Date()),
    apartado: ui.apartado,
    editorAbierto: ui.editorAbierto,
    materias: subjects.filter((subject) => !subject.isArchived).length,
    materiasArchivadas: subjects.filter((subject) => subject.isArchived).length,
    apuntes: notes.length,
    eventos: events.length,
    archivos: documentsCount,
    permisos: write ? (ctx.permissions?.areas ?? {}) : 'solo lectura',
    modificaciones: write
      ? { permitidas: true, aprobacion: ctx.permissions?.autoApply ? 'sin preguntar (borrar siempre pregunta)' : 'el estudiante aprueba cada cambio' }
      : { permitidas: false, aprobacion: 'modo solo lectura' },
  };
}

/* ─────────────────────────── Materias y docentes ─────────────────────────── */

async function listarMaterias(args: ToolArgs): Promise<McpSubjectInfo[]> {
  rejectUnknownKeys(args, ['incluirArchivadas']);
  const includeArchived = optionalBoolean(args, 'incluirArchivadas') ?? false;
  const [subjects, professors, slots] = await Promise.all([subjectRepository.getAll(), professorRepository.getAll(), scheduleRepository.getAll()]);
  const professorsById = byId(professors);
  return subjects
    .filter((subject) => includeArchived || !subject.isArchived)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map((subject) => ({
      id: subject.id,
      nombre: subject.name,
      codigo: subject.code || undefined,
      creditos: subject.credits,
      color: subject.color,
      aula: subject.classroomDefault || undefined,
      docente: subject.professorId ? professorsById.get(subject.professorId)?.name : undefined,
      docenteId: subject.professorId || undefined,
      clasesPorSemana: slots.filter((slot) => slot.subjectId === subject.id).length,
      archivada: subject.isArchived ? true : undefined,
    }));
}

async function listarProfesores() {
  const [professors, subjects] = await Promise.all([professorRepository.getAll(), subjectRepository.getAll()]);
  const subjectsById = byId(subjects);
  return professors
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map((professor) => ({
      id: professor.id,
      nombre: professor.name,
      correo: professor.email || undefined,
      telefono: professor.phone || undefined,
      oficina: professor.office || undefined,
      notas: professor.notes || undefined,
      materias: professor.subjectIds.map((id) => subjectsById.get(id)?.name).filter((name): name is string => Boolean(name)),
    }));
}

/* ─────────────────────────────── Horario ─────────────────────────────── */

function classInfo(slot: ScheduleSlot, subjectsById: Map<string, Subject>, professorsById: Map<string, Professor>): McpClassInfo | null {
  const subject = subjectsById.get(slot.subjectId);
  if (!subject || subject.isArchived) return null;
  const professorId = slot.professorId ?? subject.professorId;
  return {
    id: slot.id,
    materia: subject.name,
    subjectId: subject.id,
    codigo: subject.code || undefined,
    inicio: slot.startTime,
    fin: slot.endTime,
    modalidad: slot.modality,
    aula: slot.classroom || undefined,
    edificio: slot.building || undefined,
    enlace: slot.virtualLink || undefined,
    docente: professorId ? professorsById.get(professorId)?.name : undefined,
  };
}

async function obtenerHorario() {
  const [slots, subjects, professors] = await Promise.all([scheduleRepository.getAll(), subjectRepository.getAll(), professorRepository.getAll()]);
  const subjectsById = byId(subjects);
  const professorsById = byId(professors);
  const days = ([1, 2, 3, 4, 5, 6, 7] as DayOfWeek[]).map((day) => ({
    dia: day,
    nombre: DAY_NAMES[day],
    clases: slots
      .filter((slot) => slot.dayOfWeek === day)
      .map((slot) => classInfo(slot, subjectsById, professorsById))
      .filter((item): item is McpClassInfo => item !== null)
      .sort((a, b) => a.inicio.localeCompare(b.inicio)),
  }));
  return { dias: days.filter((day) => day.clases.length > 0), totalClases: days.reduce((sum, day) => sum + day.clases.length, 0) };
}

async function clasesDelDia(args: ToolArgs): Promise<McpDayClasses> {
  rejectUnknownKeys(args, ['fecha']);
  const todayKey = toDateKey(new Date());
  const day = resolveDay(optionalString(args, 'fecha'), todayKey);
  const [slots, subjects, professors, events] = await Promise.all([
    // scheduleWeekday devuelve 1 (lunes) … 7 (domingo), el mismo rango que DayOfWeek
    scheduleRepository.getByDay(scheduleWeekday(day) as DayOfWeek),
    subjectRepository.getAll(),
    professorRepository.getAll(),
    agendaRepository.getAll(),
  ]);
  const result: McpDayClasses = { fecha: day, dia: longDayLabel(day), clases: [] };
  const holiday = holidayOn(events, day);
  if (holiday) return { ...result, diaLibre: holiday.title };
  const subjectsById = byId(subjects);
  const professorsById = byId(professors);
  result.clases = slots
    .map((slot) => classInfo(slot, subjectsById, professorsById))
    .filter((item): item is McpClassInfo => item !== null)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  return result;
}

/* ─────────────────────────────── Agenda ─────────────────────────────── */

function agendaItem(event: AgendaEvent, todayKey: string, subjectsById: Map<string, Subject>): McpAgendaItem & { hecha?: boolean } {
  const checklist = event.checklist ?? [];
  return {
    id: event.id,
    tipo: AGENDA_TYPE_LABEL[event.type],
    titulo: event.title,
    fecha: event.date,
    hasta: event.endDate && event.endDate > event.date ? event.endDate : undefined,
    cuando: relativeDayLabel(event.date, todayKey),
    hora: event.time,
    materia: event.subjectId ? subjectsById.get(event.subjectId)?.name : undefined,
    lugar: event.place || undefined,
    notas: event.notes || undefined,
    subtareas: checklist.length ? `${checklist.filter((item) => item.done).length}/${checklist.length}` : undefined,
    hecha: isCompletable(event.type) ? Boolean(event.done) : undefined,
  };
}

const sortEvents = (events: AgendaEvent[]) => [...events].sort((a, b) => `${a.date} ${a.time ?? '99:99'}`.localeCompare(`${b.date} ${b.time ?? '99:99'}`));

/** Rango from–to (por defecto `defaultFrom` y `defaultDays` días después), validado. */
function dateRange(args: ToolArgs, defaultFrom: string, defaultDays: number): { from: string; to: string } {
  const todayKey = toDateKey(new Date());
  const fromInput = optionalString(args, 'from');
  const toInput = optionalString(args, 'to');
  const from = fromInput ? resolveDay(fromInput, todayKey) : defaultFrom;
  const to = toInput ? resolveDay(toInput, todayKey) : addDaysToKey(from, defaultDays);
  if (to < from) throw new Error('«to» debe ser igual o posterior a «from».');
  if (fromDateKey(to).getTime() - fromDateKey(from).getTime() > MAX_RANGE_DAYS * 86_400_000) throw new Error(`El rango puede ser de hasta ${MAX_RANGE_DAYS} días.`);
  return { from, to };
}

async function listarEventos(args: ToolArgs) {
  rejectUnknownKeys(args, ['from', 'to']);
  const todayKey = toDateKey(new Date());
  const { from, to } = dateRange(args, todayKey, 30);
  const [events, subjects] = await Promise.all([agendaRepository.getAll(), subjectRepository.getAll()]);
  const subjectsById = byId(subjects);
  const inRange = sortEvents(events).filter((event) => (event.endDate ?? event.date) >= from && event.date <= to);
  return { desde: from, hasta: to, total: inRange.length, eventos: inRange.map((event) => agendaItem(event, todayKey, subjectsById)) };
}

async function agendaPendiente(args: ToolArgs): Promise<McpPendingAgenda> {
  rejectUnknownKeys(args, ['dias']);
  const days = optionalInteger(args, 'dias', 1, 60) ?? 7;
  const todayKey = toDateKey(new Date());
  const untilKey = addDaysToKey(todayKey, days);
  const [events, subjects] = await Promise.all([agendaRepository.getAll(), subjectRepository.getAll()]);
  const subjectsById = byId(subjects);
  const sorted = sortEvents(events);
  const toItem = (event: AgendaEvent) => agendaItem(event, todayKey, subjectsById);
  return {
    hoy: todayKey,
    hasta: untilKey,
    vencidas: sorted.filter((event) => event.type === 'task' && !event.done && event.date < todayKey).map(toItem),
    proximas: sorted.filter((event) => event.type !== 'holiday' && !event.done && event.date >= todayKey && event.date <= untilKey).map(toItem),
    diasLibres: sorted.filter((event) => event.type === 'holiday' && (event.endDate ?? event.date) >= todayKey && event.date <= untilKey).map(toItem),
  };
}

/* ─────────────────────────────── Biblioteca ─────────────────────────────── */

/** HTML del apunte → texto plano legible (párrafos en líneas, listas con guiones, fórmulas en $…$). */
function documentText(doc: Document): string {
  doc.querySelectorAll('[data-latex]').forEach((element) => {
    const latex = element.getAttribute('data-latex') ?? '';
    const block = element.getAttribute('data-type') === 'block-math' || element.tagName === 'DIV';
    element.replaceWith(block ? `\n$$${latex}$$\n` : `$${latex}$`);
  });
  doc.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  doc.querySelectorAll('li').forEach((li) => li.prepend('- '));
  doc.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, tr, [data-media-marker]').forEach((element) => element.append('\n'));
  doc.querySelectorAll('td, th').forEach((cell) => cell.append(' | '));
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

const parseHtml = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const dataUrlMime = (src: string) => /^data:([\w.+-]+\/[\w.+-]+)[;,]/.exec(src)?.[1] ?? 'desconocido';

interface NoteMediaEntry {
  media: McpNoteMedia;
  /** Elemento en el HTML del apunte (las de «texto»). */
  element?: Element;
  image?: { src: string };
  audio?: NoteAudio;
  attached?: NoteImage;
}

/**
 * Imágenes y notas de voz del apunte, en el orden en que aparecen: primero las del texto (fotos y
 * audios incrustados), después las notas de voz sueltas y las fotos adjuntas. El índice es el mismo
 * en leer_apunte (marcadores [imagen N] / [audio N]), exportar_media_apunte y actualizar_apunte.
 */
export async function noteMediaEntries(note: Note, doc: Document): Promise<NoteMediaEntry[]> {
  const [audios, attached] = await Promise.all([noteAudioRepository.getByNoteId(note.id), noteImageRepository.getByNoteId(note.id)]);
  const audiosById = byId(audios);
  const entries: NoteMediaEntry[] = [];
  const embeddedAudioIds = new Set<string>();
  for (const element of Array.from(doc.body.querySelectorAll(`img, [${VOICE_NOTE_ATTR}]`))) {
    const index = entries.length + 1;
    if (element.tagName === 'IMG') {
      const src = element.getAttribute('src') ?? '';
      entries.push({ media: { index, tipo: 'imagen', alt: element.getAttribute('alt') ?? '', mimeType: dataUrlMime(src), ubicacion: 'texto' }, element, image: { src } });
    } else {
      const audioId = element.getAttribute(VOICE_NOTE_ATTR) ?? '';
      embeddedAudioIds.add(audioId);
      const audio = audiosById.get(audioId) ?? (await noteAudioRepository.getById(audioId));
      entries.push({
        media: {
          index,
          tipo: 'audio',
          id: audioId,
          nombre: audio?.name ?? element.getAttribute('data-name') ?? 'Nota de voz',
          durationMs: audio?.durationMs ?? 0,
          createdAt: audio?.createdAt ?? '',
          mimeType: audio?.mimeType ?? 'desconocido',
          ubicacion: audio ? 'texto' : 'no encontrada',
        },
        element,
        audio,
      });
    }
  }
  for (const audio of audios.filter((item) => !embeddedAudioIds.has(item.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    entries.push({
      media: { index: entries.length + 1, tipo: 'audio', id: audio.id, nombre: audio.name, durationMs: audio.durationMs, createdAt: audio.createdAt, mimeType: audio.mimeType, ubicacion: 'suelta' },
      audio,
    });
  }
  for (const image of [...attached].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    entries.push({ media: { index: entries.length + 1, tipo: 'imagen', alt: image.name, nombre: image.name, mimeType: image.mimeType, ubicacion: 'adjunta' }, attached: image });
  }
  return entries;
}

/** Marcador que reemplaza a una imagen o nota de voz en el texto. */
export const mediaMarker = (media: McpNoteMedia) => (media.tipo === 'imagen' ? `[imagen ${media.index}]` : `[audio ${media.index}: ${media.nombre}]`);

async function noteWithMedia(note: Note) {
  const doc = parseHtml(note.content);
  const entries = await noteMediaEntries(note, doc);
  for (const entry of entries) {
    if (!entry.element) continue;
    const marker = doc.createElement('p');
    marker.setAttribute('data-media-marker', '');
    marker.textContent = mediaMarker(entry.media);
    entry.element.replaceWith(marker);
  }
  return { text: documentText(doc), entries };
}

function subjectName(note: Note, subjectsById: Map<string, Subject>): string {
  return note.subjectId ? (subjectsById.get(note.subjectId)?.name ?? 'Materia eliminada') : 'Personal';
}

export async function findNote(noteId: string): Promise<Note> {
  const note = await noteRepository.getById(noteId);
  if (!note) throw new Error('No existe un apunte con ese id. Búscalo primero con listar_apuntes.');
  return note;
}

async function listarApuntes(args: ToolArgs): Promise<{ total: number; mostrados: number; apuntes: McpNoteSummary[] }> {
  rejectUnknownKeys(args, ['subjectId', 'query']);
  const subjectId = optionalString(args, 'subjectId', 100);
  const query = optionalString(args, 'query', 200);
  const subjects = await subjectRepository.getAll();
  const subjectsById = byId(subjects);
  if (subjectId && !subjectsById.has(subjectId)) throw new Error('No existe una materia con ese subjectId. Consulta los id con listar_materias.');
  const foldedQuery = query ? fold(query) : '';
  const notes = (await noteRepository.getAll()).filter((note) => subjectId === undefined || note.subjectId === subjectId);
  const matches = notes
    .map((note) => {
      const doc = parseHtml(note.content);
      const images = doc.body.querySelectorAll('img').length;
      const audios = doc.body.querySelectorAll(`[${VOICE_NOTE_ATTR}]`).length;
      doc.querySelectorAll('img').forEach((img) => img.remove());
      return { note, text: documentText(doc), images, audios };
    })
    .filter(({ note, text }) => !foldedQuery || fold(note.title).includes(foldedQuery) || fold(text).includes(foldedQuery) || note.tags.some((tag) => fold(tag).includes(foldedQuery)))
    .sort((a, b) => b.note.updatedAt.localeCompare(a.note.updatedAt));
  const shown = matches.slice(0, MAX_NOTE_RESULTS);
  const apuntes = await Promise.all(
    shown.map(async ({ note, text, images, audios }) => {
      const [looseAudios, attached] = await Promise.all([noteAudioRepository.getByNoteId(note.id), noteImageRepository.getByNoteId(note.id)]);
      const at = foldedQuery ? fold(text).indexOf(foldedQuery) : -1;
      const start = Math.max(0, at - SNIPPET_RADIUS);
      const snippet = at < 0 ? text.slice(0, SNIPPET_RADIUS * 2) : text.slice(start, at + foldedQuery.length + SNIPPET_RADIUS);
      return {
        id: note.id,
        titulo: note.title || 'Sin título',
        materia: subjectName(note, subjectsById),
        subjectId: note.subjectId,
        etiquetas: note.tags,
        creado: localDay(note.createdAt),
        actualizado: localDay(note.updatedAt),
        extracto: `${start > 0 ? '…' : ''}${snippet.replace(/\s+/g, ' ').trim()}${snippet.length < text.length ? '…' : ''}`,
        imagenes: images + attached.length,
        audios: Math.max(audios, looseAudios.length),
      };
    })
  );
  return { total: matches.length, mostrados: apuntes.length, apuntes };
}

async function leerApunte(args: ToolArgs): Promise<McpNoteContent> {
  rejectUnknownKeys(args, ['noteId']);
  const note = await findNote(requiredString(args, 'noteId', 100));
  const [{ text, entries }, subjects] = await Promise.all([noteWithMedia(note), subjectRepository.getAll()]);
  const loose = entries.filter((entry) => !entry.element).map((entry) => mediaMarker(entry.media));
  const fullText = loose.length ? `${text}\n\n(Fuera del texto: ${loose.join(', ')})` : text;
  return {
    id: note.id,
    titulo: note.title || 'Sin título',
    materia: subjectName(note, byId(subjects)),
    subjectId: note.subjectId,
    etiquetas: note.tags,
    creado: localDay(note.createdAt),
    actualizado: localDay(note.updatedAt),
    contenido: fullText.slice(0, MAX_NOTE_CHARS),
    recortado: fullText.length > MAX_NOTE_CHARS,
    media: entries.map((entry) => entry.media),
  };
}

/** Contenido de cada imagen y audio (DataURL) para que el proceso principal los guarde en archivos. */
async function exportarMediaApunte(args: ToolArgs): Promise<McpMediaExport> {
  rejectUnknownKeys(args, ['noteId']);
  const note = await findNote(requiredString(args, 'noteId', 100));
  const entries = await noteMediaEntries(note, parseHtml(note.content));
  const items = await Promise.all(
    entries.map(async (entry) => {
      const dataUrl = entry.image?.src.startsWith('data:')
        ? entry.image.src
        : entry.audio
          ? await blobToDataUrl(entry.audio.blob)
          : entry.attached
            ? await blobToDataUrl(entry.attached.blob)
            : undefined;
      return { ...entry.media, dataUrl };
    })
  );
  return { noteId: note.id, titulo: note.title || 'Sin título', items };
}

/* ─────────────────────────────── Estudio ─────────────────────────────── */

async function listarSesionesEstudio(args: ToolArgs) {
  rejectUnknownKeys(args, ['from', 'to']);
  const todayKey = toDateKey(new Date());
  const { from, to } = dateRange(args, addDaysToKey(todayKey, -30), 30);
  const [sessions, subjects] = await Promise.all([studyRepository.since(fromDateKey(from).toISOString()), subjectRepository.getAll()]);
  const subjectsById = byId(subjects);
  const inRange = sessions
    .map((session) => ({ session, day: toDateKey(new Date(session.startedAt)) }))
    .filter(({ day }) => day >= from && day <= to)
    .sort((a, b) => a.session.startedAt.localeCompare(b.session.startedAt));
  const perDay = new Map<string, number>();
  const perSubject = new Map<string, number>();
  for (const { session, day } of inRange) {
    perDay.set(day, (perDay.get(day) ?? 0) + session.minutes);
    const subject = session.subjectId ? (subjectsById.get(session.subjectId)?.name ?? 'Materia eliminada') : 'Sin materia';
    perSubject.set(subject, (perSubject.get(subject) ?? 0) + session.minutes);
  }
  return {
    desde: from,
    hasta: to,
    totalMinutos: inRange.reduce((sum, { session }) => sum + session.minutes, 0),
    porDia: Object.fromEntries(perDay),
    porMateria: Object.fromEntries(perSubject),
    sesiones: inRange.map(({ session, day }) => ({
      id: session.id,
      fecha: day,
      hora: new Date(session.startedAt).toTimeString().slice(0, 5),
      minutos: session.minutes,
      materia: session.subjectId ? subjectsById.get(session.subjectId)?.name : undefined,
    })),
  };
}

/* ─────────────────────────────── Comunes ─────────────────────────────── */

const isToolName = (tool: string): tool is McpToolName => (MCP_TOOL_NAMES as readonly string[]).includes(tool);
export const isReadTool = isToolName;

/** Ejecuta una herramienta de lectura conocida (lista cerrada: cualquier otro nombre se rechaza). */
export async function runMcpTool(tool: string, args: ToolArgs, ctx: McpToolContext = {}): Promise<unknown> {
  if (!isToolName(tool)) throw new Error(`Herramienta desconocida: ${tool}`);
  switch (tool) {
    case 'estado_app':
      rejectUnknownKeys(args, []);
      return estadoApp(ctx);
    case 'listar_materias':
      return listarMaterias(args);
    case 'listar_profesores':
      rejectUnknownKeys(args, []);
      return listarProfesores();
    case 'obtener_horario':
      rejectUnknownKeys(args, []);
      return obtenerHorario();
    case 'clases_del_dia':
      return clasesDelDia(args);
    case 'listar_eventos':
      return listarEventos(args);
    case 'agenda_pendiente':
      return agendaPendiente(args);
    case 'listar_apuntes':
      return listarApuntes(args);
    case 'leer_apunte':
      return leerApunte(args);
    case 'exportar_media_apunte':
      return exportarMediaApunte(args);
    case 'listar_sesiones_estudio':
      return listarSesionesEstudio(args);
    case 'leer_ajustes':
      rejectUnknownKeys(args, []);
      return readableSettings();
  }
}
