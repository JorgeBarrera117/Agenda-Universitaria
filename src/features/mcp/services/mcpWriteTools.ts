import { agendaRepository } from '../../agenda/repositories/agendaRepository';
import {
  AGENDA_TYPE_LABEL,
  type AgendaEvent,
  type AgendaEventType,
  type AgendaReminderLead,
  type CreateAgendaEventDTO,
  type UpdateAgendaEventDTO,
} from '../../agenda/types';
import { longDayLabel, toDateKey } from '../../agenda/utils/agendaDates';
import { noteRepository } from '../../notes/repositories/noteRepository';
import { subjectRepository } from '../../subjects/repositories/subjectRepository';
import type { Subject } from '../../subjects/types';
import { sanitizeNoteHtml } from '../../../shared/utils/sanitizeHtml';
import {
  optionalBoolean,
  optionalString,
  optionalStringList,
  parseTime,
  rejectUnknownKeys,
  requiredString,
  resolveDay,
  resolveSubject,
  type ToolArgs,
} from './mcpArgs';
import { MCP_WRITE_TOOL_NAMES, type McpChangeDetail, type McpChangeProposal, type McpWriteToolName } from '../types';

/**
 * Herramientas de escritura para asistentes de IA (MCP, ADR 015). Ninguna guarda nada por sí sola:
 * validan los argumentos y devuelven una PROPUESTA (qué se va a hacer, en palabras del estudiante,
 * más `apply`). Solo si el estudiante la aprueba en la ventana se llama a `apply`, que guarda con los
 * repositorios y devuelve cómo deshacerlo. Sin borrar: crear, editar y marcar como hecha.
 */

const TITLE_MAX = 140;
const NOTES_MAX = 2_000;
const NOTE_TITLE_MAX = 200;
const NOTE_CONTENT_MAX = 20_000;

const TYPE_BY_WORD: Record<string, Exclude<AgendaEventType, 'holiday'>> = { tarea: 'task', examen: 'exam', recordatorio: 'reminder' };
const LEAD_BY_WORD: Record<string, AgendaReminderLead> = {
  ninguno: 'none',
  'a la hora': 'at',
  '1 hora antes': '1h',
  '1 día antes': '1d',
  '2 días antes': '2d',
};
const LEAD_LABEL: Record<AgendaReminderLead, string> = { none: 'Sin aviso', at: 'A la hora', '1h': '1 hora antes', '1d': '1 día antes', '2d': '2 días antes' };
/** Igual que el formulario de la agenda: tareas y exámenes un día antes, recordatorios a la hora. */
const DEFAULT_LEAD: Record<Exclude<AgendaEventType, 'holiday'>, AgendaReminderLead> = { task: '1d', exam: '1d', reminder: 'at' };

const dayLabel = (key: string) => `${longDayLabel(key)} (${key})`;
const typeLabel = (type: AgendaEventType) => AGENDA_TYPE_LABEL[type].toLowerCase();

async function findEvent(id: string): Promise<AgendaEvent> {
  const event = (await agendaRepository.getAll()).find((item) => item.id === id);
  if (!event) throw new Error('No existe un evento con ese id. Consulta los ids con agenda_pendiente.');
  return event;
}

function subjectFor(input: string | undefined, subjects: readonly Subject[]): Subject | undefined {
  return input ? resolveSubject(input, subjects) : undefined;
}

// ── crear_evento ────────────────────────────────────────────────────────────────────────────────
async function crearEvento(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['tipo', 'titulo', 'fecha', 'hora', 'materia', 'lugar', 'notas', 'aviso']);
  const typeWord = requiredString(args, 'tipo').toLowerCase();
  const type = TYPE_BY_WORD[typeWord];
  if (!type) throw new Error('«tipo» debe ser tarea, examen o recordatorio.');
  const title = requiredString(args, 'titulo', TITLE_MAX);
  const date = resolveDay(requiredString(args, 'fecha'), toDateKey(new Date()));
  const timeInput = optionalString(args, 'hora');
  const time = timeInput ? parseTime(timeInput) : undefined;
  const place = optionalString(args, 'lugar', 200);
  if (place && type !== 'exam') throw new Error('«lugar» solo se usa en exámenes.');
  const notes = optionalString(args, 'notas', NOTES_MAX);
  const leadInput = optionalString(args, 'aviso');
  const remind = leadInput ? LEAD_BY_WORD[leadInput.toLowerCase()] : DEFAULT_LEAD[type];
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
  const detalles: McpChangeDetail[] = [
    { etiqueta: 'Título', valor: title },
    { etiqueta: 'Fecha', valor: `${dayLabel(date)}${time ? ` · ${time}` : ''}` },
    { etiqueta: 'Materia', valor: subject?.name ?? 'Personal' },
    ...(place ? [{ etiqueta: 'Lugar', valor: place }] : []),
    { etiqueta: 'Aviso', valor: LEAD_LABEL[remind] },
    ...(notes ? [{ etiqueta: 'Notas', valor: notes }] : []),
  ];
  return {
    tool: 'crear_evento',
    titulo: `Crear ${typeLabel(type)}`,
    detalles,
    apply: async () => {
      const created = await agendaRepository.create(data);
      return {
        result: { hecho: true, accion: 'creado', id: created.id, resumen: `Se creó ${typeLabel(type)} «${title}» para el ${longDayLabel(date).toLowerCase()}.` },
        aviso: `Se creó «${title}» en tu agenda.`,
        undo: () => agendaRepository.delete(created.id),
      };
    },
  };
}

// ── editar_evento ───────────────────────────────────────────────────────────────────────────────
type EditableField = 'title' | 'date' | 'time' | 'subjectId' | 'place' | 'notes';

async function editarEvento(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id', 'titulo', 'fecha', 'hora', 'materia', 'lugar', 'notas']);
  const event = await findEvent(requiredString(args, 'id'));
  if (event.type === 'holiday') throw new Error('Los días libres no se editan desde el asistente.');
  const subjects = await subjectRepository.getAll();
  const subjectName = (id: string | undefined) => (id ? (subjects.find((s) => s.id === id)?.name ?? 'Materia eliminada') : 'Personal');

  const changes: UpdateAgendaEventDTO = {};
  const detalles: McpChangeDetail[] = [];
  const titleInput = optionalString(args, 'titulo', TITLE_MAX);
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
  const placeInput = optionalString(args, 'lugar', 200);
  if (placeInput !== undefined) {
    if (placeInput && event.type !== 'exam') throw new Error('«lugar» solo se usa en exámenes.');
    const place = placeInput || undefined;
    if (place !== event.place) {
      changes.place = place;
      detalles.push({ etiqueta: 'Lugar', antes: event.place ?? '—', valor: place ?? '—' });
    }
  }
  const notesInput = optionalString(args, 'notas', NOTES_MAX);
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
    tool: 'editar_evento',
    titulo: `Editar ${typeLabel(event.type)} «${event.title}»`,
    detalles,
    nota: event.seriesId ? 'Este evento se repite: solo cambia esta fecha de la serie.' : undefined,
    apply: async () => {
      await agendaRepository.update(event.id, changes);
      return {
        result: { hecho: true, accion: 'editado', id: event.id, resumen: `Se editó «${changes.title ?? event.title}».` },
        aviso: `Se editó «${changes.title ?? event.title}».`,
        undo: () => agendaRepository.update(event.id, previous),
      };
    },
  };
}

// ── marcar_tarea_hecha ──────────────────────────────────────────────────────────────────────────
async function marcarTareaHecha(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['id', 'hecha']);
  const event = await findEvent(requiredString(args, 'id'));
  if (event.type !== 'task') throw new Error('Solo las tareas se marcan como hechas.');
  const done = optionalBoolean(args, 'hecha') ?? true;
  if (Boolean(event.done) === done) throw new Error(`La tarea ya está ${done ? 'hecha' : 'pendiente'}.`);
  return {
    tool: 'marcar_tarea_hecha',
    titulo: done ? 'Marcar tarea como hecha' : 'Volver a dejar la tarea pendiente',
    detalles: [
      { etiqueta: 'Tarea', valor: event.title },
      { etiqueta: 'Fecha', valor: dayLabel(event.date) },
    ],
    apply: async () => {
      await agendaRepository.setDone(event.id, done);
      return {
        result: { hecho: true, accion: done ? 'marcada como hecha' : 'marcada como pendiente', id: event.id, resumen: `«${event.title}» quedó ${done ? 'hecha' : 'pendiente'}.` },
        aviso: `«${event.title}» quedó ${done ? 'hecha' : 'pendiente'}.`,
        undo: () => agendaRepository.setDone(event.id, !done),
      };
    },
  };
}

// ── crear_apunte ────────────────────────────────────────────────────────────────────────────────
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

async function crearApunte(args: ToolArgs): Promise<McpChangeProposal> {
  rejectUnknownKeys(args, ['titulo', 'contenido', 'materia', 'etiquetas']);
  const title = requiredString(args, 'titulo', NOTE_TITLE_MAX);
  const markdown = requiredString(args, 'contenido', NOTE_CONTENT_MAX);
  const subject = subjectFor(optionalString(args, 'materia'), await subjectRepository.getAll());
  const tags = [...new Set(optionalStringList(args, 'etiquetas', 10, 40).map((tag) => tag.replace(/^#+/, '').trim().toLowerCase()).filter(Boolean))];
  // Mismo saneado que cualquier apunte que llega de fuera (DOMPurify)
  const content = sanitizeNoteHtml(simpleMarkdownToHtml(markdown));
  const preview = markdown.replace(/\s+/g, ' ').slice(0, 160);
  return {
    tool: 'crear_apunte',
    titulo: 'Crear apunte',
    detalles: [
      { etiqueta: 'Título', valor: title },
      { etiqueta: 'Materia', valor: subject?.name ?? 'Personal' },
      ...(tags.length ? [{ etiqueta: 'Etiquetas', valor: tags.map((tag) => `#${tag}`).join(' ') }] : []),
      { etiqueta: 'Contenido', valor: `${preview}${markdown.length > 160 ? '…' : ''} (${markdown.length} caracteres)` },
    ],
    apply: async () => {
      const note = await noteRepository.create({ subjectId: subject?.id ?? '', title, content, tags });
      return {
        result: { hecho: true, accion: 'creado', id: note.id, resumen: `Se creó el apunte «${title}»${subject ? ` en ${subject.name}` : ''}.` },
        aviso: `Se creó el apunte «${title}».`,
        undo: () => noteRepository.delete(note.id),
      };
    },
  };
}

export const isWriteTool = (tool: string): tool is McpWriteToolName => (MCP_WRITE_TOOL_NAMES as readonly string[]).includes(tool);

/** Valida la petición y devuelve la propuesta para aprobar (no guarda nada). */
export async function prepareMcpChange(tool: McpWriteToolName, args: ToolArgs): Promise<McpChangeProposal> {
  switch (tool) {
    case 'crear_evento':
      return crearEvento(args);
    case 'editar_evento':
      return editarEvento(args);
    case 'marcar_tarea_hecha':
      return marcarTareaHecha(args);
    case 'crear_apunte':
      return crearApunte(args);
  }
}
