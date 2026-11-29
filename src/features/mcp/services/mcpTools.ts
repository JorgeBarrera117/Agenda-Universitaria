import { agendaRepository } from '../../agenda/repositories/agendaRepository';
import { AGENDA_TYPE_LABEL, type AgendaEvent } from '../../agenda/types';
import { addDaysToKey, holidayOn, isDateKey, longDayLabel, relativeDayLabel, scheduleWeekday, toDateKey } from '../../agenda/utils/agendaDates';
import { noteRepository } from '../../notes/repositories/noteRepository';
import type { Note } from '../../notes/types';
import { professorRepository } from '../../professors/repositories/professorRepository';
import type { Professor } from '../../professors/types';
import { scheduleRepository } from '../../schedule/repositories/scheduleRepository';
import type { DayOfWeek } from '../../schedule/types';
import { subjectRepository } from '../../subjects/repositories/subjectRepository';
import type { Subject } from '../../subjects/types';
import {
  MCP_TOOL_NAMES,
  type McpAgendaItem,
  type McpClassInfo,
  type McpDayClasses,
  type McpNoteContent,
  type McpNoteSummary,
  type McpPendingAgenda,
  type McpSubjectInfo,
  type McpToolName,
} from '../types';

/**
 * Herramientas de solo lectura para asistentes de IA (MCP, ADR 015). Leen con los repositorios de
 * siempre (nunca Dexie directamente) y devuelven datos simples en español, listos para que el
 * modelo los entienda. Los errores se lanzan con un mensaje para el asistente.
 */

type ToolArgs = Record<string, unknown>;

const MAX_NOTE_CHARS = 20_000;
const MAX_SEARCH_RESULTS = 20;
const SNIPPET_RADIUS = 140;

/** Minúsculas y sin tildes, para comparar «Cálculo» con «calculo». */
const fold = (text: string): string => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function optionalString(args: ToolArgs, key: string): string | undefined {
  const value = args[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw new Error(`«${key}» debe ser un texto.`);
  return value.trim();
}

function requiredString(args: ToolArgs, key: string): string {
  const value = optionalString(args, key);
  if (!value) throw new Error(`Falta «${key}».`);
  return value;
}

function optionalInteger(args: ToolArgs, key: string, min: number, max: number): number | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`«${key}» debe ser un número entero entre ${min} y ${max}.`);
  }
  return value;
}

/** «hoy», «mañana», «pasado mañana» o AAAA-MM-DD → clave de día. */
function resolveDay(input: string | undefined, todayKey: string): string {
  if (!input) return todayKey;
  const word = fold(input);
  if (word === 'hoy') return todayKey;
  if (word === 'manana') return addDaysToKey(todayKey, 1);
  if (word === 'pasado manana') return addDaysToKey(todayKey, 2);
  if (word === 'ayer') return addDaysToKey(todayKey, -1);
  if (isDateKey(input)) return input;
  throw new Error('La fecha debe ser «hoy», «mañana», «pasado mañana» o AAAA-MM-DD.');
}

function byId<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}

async function listarMaterias(): Promise<McpSubjectInfo[]> {
  const [subjects, professors, slots] = await Promise.all([subjectRepository.getAll(), professorRepository.getAll(), scheduleRepository.getAll()]);
  const professorsById = byId(professors);
  return subjects
    .filter((subject) => !subject.isArchived)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map((subject) => ({
      nombre: subject.name,
      codigo: subject.code || undefined,
      creditos: subject.credits,
      aula: subject.classroomDefault || undefined,
      docente: subject.professorId ? professorsById.get(subject.professorId)?.name : undefined,
      clasesPorSemana: slots.filter((slot) => slot.subjectId === subject.id).length,
    }));
}

async function clasesDelDia(args: ToolArgs): Promise<McpDayClasses> {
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

  const subjectsById = byId<Subject>(subjects);
  const professorsById = byId<Professor>(professors);
  result.clases = slots
    .map((slot): McpClassInfo | null => {
      const subject = subjectsById.get(slot.subjectId);
      if (!subject || subject.isArchived) return null;
      const professorId = slot.professorId ?? subject.professorId;
      return {
        materia: subject.name,
        codigo: subject.code || undefined,
        inicio: slot.startTime,
        fin: slot.endTime,
        modalidad: slot.modality,
        aula: slot.classroom || undefined,
        edificio: slot.building || undefined,
        enlace: slot.virtualLink || undefined,
        docente: professorId ? professorsById.get(professorId)?.name : undefined,
      };
    })
    .filter((item): item is McpClassInfo => item !== null)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
  return result;
}

function agendaItem(event: AgendaEvent, todayKey: string, subjectsById: Map<string, Subject>): McpAgendaItem {
  const checklist = event.checklist ?? [];
  return {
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
  };
}

async function agendaPendiente(args: ToolArgs): Promise<McpPendingAgenda> {
  const days = optionalInteger(args, 'dias', 1, 60) ?? 7;
  const todayKey = toDateKey(new Date());
  const untilKey = addDaysToKey(todayKey, days);
  const [events, subjects] = await Promise.all([agendaRepository.getAll(), subjectRepository.getAll()]);
  const subjectsById = byId(subjects);
  const sorted = [...events].sort((a, b) => `${a.date} ${a.time ?? '99:99'}`.localeCompare(`${b.date} ${b.time ?? '99:99'}`));
  const toItem = (event: AgendaEvent) => agendaItem(event, todayKey, subjectsById);
  return {
    hoy: todayKey,
    hasta: untilKey,
    vencidas: sorted.filter((event) => event.type === 'task' && !event.done && event.date < todayKey).map(toItem),
    proximas: sorted
      .filter((event) => event.type !== 'holiday' && !event.done && event.date >= todayKey && event.date <= untilKey)
      .map(toItem),
    diasLibres: sorted
      .filter((event) => event.type === 'holiday' && (event.endDate ?? event.date) >= todayKey && event.date <= untilKey)
      .map(toItem),
  };
}

/** HTML del apunte → texto plano legible (párrafos en líneas, listas con guiones, fórmulas en $…$). */
function noteText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('[data-latex]').forEach((element) => {
    const latex = element.getAttribute('data-latex') ?? '';
    const block = element.getAttribute('data-type') === 'block-math' || element.tagName === 'DIV';
    element.replaceWith(block ? `\n$$${latex}$$\n` : `$${latex}$`);
  });
  doc.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  doc.querySelectorAll('li').forEach((li) => li.prepend('- '));
  doc.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, tr').forEach((element) => element.append('\n'));
  doc.querySelectorAll('td, th').forEach((cell) => cell.append(' | '));
  return (doc.body.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
}

function subjectName(note: Note, subjectsById: Map<string, Subject>): string {
  return note.subjectId ? (subjectsById.get(note.subjectId)?.name ?? 'Materia eliminada') : 'Personal';
}

async function buscarApuntes(args: ToolArgs): Promise<McpNoteSummary[]> {
  const query = requiredString(args, 'texto');
  const subjectFilter = optionalString(args, 'materia');
  const subjects = await subjectRepository.getAll();
  const subjectsById = byId(subjects);
  const subjectIds = subjectFilter
    ? subjects.filter((subject) => fold(subject.name).includes(fold(subjectFilter)) || (subject.code && fold(subject.code) === fold(subjectFilter))).map((subject) => subject.id)
    : null;
  if (subjectIds && subjectIds.length === 0) throw new Error(`No hay ninguna materia que coincida con «${subjectFilter}».`);

  const foldedQuery = fold(query);
  const notes = (await noteRepository.getAll()).filter((note) => !subjectIds || subjectIds.includes(note.subjectId));
  return notes
    .map((note) => ({ note, text: noteText(note.content) }))
    .filter(({ note, text }) => fold(note.title).includes(foldedQuery) || fold(text).includes(foldedQuery) || note.tags.some((tag) => fold(tag).includes(foldedQuery)))
    .sort((a, b) => b.note.updatedAt.localeCompare(a.note.updatedAt))
    .slice(0, MAX_SEARCH_RESULTS)
    .map(({ note, text }) => {
      const at = fold(text).indexOf(foldedQuery);
      const start = Math.max(0, at - SNIPPET_RADIUS);
      const snippet = at < 0 ? text.slice(0, SNIPPET_RADIUS * 2) : text.slice(start, at + foldedQuery.length + SNIPPET_RADIUS);
      return {
        id: note.id,
        titulo: note.title || 'Sin título',
        materia: subjectName(note, subjectsById),
        etiquetas: note.tags,
        actualizado: note.updatedAt.slice(0, 10),
        extracto: `${start > 0 ? '…' : ''}${snippet.replace(/\s+/g, ' ').trim()}…`,
      };
    });
}

async function leerApunte(args: ToolArgs): Promise<McpNoteContent> {
  const id = requiredString(args, 'id');
  const [note, subjects] = await Promise.all([noteRepository.getById(id), subjectRepository.getAll()]);
  if (!note) throw new Error('No existe un apunte con ese id. Búscalo primero con buscar_apuntes.');
  const text = noteText(note.content);
  return {
    id: note.id,
    titulo: note.title || 'Sin título',
    materia: subjectName(note, byId(subjects)),
    etiquetas: note.tags,
    actualizado: note.updatedAt.slice(0, 10),
    contenido: text.slice(0, MAX_NOTE_CHARS),
    recortado: text.length > MAX_NOTE_CHARS,
  };
}

const isToolName = (tool: string): tool is McpToolName => (MCP_TOOL_NAMES as readonly string[]).includes(tool);

/** Ejecuta una herramienta conocida (lista cerrada: cualquier otro nombre se rechaza). */
export async function runMcpTool(tool: string, args: ToolArgs): Promise<unknown> {
  if (!isToolName(tool)) throw new Error(`Herramienta desconocida: ${tool}`);
  switch (tool) {
    case 'listar_materias':
      return listarMaterias();
    case 'clases_del_dia':
      return clasesDelDia(args);
    case 'agenda_pendiente':
      return agendaPendiente(args);
    case 'buscar_apuntes':
      return buscarApuntes(args);
    case 'leer_apunte':
      return leerApunte(args);
  }
}

