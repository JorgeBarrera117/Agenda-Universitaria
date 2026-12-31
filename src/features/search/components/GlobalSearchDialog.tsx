import React, { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { BookOpen, Brain, CalendarCheck, CalendarPlus, Clock, FileText, FolderOpen, Search, Settings, Users } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { fillWithInk } from '../../../shared/utils/ink';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { agendaWhenLabel } from '../../agenda/utils/agendaCardLabels';
import { agendaEventColor } from '../../agenda/components/agendaVisuals';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { fileFormatOf } from '../../documents/utils/fileFormats';
import { useNotes } from '../../notes/hooks/useNotes';
import { notePlainText } from '../../notes/utils/notePreview';
import { ProfessorAvatar } from '../../professors/components/ProfessorAvatar';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { SUBVIEW_TITLES, type SettingsCategory } from '../../settings/utils/settingsMeta';
import { SETTINGS_SEARCH_ITEMS } from '../../settings/utils/settingsSearch';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { useSubjectDocuments } from '../../subjects/hooks/useSubjectDocuments';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import type { SectionId } from '../../../shared/navigation/sections';
import { SEARCH_GROUP_LABEL, buildSearchEntries, searchEntry, searchEverything, type SearchEntry } from '../utils/globalSearch';
import { SubjectText } from '../../subjects/components/SubjectText';
import type { Subject } from '../../subjects/types';

/** A dónde lleva un resultado. */
export type SearchTarget =
  | { kind: 'subject' | 'event' | 'note' | 'professor' | 'document'; id: string }
  | { kind: 'settings'; view?: SettingsCategory }
  | { kind: 'section'; section: SectionId }
  | { kind: 'create'; title?: string };

interface GlobalSearchDialogProps {
  onClose: () => void;
  onOpenTarget: (target: SearchTarget) => void;
}

interface Row {
  key: string;
  title: string;
  subtitle?: string;
  /** Las materias que nombra el subtítulo: salen con su ícono. */
  subjects?: readonly (Subject | undefined)[];
  icon: React.ReactNode;
  hint?: string;
  target: SearchTarget;
}

const ICON = 'h-[18px] w-[18px]';
const isDesktop = Boolean(window.electronAPI);
const modifier = isDesktop ? 'Ctrl' : 'Alt';

const PlainTile: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-on-surface)]/[0.07] text-[var(--color-md-on-surface)]">{children}</span>
);

/** Sin escribir nada: a dónde ir y qué crear, con su atajo al lado para ir aprendiéndolos. */
const SHORTCUT_ROWS: readonly Row[] = [
  { key: 'new', title: 'Nuevo en la agenda', subtitle: 'Tarea, examen o recordatorio', icon: <PlainTile><CalendarPlus className={ICON} /></PlainTile>, target: { kind: 'create' } },
  { key: 'schedule', title: 'Horario', hint: `${modifier} 1`, icon: <PlainTile><Clock className={ICON} /></PlainTile>, target: { kind: 'section', section: 'schedule' } },
  { key: 'agenda', title: 'Agenda', hint: `${modifier} 2`, icon: <PlainTile><CalendarCheck className={ICON} /></PlainTile>, target: { kind: 'section', section: 'agenda' } },
  { key: 'subjects', title: 'Materias', hint: `${modifier} 3`, icon: <PlainTile><BookOpen className={ICON} /></PlainTile>, target: { kind: 'section', section: 'subjects' } },
  { key: 'professors', title: 'Docentes', icon: <PlainTile><Users className={ICON} /></PlainTile>, target: { kind: 'section', section: 'professors' } },
  { key: 'notes', title: 'Apuntes', hint: `${modifier} 4`, icon: <PlainTile><FileText className={ICON} /></PlainTile>, target: { kind: 'section', section: 'notes' } },
  { key: 'documents', title: 'Archivos', icon: <PlainTile><FolderOpen className={ICON} /></PlainTile>, target: { kind: 'section', section: 'documents' } },
  { key: 'study', title: 'Estudio', hint: `${modifier} 5`, icon: <PlainTile><Brain className={ICON} /></PlainTile>, target: { kind: 'section', section: 'study' } },
  { key: 'settings', title: 'Ajustes', icon: <PlainTile><Settings className={ICON} /></PlainTile>, target: { kind: 'settings' } },
];

/**
 * Buscador general (`Ctrl + K`): materias, agenda, apuntes, docentes, archivos y ajustes desde cualquier
 * apartado. Se maneja entero con el teclado (flechas y Enter); si nada coincide, ofrece anotar lo escrito.
 */
export const GlobalSearchDialog: React.FC<GlobalSearchDialogProps> = ({ onClose, onOpenTarget }) => {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [selection, setSelection] = useState({ query: '', index: 0 });
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const todayKey = useTodayKey();
  const formatter = useTimeFormatter();
  const formatTime = formatter.time;
  const { subjects } = useSubjects();
  const { slots } = useSchedule();
  const { events } = useAgenda();
  const { professors } = useProfessors();
  const { documents } = useSubjectDocuments();
  const { notes } = useNotes();

  const entries = useMemo(() => {
    const subjectName = new Map(subjects.map((subject) => [subject.id, subject.name]));
    return [
      ...buildSearchEntries({ subjects, slots, events, professors, documents, todayKey, eventWhen: (event) => agendaWhenLabel(event, todayKey, formatTime) }),
      ...notes.map((note) =>
        searchEntry('notes', note.id, note.title || 'Sin título', subjectName.get(note.subjectId) ?? 'Personal', [...(note.tags ?? []), notePlainText(note.content)]),
      ),
      ...SETTINGS_SEARCH_ITEMS.filter((item) => isDesktop || !item.desktopOnly).map((item) =>
        searchEntry('settings', `${item.view}:${item.title}`, item.title, `Ajustes · ${SUBVIEW_TITLES[item.view]}`, [item.words], -4),
      ),
    ];
  }, [subjects, slots, events, professors, documents, notes, todayKey, formatTime]);

  const groups = useMemo(() => searchEverything(entries, deferredQuery), [entries, deferredQuery]);
  const typed = deferredQuery.trim();

  const rowOf = (entry: SearchEntry): Row => {
    const base = { key: `${entry.group}-${entry.id}`, title: entry.title, subtitle: entry.subtitle };
    switch (entry.group) {
      case 'subjects': {
        const subject = subjects.find((item) => item.id === entry.id);
        return { ...base, icon: <SubjectBadge icon={subject?.icon} color={subject?.color} size="md" />, target: { kind: 'subject', id: entry.id } };
      }
      case 'agenda': {
        const event = events.find((item) => item.id === entry.id);
        return {
          ...base,
          subjects: [subjects.find((item) => item.id === event?.subjectId)],
          icon: event ? (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={fillWithInk(agendaEventColor(event, subjects))}>
              <AgendaTypeIcon type={event.type} className={ICON} />
            </span>
          ) : null,
          target: { kind: 'event', id: entry.id },
        };
      }
      case 'professors': {
        const professor = professors.find((item) => item.id === entry.id);
        return { ...base, subjects: subjects.filter((item) => professor?.subjectIds.includes(item.id)), icon: <ProfessorAvatar name={entry.title} icon={professor?.icon} color={professor?.color} size="contact" />, target: { kind: 'professor', id: entry.id } };
      }
      case 'documents': {
        const doc = documents.find((item) => item.id === entry.id);
        const { color, Icon } = fileFormatOf(doc?.fileExtension ?? '', doc?.isExternalLink);
        return {
          ...base,
          subjects: [subjects.find((item) => item.id === doc?.subjectId)],
          icon: (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={fillWithInk(color)}>
              <Icon className={ICON} />
            </span>
          ),
          target: { kind: 'document', id: entry.id },
        };
      }
      case 'notes':
        return { ...base, subjects: [subjects.find((item) => item.id === notes.find((note) => note.id === entry.id)?.subjectId)], icon: <PlainTile><FileText className={ICON} /></PlainTile>, target: { kind: 'note', id: entry.id } };
      case 'settings':
        return { ...base, icon: <PlainTile><Settings className={ICON} /></PlainTile>, target: { kind: 'settings', view: entry.id.split(':')[0] as SettingsCategory } };
    }
  };

  const sections: { id: string; label: string; hidden: number; rows: readonly Row[] }[] = typed
    ? [
        ...groups.map((group) => ({ id: group.id, label: SEARCH_GROUP_LABEL[group.id], hidden: group.hidden, rows: group.entries.map(rowOf) })),
        {
          id: 'create',
          label: groups.length === 0 ? 'Nada coincide. ¿Quieres anotarlo?' : 'Crear',
          hidden: 0,
          rows: [{ key: 'create', title: `Anotar «${typed}»`, subtitle: 'Nuevo en la agenda, para hoy', icon: <PlainTile><CalendarPlus className={ICON} /></PlainTile>, target: { kind: 'create', title: typed } }],
        },
      ]
    : [{ id: 'shortcuts', label: 'Ir a', hidden: 0, rows: SHORTCUT_ROWS }];
  const rows = sections.flatMap((section) => section.rows);
  // Al cambiar lo escrito se vuelve al primero: es el que mejor coincide
  const active = selection.query === deferredQuery ? Math.min(selection.index, rows.length - 1) : 0;

  useEffect(() => {
    listRef.current?.querySelector(`[data-row="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, deferredQuery]);

  const open = (row: Row | undefined) => {
    if (!row) return;
    onClose();
    onOpenTarget(row.target);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step !== 0) {
      event.preventDefault();
      setSelection({ query: deferredQuery, index: (active + step + rows.length) % rows.length });
    } else if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault();
      open(rows[active]);
    }
  };

  return (
    <Modal isOpen onClose={onClose} title="Buscar en tu agenda" maxWidth="xl" dismissOnBackdrop>
      <div className="flex h-[min(68dvh,560px)] flex-col gap-3">
        <div className="flex h-12 shrink-0 items-center gap-2.5 rounded-2xl border border-[var(--color-md-outline)] bg-[var(--color-md-card-bg)] px-4 focus-within:border-[var(--color-md-primary)] focus-within:ring-2 focus-within:ring-[var(--color-md-primary)]/20">
          <Search className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
          <input
            data-autofocus
            type="text"
            inputMode="search"
            enterKeyHint="go"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined}
            aria-label="Buscar materias, tareas, apuntes, docentes, archivos o ajustes"
            placeholder="Materias, tareas, apuntes, docentes, archivos…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            className="h-full min-w-0 flex-1 bg-transparent text-base font-medium text-[var(--color-md-on-surface)] outline-none placeholder:font-normal placeholder:text-[var(--color-md-on-surface-variant)]"
          />
        </div>

        <div ref={listRef} id={listId} role="listbox" aria-label="Resultados" className="custom-scrollbar -mx-2 min-h-0 flex-1 overflow-y-auto px-2">
          {sections.map((section, sectionIndex) => {
            const offset = sections.slice(0, sectionIndex).reduce((total, previous) => total + previous.rows.length, 0);
            return (
              <div key={section.id} role="group" aria-label={section.label} className="pb-2">
                <p aria-hidden="true" className="px-2 pb-1 pt-1.5 text-13px font-bold text-[var(--color-md-on-surface-variant)]">
                  {section.label}
                  {section.hidden > 0 && <span className="font-medium"> · y {section.hidden} más</span>}
                </p>
                {section.rows.map((row, rowIndex) => {
                  const index = offset + rowIndex;
                  const isActive = index === active;
                  return (
                    <div
                      key={row.key}
                      id={`${listId}-${index}`}
                      data-row={index}
                      role="option"
                      aria-selected={isActive}
                      onClick={() => open(row)}
                      onMouseMove={() => {
                        if (!isActive) setSelection({ query: deferredQuery, index });
                      }}
                      className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-2xl px-2 py-1.5 ${
                        isActive ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]' : 'text-[var(--color-md-on-surface)]'
                      }`}
                    >
                      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center">{row.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-15px font-semibold">{row.title}</span>
                        {row.subtitle && <span className={`block truncate text-13px ${isActive ? 'opacity-85' : 'text-[var(--color-md-on-surface-variant)]'}`}><SubjectText text={row.subtitle} subjects={row.subjects ?? []} /></span>}
                      </span>
                      {row.hint && (
                        <kbd className="hidden shrink-0 rounded-lg bg-[var(--color-md-on-surface)]/[0.08] px-2 py-0.5 font-sans text-xs font-bold md:inline">{row.hint}</kbd>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <p className="hidden shrink-0 text-13px text-[var(--color-md-on-surface-variant)] md:block">
          Flechas para moverte, Enter para abrir y Esc para cerrar. {modifier} + N crea algo nuevo en el apartado que estás viendo.
        </p>
      </div>
    </Modal>
  );
};
