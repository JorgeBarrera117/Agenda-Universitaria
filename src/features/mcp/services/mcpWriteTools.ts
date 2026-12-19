import { agendaRepository } from '../../agenda/repositories/agendaRepository';
import {
  AGENDA_DEFAULT_LEAD,
  AGENDA_TYPE_LABEL,
  type AgendaEvent,
  type AgendaEventType,
  type AgendaReminderLead,
  type CreateAgendaEventDTO,
  type UpdateAgendaEventDTO,
  AGENDA_LIMITS,
} from '../../agenda/types';
import { completionWords } from '../../agenda/utils/agendaCompletion';
import { addDaysToKey, longDayLabel, toDateKey } from '../../agenda/utils/agendaDates';
import { noteRepository } from '../../notes/repositories/noteRepository';
import { noteAudioRepository } from '../../notes/repositories/noteAudioRepository';
import { noteImageRepository } from '../../notes/repositories/noteImageRepository';
import type { Note, UpdateNoteDTO } from '../../notes/types';
import { professorRepository } from '../../professors/repositories/professorRepository';
import { scheduleRepository } from '../../schedule/repositories/scheduleRepository';
import { DAY_NAMES, type ClassModality, type CreateScheduleSlotDTO, type DayOfWeek } from '../../schedule/types';
import { subjectRepository } from '../../subjects/repositories/subjectRepository';
import type { Subject, UpdateSubjectDTO } from '../../subjects/types';
import { studyRepository } from '../../study/repositories/studyRepository';
import { applySettingsPatch, validateSettingsPatch } from '../../settings/services/settingsBackup';
import { readStoredSettings } from '../../settings/hooks/useAppSettings';
import { sanitizeNoteHtml } from '../../../shared/utils/sanitizeHtml';
import { fromDateKey } from '../../../shared/utils/calendarDates';
import {
  optionalBoolean,
  optionalInteger,
  optionalString,
  optionalStringList,
  parseTime,
  rejectUnknownKeys,
  requiredString,
  resolveDay,
  resolveSubject,
  type ToolArgs,
} from './mcpArgs';
import { findNote, mediaMarker, noteMediaEntries } from './mcpTools';
import { requireNoOpenEditor } from '../state/mcpUiBridge';
import { prepareExtraChange } from './mcpExtraTools';
import { MCP_WRITE_TOOL_NAMES, type McpChangeDetail, type McpChangeProposal, type McpWriteToolName } from '../types';

/**
 * Herramientas que cambian datos, para asistentes de IA (MCP, ADR 015 y ADR 018). Ninguna guarda nada
 * por sí sola: validan los argumentos y devuelven una PROPUESTA (qué se va a hacer, en palabras del
 * estudiante, más `apply`). El servicio del puente decide si se pregunta al estudiante (siempre al
 * borrar) o se aplica directo; `apply` guarda con los repositorios (la interfaz se actualiza sola) y
 * devuelve cómo deshacerlo. Lo borrado se restaura con su mismo id.
 */

const NOTE_TITLE_MAX = 200;
const NOTE_CONTENT_MAX = 200_000;
const SUBJECT_NAME_MAX = 80;
/** Azul de la app (el primero de los colores de materia). */
const DEFAULT_SUBJECT_COLOR = '#006BBB';
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const TYPE_BY_WORD: Record<string, Exclude<AgendaEventType, 'holiday'>> = {
  tarea: 'task',
  examen: 'exam',
  lección: 'lesson',
  leccion: 'lesson',
  foro: 'forum',
  cumpleaños: 'birthday',
  cumpleanos: 'birthday',
  recordatorio: 'reminder',
};
const LEAD_BY_WORD: Record<string, AgendaReminderLead> = {
  ninguno: 'none',
  'a la hora': 'at',
  '1 hora antes': '1h',
  '1 día antes': '1d',
  '2 días antes': '2d',
};
const LEAD_LABEL: Record<AgendaReminderLead, string> = { none: 'Sin aviso', at: 'A la hora', '1h': '1 hora antes', '1d': '1 día antes', '2d': '2 días antes' };

const dayLabel = (key: string) => `${longDayLabel(key)} (${key})`;
const typeLabel = (type: AgendaEventType) => AGENDA_TYPE_LABEL[type].toLowerCase();
const quote = (text: string) => `«${text}»`;

async function findEvent(id: string): Promise<AgendaEvent> {
  const event = (await agendaRepository.getAll()).find((item) => item.id === id);
  if (!event) throw new Error('No existe un evento con ese id. Consulta los id con listar_eventos o agenda_pendiente.');
  return event;
}

function subjectFor(input: string | undefined, subjects: readonly Subject[]): Subject | undefined {
  return input ? resolveSubject(input, subjects) : undefined;
}

/** Materia por id ('' = personal). */
async function subjectById(id: string | undefined): Promise<Subject | undefined> {
  if (!id) return undefined;
  const subject = await subjectRepository.getById(id);
  if (!subject) throw new Error('No existe una materia con ese subjectId. Consulta los id con listar_materias.');
  return subject;
}


/* ─────────────────────────────── Materias ─────────────────────────────── */

function optionalColor(args: ToolArgs): string | undefined {
  const color = optionalString(args, 'color', 7);
  if (color && !HEX_COLOR.test(color)) throw new Error('«color» debe ser #RRGGBB, por ejemplo #1E88E5.');
  return color || undefined;
}

async function crearMateria(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['nombre', 'codigo', 'creditos', 'aula', 'color', 'docenteId']);
  const name = requiredString(args, 'nombre', SUBJECT_NAME_MAX);
  const code = optionalString(args, 'codigo', 20) || undefined;
  const credits = optionalInteger(args, 'creditos', 0, 60);
  const classroom = optionalString(args, 'aula', 80) || undefined;
  const color = optionalColor(args) ?? DEFAULT_SUBJECT_COLOR;
  const professorId = optionalString(args, 'docenteId', 100) || undefined;
  const [subjects, professor] = await Promise.all([subjectRepository.getAll(), professorId ? professorRepository.getById(professorId) : Promise.resolve(undefined)]);
  if (professorId && !professor) throw new Error('No existe un docente con ese docenteId. Consulta los id con listar_profesores.');
  if (subjects.some((subject) => !subject.isArchived && subject.name.trim().toLowerCase() === name.toLowerCase())) throw new Error(`Ya hay una materia en curso llamada ${quote(name)}.`);
  return {
    tool: 'crear_materia',
    titulo: 'Crear materia',
    detalles: [
      { etiqueta: 'Nombre', valor: name },
      ...(code ? [{ etiqueta: 'Código', valor: code }] : []),
      ...(credits !== undefined ? [{ etiqueta: 'Créditos', valor: String(credits) }] : []),
      ...(classroom ? [{ etiqueta: 'Aula', valor: classroom }] : []),
      ...(professor ? [{ etiqueta: 'Docente', valor: professor.name }] : []),
      { etiqueta: 'Color', valor: color },
    ],
    apply: async () => {
      const created = await subjectRepository.create({ name, code, credits, classroomDefault: classroom, color, professorId });
      return {
        result: { hecho: true, accion: 'creada', id: created.id, resumen: `Se creó la materia ${quote(name)}.` },
        aviso: `Se creó la materia ${quote(name)}.`,
        undo: () => subjectRepository.delete(created.id),
      };
    },
  };
}

async function actualizarMateria(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id', 'nombre', 'codigo', 'creditos', 'aula', 'color', 'docenteId']);
  const subject = await subjectRepository.getById(requiredString(args, 'id', 100));
  if (!subject) throw new Error('No existe una materia con ese id. Consulta los id con listar_materias.');
  const professors = await professorRepository.getAll();
  const professorName = (id: string | undefined) => (id ? (professors.find((p) => p.id === id)?.name ?? 'Docente eliminado') : 'Sin docente');
  const changes: UpdateSubjectDTO = {};
  const previous: UpdateSubjectDTO = {};
  const detalles: McpChangeDetail[] = [];
  const track = <K extends keyof UpdateSubjectDTO>(key: K, value: UpdateSubjectDTO[K], etiqueta: string, show: (v: UpdateSubjectDTO[K]) => string) => {
    if (value === subject[key]) return;
    changes[key] = value;
    previous[key] = subject[key];
    detalles.push({ etiqueta, antes: show(subject[key]), valor: show(value) });
  };
  const name = optionalString(args, 'nombre', SUBJECT_NAME_MAX);
  if (name !== undefined) {
    if (!name) throw new Error('El nombre no puede quedar vacío.');
    track('name', name, 'Nombre', (v) => String(v));
  }
  const code = optionalString(args, 'codigo', 20);
  if (code !== undefined) track('code', code || undefined, 'Código', (v) => v || '—');
  if (args.creditos !== undefined) track('credits', optionalInteger(args, 'creditos', 0, 60), 'Créditos', (v) => (v === undefined ? '—' : String(v)));
  const classroom = optionalString(args, 'aula', 80);
  if (classroom !== undefined) track('classroomDefault', classroom || undefined, 'Aula', (v) => v || '—');
  const color = optionalColor(args);
  if (color) track('color', color, 'Color', (v) => String(v));
  const professorId = optionalString(args, 'docenteId', 100);
  if (professorId !== undefined) {
    if (professorId && !professors.some((p) => p.id === professorId)) throw new Error('No existe un docente con ese docenteId. Consulta los id con listar_profesores.');
    track('professorId', professorId || undefined, 'Docente', professorName);
  }
  if (detalles.length === 0) throw new Error('No hay nada que cambiar: los valores enviados son iguales a los actuales.');
  return {
    tool: 'actualizar_materia',
    titulo: `Editar la materia ${quote(subject.name)}`,
    detalles,
    apply: async () => {
      await subjectRepository.update(subject.id, changes);
      return {
        result: { hecho: true, accion: 'editada', id: subject.id, resumen: `Se editó la materia ${quote(changes.name ?? subject.name)}.` },
        aviso: `Se editó la materia ${quote(changes.name ?? subject.name)}.`,
        undo: () => subjectRepository.update(subject.id, previous),
      };
    },
  };
}

/* ─────────────────────────────── Horario ─────────────────────────────── */

async function crearBloqueHorario(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['materia', 'dia', 'inicio', 'fin', 'modalidad', 'aula', 'edificio', 'enlace']);
  const subject = resolveSubject(requiredString(args, 'materia'), await subjectRepository.getAll());
  const day = optionalInteger(args, 'dia', 1, 7);
  if (day === undefined) throw new Error('Falta «dia» (1 = lunes … 7 = domingo).');
  const start = parseTime(requiredString(args, 'inicio'));
  const end = parseTime(requiredString(args, 'fin'));
  if (start >= end) throw new Error('La hora de inicio debe ser anterior a la de fin.');
  const modalityInput = optionalString(args, 'modalidad');
  if (modalityInput && modalityInput !== 'presencial' && modalityInput !== 'virtual') throw new Error('«modalidad» debe ser presencial o virtual.');
  const link = optionalString(args, 'enlace', 500) || undefined;
  if (link && !/^https:\/\//i.test(link)) throw new Error('«enlace» debe empezar por https://');
  const classroom = optionalString(args, 'aula', 80) || undefined;
  const building = optionalString(args, 'edificio', 80) || undefined;
  const dayOfWeek = day as DayOfWeek;
  const overlap = await scheduleRepository.checkOverlap({ dayOfWeek, startTime: start, endTime: end });
  if (overlap) throw new Error(`Se cruza con otra clase del ${DAY_NAMES[dayOfWeek].toLowerCase()} (${overlap.startTime}–${overlap.endTime}).`);
  const data: CreateScheduleSlotDTO = {
    subjectId: subject.id,
    dayOfWeek,
    startTime: start,
    endTime: end,
    modality: (modalityInput as ClassModality | undefined) ?? (link ? 'virtual' : undefined),
    classroom,
    building,
    virtualLink: link,
  };
  return {
    tool: 'crear_bloque_horario',
    titulo: 'Agregar clase al horario',
    detalles: [
      { etiqueta: 'Materia', valor: subject.name },
      { etiqueta: 'Cuándo', valor: `${DAY_NAMES[dayOfWeek]} · ${start}–${end}` },
      ...(data.modality ? [{ etiqueta: 'Modalidad', valor: data.modality }] : []),
      ...(classroom || building ? [{ etiqueta: 'Lugar', valor: [classroom, building].filter(Boolean).join(' · ') }] : []),
      ...(link ? [{ etiqueta: 'Enlace', valor: link }] : []),
    ],
    apply: async () => {
      const created = await scheduleRepository.create(data);
      return {
        result: { hecho: true, accion: 'creada', id: created.id, resumen: `Se agregó ${subject.name} el ${DAY_NAMES[dayOfWeek].toLowerCase()} de ${start} a ${end}.` },
        aviso: `Se agregó ${subject.name} al horario.`,
        undo: () => scheduleRepository.delete(created.id),
      };
    },
  };
}

async function eliminarBloqueHorario(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id']);
  const slot = await scheduleRepository.getById(requiredString(args, 'id', 100));
  if (!slot) throw new Error('No existe una clase con ese id. Consulta los id con obtener_horario.');
  const subject = await subjectRepository.getById(slot.subjectId);
  const label = `${subject?.name ?? 'Clase'} · ${DAY_NAMES[slot.dayOfWeek]} ${slot.startTime}–${slot.endTime}`;
  return {
    tool: 'eliminar_bloque_horario',
    titulo: 'Quitar clase del horario',
    destructive: true,
    detalles: [{ etiqueta: 'Clase', valor: label }],
    apply: async () => {
      await scheduleRepository.delete(slot.id);
      return {
        result: { hecho: true, accion: 'eliminada', id: slot.id, resumen: `Se quitó del horario: ${label}.` },
        aviso: `Se quitó del horario: ${label}.`,
        undo: () => scheduleRepository.restore(slot),
      };
    },
  };
}

/* ─────────────────────────────── Agenda ─────────────────────────────── */

async function crearEvento(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['tipo', 'titulo', 'fecha', 'hora', 'materia', 'lugar', 'notas', 'aviso']);
  const typeWord = requiredString(args, 'tipo').toLowerCase();
  const type = TYPE_BY_WORD[typeWord];
  if (!type) throw new Error('«tipo» debe ser tarea, examen, lección, foro, cumpleaños o recordatorio.');
  const title = requiredString(args, 'titulo', AGENDA_LIMITS.title);
  const date = resolveDay(requiredString(args, 'fecha'), toDateKey(new Date()));
  const timeInput = optionalString(args, 'hora');
  const time = timeInput ? parseTime(timeInput) : undefined;
  const place = optionalString(args, 'lugar', AGENDA_LIMITS.place);
  if (place && type !== 'exam') throw new Error('«lugar» solo se usa en exámenes.');
  const notes = optionalString(args, 'notas', AGENDA_LIMITS.notes);
  const leadInput = optionalString(args, 'aviso');
  const remind = leadInput ? LEAD_BY_WORD[leadInput.toLowerCase()] : AGENDA_DEFAULT_LEAD[type];
  if (!remind) throw new Error('«aviso» debe ser: ninguno, a la hora, 1 hora antes, 1 día antes o 2 días antes.');
  const subject = subjectFor(optionalString(args, 'materia'), await subjectRepository.getAll());

  const data: CreateAgendaEventDTO = {
    type,
    title,
    date,
    time,
    subjectId: subject?.id,
    place: place || undefined,
    notes: notes || undefined,
    remind,
    done: type === 'task' ? false : undefined,
  };
  return {
    tool: 'crear_evento',
    titulo: `Crear ${typeLabel(type)}`,
    detalles: [
      { etiqueta: 'Título', valor: title },
      { etiqueta: 'Fecha', valor: `${dayLabel(date)}${time ? ` · ${time}` : ''}` },
      { etiqueta: 'Materia', valor: subject?.name ?? 'Personal' },
      ...(place ? [{ etiqueta: 'Lugar', valor: place }] : []),
      { etiqueta: 'Aviso', valor: LEAD_LABEL[remind] },
      ...(notes ? [{ etiqueta: 'Notas', valor: notes }] : []),
    ],
    apply: async () => {
      const created = await agendaRepository.create(data);
      return {
        result: { hecho: true, accion: 'creado', id: created.id, resumen: `Se creó ${typeLabel(type)} ${quote(title)} para el ${longDayLabel(date).toLowerCase()}.` },
        aviso: `Se creó ${quote(title)} en tu agenda.`,
        undo: () => agendaRepository.delete(created.id),
      };
    },
  };
}

type EditableField = 'title' | 'date' | 'time' | 'subjectId' | 'place' | 'notes';

async function actualizarEvento(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id', 'titulo', 'fecha', 'hora', 'materia', 'lugar', 'notas']);
  const event = await findEvent(requiredString(args, 'id'));
  if (event.type === 'holiday') throw new Error('Los días libres no se editan desde el asistente.');
  const subjects = await subjectRepository.getAll();
  const subjectName = (id: string | undefined) => (id ? (subjects.find((s) => s.id === id)?.name ?? 'Materia eliminada') : 'Personal');

  const changes: UpdateAgendaEventDTO = {};
  const detalles: McpChangeDetail[] = [];
  const titleInput = optionalString(args, 'titulo', AGENDA_LIMITS.title);
  if (titleInput !== undefined) {
    if (!titleInput) throw new Error('El título no puede quedar vacío.');
    if (titleInput !== event.title) {
      changes.title = titleInput;
      detalles.push({ etiqueta: 'Título', antes: event.title, valor: titleInput });
    }
  }
  const dateInput = optionalString(args, 'fecha');
  if (dateInput) {
    const date = resolveDay(dateInput, toDateKey(new Date()));
    if (date !== event.date) {
      changes.date = date;
      detalles.push({ etiqueta: 'Fecha', antes: dayLabel(event.date), valor: dayLabel(date) });
    }
  }
  const timeInput = optionalString(args, 'hora');
  if (timeInput !== undefined) {
    const time = timeInput ? parseTime(timeInput) : undefined;
    if (time !== event.time) {
      changes.time = time;
      detalles.push({ etiqueta: 'Hora', antes: event.time ?? 'Sin hora', valor: time ?? 'Sin hora' });
    }
  }
  const subjectInput = optionalString(args, 'materia');
  if (subjectInput !== undefined) {
    const subjectId = subjectInput ? resolveSubject(subjectInput, subjects).id : undefined;
    if (subjectId !== event.subjectId) {
      changes.subjectId = subjectId;
      detalles.push({ etiqueta: 'Materia', antes: subjectName(event.subjectId), valor: subjectName(subjectId) });
    }
  }
  const placeInput = optionalString(args, 'lugar', AGENDA_LIMITS.place);
  if (placeInput !== undefined) {
    if (placeInput && event.type !== 'exam') throw new Error('«lugar» solo se usa en exámenes.');
    const place = placeInput || undefined;
    if (place !== event.place) {
      changes.place = place;
      detalles.push({ etiqueta: 'Lugar', antes: event.place ?? '—', valor: place ?? '—' });
    }
  }
  const notesInput = optionalString(args, 'notas', AGENDA_LIMITS.notes);
  if (notesInput !== undefined) {
    const notes = notesInput || undefined;
    if (notes !== event.notes) {
      changes.notes = notes;
      detalles.push({ etiqueta: 'Notas', antes: event.notes ?? '—', valor: notes ?? '—' });
    }
  }
  if (detalles.length === 0) throw new Error('No hay nada que cambiar: los valores enviados son iguales a los actuales.');

  // Valores anteriores de lo que cambia, para «Deshacer»
  const previous: UpdateAgendaEventDTO = {};
  for (const key of Object.keys(changes) as EditableField[]) {
    (previous as Record<EditableField, unknown>)[key] = event[key];
  }
  return {
    tool: 'actualizar_evento',
    titulo: `Editar ${typeLabel(event.type)} ${quote(event.title)}`,
    detalles,
    nota: event.seriesId ? 'Este evento se repite: solo cambia esta fecha de la serie.' : undefined,
    apply: async () => {
      await agendaRepository.update(event.id, changes);
      return {
        result: { hecho: true, accion: 'editado', id: event.id, resumen: `Se editó ${quote(changes.title ?? event.title)}.` },
        aviso: `Se editó ${quote(changes.title ?? event.title)}.`,
        undo: () => agendaRepository.update(event.id, previous),
      };
    },
  };
}

async function marcarTareaHecha(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id', 'hecha']);
  const event = await findEvent(requiredString(args, 'id'));
  const words = completionWords(event.type);
  if (!words) throw new Error('Los cumpleaños y los días libres no se marcan como hechos.');
  const done = optionalBoolean(args, 'hecha') ?? true;
  if (Boolean(event.done) === done) throw new Error(`${quote(event.title)} ya está ${done ? words.as : 'pendiente'}.`);
  return {
    tool: 'marcar_tarea_hecha',
    titulo: done ? `Marcar ${typeLabel(event.type)} como ${words.as}` : `Volver a dejar pendiente: ${typeLabel(event.type)}`,
    detalles: [
      { etiqueta: AGENDA_TYPE_LABEL[event.type], valor: event.title },
      { etiqueta: 'Fecha', valor: dayLabel(event.date) },
    ],
    apply: async () => {
      await agendaRepository.setDone(event.id, done);
      return {
        result: { hecho: true, accion: done ? words.marked : 'marcada como pendiente', id: event.id, resumen: `${quote(event.title)} quedó ${done ? words.as : 'pendiente'}.` },
        aviso: `${quote(event.title)} quedó ${done ? words.as : 'pendiente'}.`,
        undo: () => agendaRepository.setDone(event.id, !done),
      };
    },
  };
}

async function eliminarEvento(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id']);
  const event = await findEvent(requiredString(args, 'id'));
  return {
    tool: 'eliminar_evento',
    titulo: `Eliminar ${typeLabel(event.type)}`,
    destructive: true,
    detalles: [
      { etiqueta: 'Evento', valor: event.title },
      { etiqueta: 'Fecha', valor: `${dayLabel(event.date)}${event.time ? ` · ${event.time}` : ''}` },
    ],
    nota: event.seriesId ? 'Este evento se repite: solo se elimina esta fecha de la serie.' : undefined,
    apply: async () => {
      await agendaRepository.delete(event.id);
      return {
        result: { hecho: true, accion: 'eliminado', id: event.id, resumen: `Se eliminó ${quote(event.title)}.` },
        aviso: `Se eliminó ${quote(event.title)} de tu agenda.`,
        undo: () => agendaRepository.restore(event),
      };
    },
  };
}

/* ─────────────────────────────── Apuntes ─────────────────────────────── */

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (text: string) =>
  escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<em>$2</em>');

/** Markdown sencillo → HTML del editor (títulos, viñetas, listas numeradas, negrita, cursiva, párrafos). */
export function simpleMarkdownToHtml(markdown: string): string {
  const html: string[] = [];
  let list: { tag: 'ul' | 'ol'; items: string[] } | null = null;
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length) html.push(`<p>${paragraph.map(inline).join('<br>')}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) html.push(`<${list.tag}>${list.items.map((item) => `<li><p>${inline(item)}</p></li>`).join('')}</${list.tag}>`);
    list = null;
  };
  for (const raw of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (!line.trim()) {
      flushParagraph();
      flushList();
    } else if (heading) {
      flushParagraph();
      flushList();
      html.push(`<h${heading[1].length === 1 ? 2 : 3}>${inline(heading[2])}</h${heading[1].length === 1 ? 2 : 3}>`);
    } else if (bullet || numbered) {
      flushParagraph();
      const tag = bullet ? 'ul' : 'ol';
      if (list && list.tag !== tag) flushList();
      list ??= { tag, items: [] };
      list.items.push((bullet ?? numbered)![1]);
    } else {
      flushList();
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  flushList();
  return html.join('');
}

/** contentHtml (se limpia) o contentMarkdown; undefined si no llega ninguno. */
function contentFromArgs(args: ToolArgs): string | undefined {
  const html = optionalString(args, 'contentHtml', NOTE_CONTENT_MAX);
  const markdown = optionalString(args, 'contentMarkdown', NOTE_CONTENT_MAX);
  if (html !== undefined && markdown !== undefined) throw new Error('Envía contentHtml o contentMarkdown, no los dos.');
  if (html !== undefined) return html;
  if (markdown !== undefined) return simpleMarkdownToHtml(markdown);
  return undefined;
}

const normalizeTags = (args: ToolArgs) => [...new Set(optionalStringList(args, 'tags', 10, 40).map((tag) => tag.replace(/^#+/, '').trim().toLowerCase()).filter(Boolean))];
const plainPreview = (html: string) => (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim();
const previewOf = (html: string) => {
  const text = plainPreview(html);
  return `${text.slice(0, 160)}${text.length > 160 ? '…' : ''} (${text.length} caracteres)`;
};

async function crearApunte(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['subjectId', 'title', 'contentHtml', 'contentMarkdown', 'tags']);
  const title = requiredString(args, 'title', NOTE_TITLE_MAX);
  const subject = await subjectById(optionalString(args, 'subjectId', 100));
  const tags = normalizeTags(args);
  // Mismo saneado que cualquier apunte que llega de fuera (DOMPurify)
  const content = sanitizeNoteHtml(contentFromArgs(args) ?? '');
  return {
    tool: 'crear_apunte',
    titulo: 'Crear apunte',
    detalles: [
      { etiqueta: 'Título', valor: title },
      { etiqueta: 'Materia', valor: subject?.name ?? 'Personal' },
      ...(tags.length ? [{ etiqueta: 'Etiquetas', valor: tags.map((tag) => `#${tag}`).join(' ') }] : []),
      { etiqueta: 'Contenido', valor: previewOf(content) },
    ],
    apply: async () => {
      const note = await noteRepository.create({ subjectId: subject?.id ?? '', title, content, tags });
      return {
        result: { hecho: true, accion: 'creado', id: note.id, resumen: `Se creó el apunte ${quote(title)}${subject ? ` en ${subject.name}` : ''}.` },
        aviso: `Se creó el apunte ${quote(title)}.`,
        undo: () => noteRepository.delete(note.id),
      };
    },
  };
}

const MARKER = /\[(imagen|audio) (\d+)(?::[^\]]*)?\]/;

/**
 * Pone de vuelta las imágenes y notas de voz del apunte donde el asistente dejó sus marcadores
 * ([imagen N], [audio N: …]). Un marcador solo en su párrafo reemplaza al párrafo; dentro de un
 * texto, la imagen o el audio va justo después de ese bloque. Devuelve el HTML y los índices usados.
 */
function restoreMedia(html: string, mediaByIndex: Map<number, { tipo: 'imagen' | 'audio'; element: Element }>): { html: string; used: Set<number> } {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const used = new Set<number>();
  const blockOf = (node: Node): Element => {
    let current: Node | null = node.parentNode;
    while (current && current.parentNode && current.parentNode !== doc.body) current = current.parentNode;
    return (current as Element) ?? doc.body;
  };
  for (let guard = 0; guard < 500; guard += 1) {
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    let found: { node: Text; match: RegExpExecArray } | null = null;
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      const match = MARKER.exec(node.data);
      if (match) {
        found = { node, match };
        break;
      }
    }
    if (!found) break;
    const { node, match } = found;
    const index = Number(match[2]);
    const media = mediaByIndex.get(index);
    const fits = media && media.tipo === match[1] && !used.has(index);
    const block = blockOf(node);
    const onlyMarker = block !== doc.body && (block.textContent ?? '').trim() === match[0];
    // Se quita el marcador del texto (si no corresponde a nada, simplemente desaparece)
    node.data = (node.data.slice(0, match.index) + node.data.slice(match.index + match[0].length)).replace(/ {2,}/g, ' ');
    if (!fits) continue;
    used.add(index);
    const clone = doc.importNode(media.element, true);
    if (onlyMarker) block.replaceWith(clone);
    else if (block === doc.body) doc.body.append(clone);
    else block.after(clone);
  }
  return { html: doc.body.innerHTML, used };
}

async function actualizarApunte(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['noteId', 'title', 'subjectId', 'contentHtml', 'contentMarkdown', 'tags']);
  const note = await findNote(requiredString(args, 'noteId', 100));
  requireNoOpenEditor();
  const changes: UpdateNoteDTO = {};
  const previous: UpdateNoteDTO = {};
  const detalles: McpChangeDetail[] = [];
  let nota: string | undefined;

  const title = optionalString(args, 'title', NOTE_TITLE_MAX);
  if (title !== undefined && title !== note.title) {
    if (!title) throw new Error('El título no puede quedar vacío.');
    changes.title = title;
    previous.title = note.title;
    detalles.push({ etiqueta: 'Título', antes: note.title || 'Sin título', valor: title });
  }
  const subjectInput = optionalString(args, 'subjectId', 100);
  if (subjectInput !== undefined && subjectInput !== note.subjectId) {
    const [before, after] = await Promise.all([subjectById(note.subjectId).catch(() => undefined), subjectById(subjectInput)]);
    changes.subjectId = subjectInput;
    previous.subjectId = note.subjectId;
    detalles.push({ etiqueta: 'Materia', antes: before?.name ?? 'Personal', valor: after?.name ?? 'Personal' });
  }
  if (args.tags !== undefined) {
    const tags = normalizeTags(args);
    if (tags.join(' ') !== note.tags.join(' ')) {
      changes.tags = tags;
      previous.tags = note.tags;
      detalles.push({ etiqueta: 'Etiquetas', antes: note.tags.map((t) => `#${t}`).join(' ') || '—', valor: tags.map((t) => `#${t}`).join(' ') || '—' });
    }
  }
  const raw = contentFromArgs(args);
  if (raw !== undefined) {
    const original = new DOMParser().parseFromString(note.content, 'text/html');
    const entries = (await noteMediaEntries(note, original)).filter((entry) => entry.element);
    const mediaByIndex = new Map(entries.map((entry) => [entry.media.index, { tipo: entry.media.tipo, element: entry.element as Element }]));
    const { html, used } = restoreMedia(raw, mediaByIndex);
    const content = sanitizeNoteHtml(html);
    if (content !== note.content) {
      changes.content = content;
      previous.content = note.content;
      detalles.push({ etiqueta: 'Contenido', antes: previewOf(note.content), valor: previewOf(content) });
      const lost = entries.filter((entry) => !used.has(entry.media.index)).map((entry) => mediaMarker(entry.media));
      if (entries.length) detalles.push({ etiqueta: 'Imágenes y audios', valor: `${used.size} de ${entries.length} siguen en el texto` });
      if (lost.length) nota = `Se quitarán del texto: ${lost.join(', ')}. Las fotos quitadas se pierden; los audios quedan como notas de voz sueltas.`;
    }
  }
  if (detalles.length === 0) throw new Error('No hay nada que cambiar: los valores enviados son iguales a los actuales.');
  return {
    tool: 'actualizar_apunte',
    titulo: `Editar el apunte ${quote(note.title || 'Sin título')}`,
    detalles,
    nota,
    apply: async () => {
      await noteRepository.update(note.id, changes);
      return {
        result: { hecho: true, accion: 'editado', id: note.id, resumen: `Se editó el apunte ${quote(changes.title ?? note.title)}.` },
        aviso: `Se editó el apunte ${quote(changes.title ?? note.title)}.`,
        undo: async () => {
          await noteRepository.update(note.id, previous);
        },
      };
    },
  };
}

async function eliminarApunte(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['noteId']);
  const note: Note = await findNote(requiredString(args, 'noteId', 100));
  requireNoOpenEditor();
  const [images, audios, subject] = await Promise.all([
    noteImageRepository.getByNoteId(note.id),
    noteAudioRepository.getByNoteId(note.id),
    subjectById(note.subjectId).catch(() => undefined),
  ]);
  const inlineImages = new DOMParser().parseFromString(note.content, 'text/html').body.querySelectorAll('img').length;
  return {
    tool: 'eliminar_apunte',
    titulo: 'Eliminar apunte',
    destructive: true,
    detalles: [
      { etiqueta: 'Apunte', valor: note.title || 'Sin título' },
      { etiqueta: 'Materia', valor: subject?.name ?? 'Personal' },
      { etiqueta: 'Incluye', valor: `${inlineImages + images.length} ${inlineImages + images.length === 1 ? 'imagen' : 'imágenes'} y ${audios.length} ${audios.length === 1 ? 'nota de voz' : 'notas de voz'}` },
    ],
    apply: async () => {
      await noteRepository.delete(note.id);
      return {
        result: { hecho: true, accion: 'eliminado', id: note.id, resumen: `Se eliminó el apunte ${quote(note.title || 'Sin título')}.` },
        aviso: `Se eliminó el apunte ${quote(note.title || 'Sin título')}.`,
        undo: () => noteRepository.restore(note, images, audios),
      };
    },
  };
}

/* ─────────────────────────────── Estudio ─────────────────────────────── */

async function registrarSesionEstudio(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['minutes', 'materia', 'fecha']);
  const minutes = optionalInteger(args, 'minutes', 1, 600);
  if (minutes === undefined) throw new Error('Falta «minutes» (de 1 a 600).');
  const todayKey = toDateKey(new Date());
  const day = resolveDay(optionalString(args, 'fecha'), todayKey);
  if (day > todayKey) throw new Error('No se puede registrar estudio en una fecha futura.');
  if (day < addDaysToKey(todayKey, -365)) throw new Error('Solo se registran sesiones del último año.');
  const subject = subjectFor(optionalString(args, 'materia'), await subjectRepository.getAll());
  // Hoy: terminó ahora. Otro día: a mediodía (la hora no importa para los totales)
  const startedAt = day === todayKey ? new Date(Date.now() - minutes * 60_000).toISOString() : fromDateKey(day, '12:00').toISOString();
  return {
    tool: 'registrar_sesion_estudio',
    titulo: 'Registrar sesión de estudio',
    detalles: [
      { etiqueta: 'Minutos', valor: String(minutes) },
      { etiqueta: 'Día', valor: dayLabel(day) },
      { etiqueta: 'Materia', valor: subject?.name ?? 'Sin materia' },
    ],
    apply: async () => {
      const saved = await studyRepository.add({ startedAt, minutes, subjectId: subject?.id });
      return {
        result: { hecho: true, accion: 'registrada', id: saved.id, resumen: `Se registraron ${minutes} min de estudio el ${longDayLabel(day).toLowerCase()}.` },
        aviso: `Se registraron ${minutes} min de estudio.`,
        undo: () => studyRepository.delete(saved.id),
      };
    },
  };
}

/* ─────────────────────────────── Ajustes ─────────────────────────────── */

const showSetting = (value: unknown) => (value === undefined ? 'De fábrica' : typeof value === 'boolean' ? (value ? 'Sí' : 'No') : String(value));

async function actualizarAjustes(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['patch']);
  const { settings, rejected } = validateSettingsPatch(args.patch);
  if (rejected.length) throw new Error(`No se cambió nada. ${rejected.join('; ')}. Consulta los nombres y valores con leer_ajustes.`);
  const keys = Object.keys(settings) as (keyof typeof settings)[];
  if (keys.length === 0) throw new Error('«patch» está vacío: envía los ajustes que cambian, p. ej. {"theme":"dark"}.');
  const current = readStoredSettings();
  const changed = keys.filter((key) => current[key] !== settings[key]);
  if (changed.length === 0) throw new Error('No hay nada que cambiar: los valores enviados son iguales a los actuales.');
  const patch = Object.fromEntries(changed.map((key) => [key, settings[key]])) as typeof settings;
  return {
    tool: 'actualizar_ajustes',
    titulo: 'Cambiar ajustes',
    detalles: changed.map((key) => ({ etiqueta: key, antes: showSetting(current[key]), valor: showSetting(settings[key]) })),
    apply: async () => {
      const previous = applySettingsPatch(patch);
      return {
        result: { hecho: true, accion: 'ajustes cambiados', id: 'ajustes', resumen: `Se cambiaron: ${changed.join(', ')}.` },
        aviso: 'Se cambiaron tus ajustes.',
        undo: async () => {
          applySettingsPatch(previous);
        },
      };
    },
  };
}

/* ─────────────────────────────── Comunes ─────────────────────────────── */

export const isWriteTool = (tool: string): tool is McpWriteToolName => (MCP_WRITE_TOOL_NAMES as readonly string[]).includes(tool);

/** Valida la petición y devuelve la propuesta (no guarda nada). */
export async function prepareMcpChange(tool: McpWriteToolName, args: ToolArgs): Promise<McpChangeProposal> {
  switch (tool) {
    case 'crear_materia':
      return crearMateria(args);
    case 'actualizar_materia':
      return actualizarMateria(args);
    case 'crear_bloque_horario':
      return crearBloqueHorario(args);
    case 'eliminar_bloque_horario':
      return eliminarBloqueHorario(args);
    case 'crear_evento':
      return crearEvento(args);
    case 'actualizar_evento':
      return actualizarEvento(args);
    case 'marcar_tarea_hecha':
      return marcarTareaHecha(args);
    case 'eliminar_evento':
      return eliminarEvento(args);
    case 'crear_apunte':
      return crearApunte(args);
    case 'actualizar_apunte':
      return actualizarApunte(args);
    case 'eliminar_apunte':
      return eliminarApunte(args);
    case 'registrar_sesion_estudio':
      return registrarSesionEstudio(args);
    case 'actualizar_ajustes':
      return actualizarAjustes(args);
    default:
      // Fase 4 (media, Archivos, docentes, días libres…): mcpExtraTools.ts
      return prepareExtraChange(tool, args);
  }
}
