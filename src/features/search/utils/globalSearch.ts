import { comparableName } from '../../../shared/utils/comparableName.ts';
import type { AgendaEvent } from '../../agenda/types/index.ts';
import type { Professor } from '../../professors/types/index.ts';
import type { ScheduleSlot } from '../../schedule/types/index.ts';
import type { SubjectDocumentRecord } from '../../subjects/types/document.ts';
import type { Subject } from '../../subjects/types/index.ts';

/** Dónde se busca. El orden es el de los grupos cuando empatan. */
export type SearchGroupId = 'subjects' | 'agenda' | 'notes' | 'professors' | 'documents' | 'settings';

export const SEARCH_GROUP_LABEL: Record<SearchGroupId, string> = {
  subjects: 'Materias y clases',
  agenda: 'Agenda',
  notes: 'Apuntes',
  professors: 'Docentes',
  documents: 'Archivos',
  settings: 'Ajustes',
};

const GROUP_ORDER: readonly SearchGroupId[] = ['subjects', 'agenda', 'notes', 'professors', 'documents', 'settings'];

/** Cuántos resultados se muestran por grupo: más que eso no se lee, se afina la búsqueda. */
export const SEARCH_GROUP_LIMIT = 5;

/** Un elemento listo para buscarse, con sus textos ya sin tildes ni mayúsculas. */
export interface SearchEntry {
  group: SearchGroupId;
  id: string;
  title: string;
  subtitle: string;
  /** Título comparable: lo que coincide aquí vale más que lo que coincide en el resto. */
  titleText: string;
  /** Título y todo lo demás por lo que se puede encontrar. */
  fullText: string;
  /** Peso propio: lo pendiente y lo reciente van antes que lo hecho o archivado. */
  weight: number;
}

export interface SearchGroup {
  id: SearchGroupId;
  entries: SearchEntry[];
  /** Cuántos más coinciden y no se muestran. */
  hidden: number;
}

export function searchEntry(group: SearchGroupId, id: string, title: string, subtitle: string, more: readonly (string | undefined)[] = [], weight = 0): SearchEntry {
  const titleText = comparableName(title);
  return { group, id, title, subtitle, titleText, weight, fullText: `${titleText} ${comparableName([subtitle, ...more].filter(Boolean).join(' '))}` };
}

/** 0 = no coincide. Todas las palabras deben estar; coincidir en el título, y más al empezar, sube el puntaje. */
function scoreOf(entry: SearchEntry, words: readonly string[], query: string): number {
  if (!words.every((word) => entry.fullText.includes(word))) return 0;
  if (entry.titleText.startsWith(query)) return 40;
  if (words.every((word) => ` ${entry.titleText}`.includes(` ${word}`))) return 30;
  if (words.every((word) => entry.titleText.includes(word))) return 20;
  return 10;
}

/** Resultados por grupo; primero el grupo con la mejor coincidencia. */
export function searchEverything(entries: readonly SearchEntry[], rawQuery: string): SearchGroup[] {
  const query = comparableName(rawQuery);
  const words = query.split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const groups = new Map<SearchGroupId, { entry: SearchEntry; score: number }[]>();
  for (const entry of entries) {
    const score = scoreOf(entry, words, query);
    if (score === 0) continue;
    const list = groups.get(entry.group) ?? [];
    list.push({ entry, score: score + entry.weight });
    groups.set(entry.group, list);
  }
  return [...groups]
    .map(([id, list]) => ({ id, list: list.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title, 'es')) }))
    .sort((a, b) => b.list[0].score - a.list[0].score || GROUP_ORDER.indexOf(a.id) - GROUP_ORDER.indexOf(b.id))
    .map(({ id, list }) => ({
      id,
      entries: list.slice(0, SEARCH_GROUP_LIMIT).map(({ entry }) => entry),
      hidden: Math.max(0, list.length - SEARCH_GROUP_LIMIT),
    }));
}

const SHORT_DAYS = ['', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

/** «lun y mié · Aula 204»: cuándo y dónde es una materia, para reconocerla y para buscarla por su aula. */
export function subjectWhenWhere(subject: Subject, slots: readonly ScheduleSlot[]): string {
  const own = slots.filter((slot) => slot.subjectId === subject.id).sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  const days = [...new Set(own.map((slot) => SHORT_DAYS[slot.dayOfWeek]))];
  const dayText = days.length > 1 ? `${days.slice(0, -1).join(', ')} y ${days.at(-1)}` : (days[0] ?? '');
  const place = own.find((slot) => slot.classroom)?.classroom ?? subject.classroomDefault;
  return [dayText, place].filter(Boolean).join(' · ');
}

export interface SearchSource {
  subjects: readonly Subject[];
  slots: readonly ScheduleSlot[];
  events: readonly AgendaEvent[];
  professors: readonly Professor[];
  documents: readonly SubjectDocumentRecord[];
  todayKey: string;
  /** Cómo se lee la fecha de un evento («Entrega: hoy, 20:00»). */
  eventWhen: (event: AgendaEvent) => string;
}

/** Materias, agenda, docentes y archivos como entradas de búsqueda (los apuntes y Ajustes se añaden aparte). */
export function buildSearchEntries({ subjects, slots, events, professors, documents, todayKey, eventWhen }: SearchSource): SearchEntry[] {
  const subjectOf = new Map(subjects.map((subject) => [subject.id, subject]));
  const rooms = (subjectId: string) => slots.filter((slot) => slot.subjectId === subjectId).flatMap((slot) => [slot.classroom, slot.building]);
  return [
    ...subjects.map((subject) =>
      searchEntry(
        'subjects',
        subject.id,
        subject.name,
        [subject.code, subjectWhenWhere(subject, slots)].filter(Boolean).join(' · ') || 'Materia',
        [...rooms(subject.id), professors.find((p) => p.id === subject.professorId)?.name],
        subject.isArchived ? -5 : 2,
      ),
    ),
    ...events.map((event) => {
      const subject = event.subjectId ? subjectOf.get(event.subjectId)?.name : undefined;
      const isOpen = !event.done && (event.type === 'task' || (event.endDate ?? event.date) >= todayKey);
      return searchEntry('agenda', event.id, event.title, [eventWhen(event), subject].filter(Boolean).join(' · '), [event.place, event.notes], isOpen ? 3 : -3);
    }),
    ...professors.map((professor) =>
      searchEntry(
        'professors',
        professor.id,
        professor.name,
        professor.subjectIds.map((id) => subjectOf.get(id)?.name).filter(Boolean).join(' · ') || 'Docente',
        [professor.email, professor.office],
      ),
    ),
    ...documents.map((doc) => searchEntry('documents', doc.id, doc.name, subjectOf.get(doc.subjectId)?.name ?? 'Sin materia', [doc.fileExtension])),
  ];
}
