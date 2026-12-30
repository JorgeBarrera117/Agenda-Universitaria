import React, { useState } from 'react';
import { BarChart3, CalendarDays, CalendarRange, Flame, History, LayoutGrid, Pencil, Plus, Timer, Trash2 } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { Modal } from '../../../shared/components/Modal';
import { SegmentedControl } from '../../../shared/components/form';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { ABOVE_STRETCHED_CLASS, CHIP_ROW_INSET_CLASS, STRETCHED_CARD_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { toDateKey } from '../../../shared/utils/calendarDates';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';
import { useStudyLog } from '../hooks/useStudyLog';
import { formatSessions, formatStudyMinutes } from '../hooks/useStudyStats';
import type { StudySession } from '../types';
import { clockOf, studySubjectOf } from '../utils/studyStats';
import { STUDY_THEME } from '../utils/studyTheme';
import { StudySessionModal } from './StudySessionModal';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';

/*
 * Registro de estudio (el mismo de la nativa, StudyLog.kt): cada sesión de concentración con su día, la
 * hora en que empezó, la materia (o «Sin materia») y los minutos. Se filtra por periodo y por materia,
 * y cada sesión se puede corregir o eliminar. También se anotan a mano las que se hicieron sin el temporizador.
 */

type LogPeriod = 'week' | 'month' | 'all';

/** Filtro de materia: todas, solo las sesiones sin materia o una materia concreta. */
const ALL_SUBJECTS = '*';
const NO_SUBJECT = '-';

const PERIOD_EMPTY: Record<LogPeriod, string> = {
  week: 'Sin sesiones esta semana',
  month: 'Sin sesiones este mes',
  all: 'Aún no hay sesiones',
};

/** Días que se muestran de entrada (y los que suma «Ver días anteriores»). */
const DAYS_PAGE = 30;

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Inicio (local) del periodo, o null para «Todo». */
function periodStart(period: LogPeriod, now: Date): Date | null {
  if (period === 'all') return null;
  if (period === 'month') return new Date(now.getFullYear(), now.getMonth(), 1);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

/** «Hoy · 12 de diciembre», «Ayer · …», «Lunes, 8 de diciembre» (con el año si no es este). */
function dayTitle(day: Date, now: Date): string {
  const key = toDateKey(day);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const date = day.toLocaleDateString('es', {
    day: 'numeric',
    month: 'long',
    ...(day.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
  if (key === toDateKey(now)) return `Hoy · ${date}`;
  if (key === toDateKey(yesterday)) return `Ayer · ${date}`;
  return `${capitalize(day.toLocaleDateString('es', { weekday: 'long' }))}, ${date}`;
}

interface LoggedSession {
  session: StudySession;
  start: Date;
}

interface StudyLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  subjects: Subject[];
  /** Materia con la que se abre filtrado ('' = sin materia); null, todas. */
  initialSubject?: string | null;
}

export const StudyLogModal: React.FC<StudyLogModalProps> = ({ isOpen, onClose, subjects, initialSubject = null }) => {
  const [toast, setToast] = useState<{
    id: number;
    text: string;
    action?: ToastAction;
  } | null>(null);
  const showToast = (text: string, action: ToastAction) => setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text, action }));
  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="Registro de estudio" maxWidth="lg">
        <StudyLogContent subjects={subjects} initialSubject={initialSubject} onToast={showToast} />
      </Modal>
      <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="compact" onClose={() => setToast(null)} />
    </>
  );
};

/** El contenido se monta al abrir el registro: «hoy» y el periodo salen de ese momento. */
const StudyLogContent: React.FC<{
  subjects: Subject[];
  initialSubject: string | null;
  onToast: (text: string, action: ToastAction) => void;
}> = ({ subjects, initialSubject, onToast }) => {
  const { sessions, addSession, updateSession, deleteSession } = useStudyLog();
  const formatter = useTimeFormatter();
  const [editing, setEditing] = useState<StudySession | 'new' | null>(null);
  const [visibleDays, setVisibleDays] = useState(DAYS_PAGE);
  const [period, setPeriod] = useState<LogPeriod>('week');
  const [subjectFilter, setSubjectFilter] = useState(initialSubject === null ? ALL_SUBJECTS : initialSubject || NO_SUBJECT);
  const [now] = useState(() => new Date());

  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const known = new Set(subjectById.keys());
  // Las de una materia eliminada cuentan como «Sin materia», no en un renglón aparte
  const groupOf = (session: StudySession) => studySubjectOf(session, known) || NO_SUBJECT;
  const from = periodStart(period, now)?.getTime() ?? null;
  const inPeriod: LoggedSession[] = sessions
    .map((session) => ({ session, start: new Date(session.startedAt) }))
    .filter((entry) => !Number.isNaN(entry.start.getTime()) && (from === null || entry.start.getTime() >= from));
  // Las materias que aparecen en el periodo, con sus minutos, para los chips del filtro
  const totals = new Map<string, number>();
  for (const { session } of inPeriod) totals.set(groupOf(session), (totals.get(groupOf(session)) ?? 0) + session.minutes);
  const subjectTotals = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  // Si la materia filtrada se quedó sin sesiones (se borró la última), vuelve a «Todas»
  const filter = subjectFilter !== ALL_SUBJECTS && !totals.has(subjectFilter) ? ALL_SUBJECTS : subjectFilter;
  const shown = inPeriod.filter(({ session }) => filter === ALL_SUBJECTS || groupOf(session) === filter);
  const days = new Map<string, LoggedSession[]>();
  for (const entry of shown) {
    const key = toDateKey(entry.start);
    days.set(key, [...(days.get(key) ?? []), entry]);
  }
  const byDay = [...days.values()];

  const total = shown.reduce((sum, { session }) => sum + session.minutes, 0);
  const longest = shown.reduce((max, { session }) => Math.max(max, session.minutes), 0);
  const average = shown.length > 0 ? Math.floor(total / shown.length) : 0;

  const changePeriod = (next: LogPeriod) => {
    setPeriod(next);
    setVisibleDays(DAYS_PAGE);
  };
  const undoable = (text: string, undo: () => Promise<void>) => onToast(text, { label: 'Deshacer', onClick: () => void undo() });
  const save = async (values: Omit<StudySession, 'id'>, before: StudySession | null) => {
    const undo = before ? await updateSession(before, values) : await addSession(values);
    setEditing(null);
    undoable(before ? 'Sesión actualizada.' : `Se agregó una sesión de ${formatStudyMinutes(values.minutes)}.`, undo);
  };
  const remove = (session: StudySession) => {
    void deleteSession(session).then((undo) => undoable(`Se eliminó la sesión de ${formatStudyMinutes(session.minutes)}.`, undo));
  };
  const addButton = (
    <Button type="button" variant="secondary" size="sm" className="min-h-10" icon={<Plus className="h-4 w-4" aria-hidden="true" />} onClick={() => setEditing('new')}>
      Agregar sesión
    </Button>
  );

  const stats: { icon: React.ReactNode; label: string; value: string }[] = [
    {
      icon: <Timer className="h-4 w-4" aria-hidden="true" />,
      label: 'Tiempo total',
      value: formatStudyMinutes(total),
    },
    {
      icon: <History className="h-4 w-4" aria-hidden="true" />,
      label: 'Sesiones',
      value: String(shown.length),
    },
    {
      icon: <BarChart3 className="h-4 w-4" aria-hidden="true" />,
      label: 'Promedio',
      value: shown.length ? formatStudyMinutes(average) : '—',
    },
    {
      icon: <Flame className="h-4 w-4" aria-hidden="true" />,
      label: 'Más larga',
      value: shown.length ? formatStudyMinutes(longest) : '—',
    },
  ];

  return (
    <div
      className="space-y-3.5"
      style={STUDY_THEME}
    >
      {sessions.length > 0 && (
      <SegmentedControl<LogPeriod>
        value={period}
        onChange={changePeriod}
        ariaLabel="Periodo del registro"
        options={[
          {
            value: 'week',
            label: 'Semana',
            icon: <CalendarDays className="h-4 w-4" aria-hidden="true" />,
          },
          {
            value: 'month',
            label: 'Mes',
            icon: <CalendarRange className="h-4 w-4" aria-hidden="true" />,
          },
          {
            value: 'all',
            label: 'Todo',
            icon: <History className="h-4 w-4" aria-hidden="true" />,
          },
        ]}
      />
      )}

      {/* Resumen del periodo */}
      {shown.length > 0 && (
      <div className="space-y-2.5 rounded-3xl bg-[var(--color-md-surface-container)] p-3.5">
        <dl className="grid grid-cols-2 gap-2.5">
          {stats.map((stat) => (
            <div key={stat.label} className="flex items-center gap-2.5 rounded-2xl bg-[var(--color-md-surface-container-high)] p-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--study-accent)]/15 text-[var(--study-accent)]">
                {stat.icon}
              </span>
              <div className="min-w-0">
                <dt className="text-11px text-[var(--color-md-on-surface-variant)]">{stat.label}</dt>
                <dd className="truncate text-base font-black text-[var(--color-md-on-surface)]">{stat.value}</dd>
              </div>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">
            {byDay.length === 1 ? 'Estudiaste 1 día.' : `Estudiaste ${byDay.length} días.`}
          </p>
          {addButton}
        </div>
      </div>
      )}

      {/* Filtro por materia, con los minutos de cada una en el periodo */}
      {(subjectTotals.length > 1 || subjectTotals.some(([id]) => id === NO_SUBJECT)) && (
        <ScrollRow className={CHIP_ROW_INSET_CLASS} role="group" aria-label="Filtrar por materia">
          <ChoiceChip
            on="card"
            selected={filter === ALL_SUBJECTS}
            onClick={() => setSubjectFilter(ALL_SUBJECTS)}
            icon={<LayoutGrid className="h-4 w-4" aria-hidden="true" />}
            className="shrink-0"
          >
            Todas
          </ChoiceChip>
          {subjectTotals.map(([id, minutes]) => {
            const subject = id === NO_SUBJECT ? undefined : subjectById.get(id);
            return (
              <ChoiceChip
                key={id}
                on="card"
                selected={filter === id}
                onClick={() => setSubjectFilter(filter === id ? ALL_SUBJECTS : id)}
                icon={subject ? <SubjectBadge icon={subject.icon} color={subject.color} size="sm" /> : <Timer className="h-4 w-4" aria-hidden="true" />}
                className="shrink-0"
              >
                {subject?.name ?? 'Sin materia'} · {formatStudyMinutes(minutes)}
              </ChoiceChip>
            );
          })}
        </ScrollRow>
      )}

      {shown.length === 0 && (
        <div className="rounded-3xl bg-[var(--color-md-surface-container)] px-5 py-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]" aria-hidden="true">
            <History className="h-6 w-6" />
          </span>
          <h3 className="mt-3 text-sm font-bold text-[var(--color-md-on-surface)]">{PERIOD_EMPTY[sessions.length === 0 ? 'all' : period]}</h3>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">
            Las del temporizador se guardan solas desde el primer minuto. Si estudiaste sin él, anótalo tú.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {addButton}
            {period !== 'all' && sessions.length > 0 && (
              <Button type="button" variant="outline" size="sm" className="min-h-10" icon={<History className="h-4 w-4" aria-hidden="true" />} onClick={() => changePeriod('all')}>
                Ver todas
              </Button>
            )}
          </div>
        </div>
      )}

      {byDay.slice(0, visibleDays).map((entries) => {
        const day = entries[0].start;
        const minutes = entries.reduce((sum, { session }) => sum + session.minutes, 0);
        return (
          <section key={toDateKey(day)} className="space-y-1.5" aria-label={dayTitle(day, now)}>
            <header className="flex items-center gap-2 px-1.5 pt-1">
              <h3 className="min-w-0 flex-1 truncate text-sm font-black text-[var(--color-md-on-surface)]">{dayTitle(day, now)}</h3>
              {/* Con una sola sesión, el total del día repetiría sus minutos */}
              {entries.length > 1 && (
                <span className="shrink-0 text-xs font-bold text-[var(--color-md-on-surface-variant)]">
                  {formatStudyMinutes(minutes)} · {formatSessions(entries.length)}
                </span>
              )}
            </header>
            <ul className="space-y-1.5">
              {entries.map(({ session, start }) => {
                const subject = session.subjectId ? subjectById.get(session.subjectId) : undefined;
                const name = subject?.name ?? 'Sin materia';
                const hours = formatter.range(clockOf(start), clockOf(new Date(start.getTime() + session.minutes * 60_000)));
                return (
                  <li
                    key={session.id}
                    className="relative flex min-h-14 items-center gap-3 rounded-2xl border border-[var(--color-md-outline-variant)]/60 bg-[var(--color-md-card-bg)] py-2 pl-3 pr-1.5 soft:border-transparent"
                  >
                    {subject ? (
                      <SubjectBadge icon={subject.icon} color={subject.color} size="md" />
                    ) : (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--study-accent)]/15 text-[var(--study-accent)]" aria-hidden="true">
                        <Timer className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setEditing(session)}
                        aria-label={`Editar la sesión de ${name}, ${hours}, ${formatStudyMinutes(session.minutes)}`}
                        className={`block w-full truncate text-left text-15px font-semibold text-[var(--color-md-on-surface)] ${STRETCHED_CARD_BUTTON_CLASS}`}
                      >
                        {name}
                      </button>
                      <p className="truncate text-xs tabular-nums text-[var(--color-md-on-surface-variant)]">{hours}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[var(--study-accent)]/15 px-2.5 py-1 text-xs font-black tabular-nums text-[var(--color-md-on-surface)]">
                      {formatStudyMinutes(session.minutes)}
                    </span>
                    <span className={ABOVE_STRETCHED_CLASS}>
                      <M3KebabMenu
                        ariaLabel={`Opciones de la sesión de ${name}, ${hours}`}
                        title={name}
                        subtitle={`${formatStudyMinutes(session.minutes)} · ${hours}`}
                        accent={subject?.color ?? 'var(--study-accent)'}
                        items={[
                          { id: 'edit', label: 'Editar', icon: <Pencil className="h-4 w-4" />, onClick: () => setEditing(session) },
                          { id: 'delete', label: 'Eliminar', icon: <Trash2 className="h-4 w-4" />, variant: 'destructive', onClick: () => remove(session) },
                        ]}
                      />
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {byDay.length > visibleDays && (
        <Button type="button" variant="outline" size="sm" className="min-h-10 w-full" onClick={() => setVisibleDays((n) => n + DAYS_PAGE)}>
          Ver días anteriores
        </Button>
      )}

      <StudySessionModal target={editing} subjects={subjects} sessions={sessions} onSave={save} onClose={() => setEditing(null)} />
    </div>
  );
};
