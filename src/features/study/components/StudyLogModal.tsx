import React, { useState } from 'react';
import { BarChart3, CalendarDays, CalendarRange, Clock, Flame, History, LayoutGrid, Timer, Trash2 } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { SegmentedControl } from '../../../shared/components/form';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { toDateKey } from '../../../shared/utils/calendarDates';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';
import { useStudyLog } from '../hooks/useStudyLog';
import { formatSessions, formatStudyMinutes } from '../hooks/useStudyStats';
import type { StudySession } from '../types';
import { ScrollRow } from '../../../shared/components/ScrollRow';

/*
 * Registro de estudio (el mismo de la nativa, StudyLog.kt): cada sesión de concentración con su día, la
 * hora en que empezó, la materia (o «Sin materia») y los minutos. Se filtra por periodo y por materia,
 * y una sesión puesta por error se puede borrar (con «Deshacer»).
 */

type LogPeriod = 'week' | 'month' | 'all';

/** Filtro de materia: todas, solo las sesiones sin materia o una materia concreta. */
const ALL_SUBJECTS = '*';
const NO_SUBJECT = '-';

const PERIOD_EMPTY: Record<LogPeriod, string> = {
  week: 'Aún no hay sesiones esta semana. Cada bloque de concentración que termines (o detengas tras al menos un minuto) aparecerá aquí.',
  month: 'Aún no hay sesiones este mes.',
  all: 'Aún no hay sesiones de estudio. Empieza una en el temporizador.',
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const clock = (date: Date) =>
  date.toLocaleTimeString('es', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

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
}

export const StudyLogModal: React.FC<StudyLogModalProps> = ({ isOpen, onClose, subjects }) => {
  const [toast, setToast] = useState<{
    id: number;
    text: string;
    action?: ToastAction;
  } | null>(null);
  const showToast = (text: string, action: ToastAction) => setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text, action }));
  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="Registro de estudio" maxWidth="lg">
        <StudyLogContent subjects={subjects} onToast={showToast} />
      </Modal>
      <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="compact" onClose={() => setToast(null)} />
    </>
  );
};

/** El contenido se monta al abrir el registro: «hoy» y el periodo salen de ese momento. */
const StudyLogContent: React.FC<{
  subjects: Subject[];
  onToast: (text: string, action: ToastAction) => void;
}> = ({ subjects, onToast }) => {
  const { sessions, deleteSession, restoreSession } = useStudyLog();
  const [period, setPeriod] = useState<LogPeriod>('week');
  const [subjectFilter, setSubjectFilter] = useState(ALL_SUBJECTS);
  const [now] = useState(() => new Date());

  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const from = periodStart(period, now)?.getTime() ?? null;
  const inPeriod: LoggedSession[] = sessions
    .map((session) => ({ session, start: new Date(session.startedAt) }))
    .filter((entry) => !Number.isNaN(entry.start.getTime()) && (from === null || entry.start.getTime() >= from));
  // Las materias que aparecen en el periodo, con sus minutos, para los chips del filtro
  const totals = new Map<string, number>();
  for (const { session } of inPeriod) totals.set(session.subjectId ?? NO_SUBJECT, (totals.get(session.subjectId ?? NO_SUBJECT) ?? 0) + session.minutes);
  const subjectTotals = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  // Si la materia filtrada se quedó sin sesiones (se borró la última), vuelve a «Todas»
  const filter = subjectFilter !== ALL_SUBJECTS && !totals.has(subjectFilter) ? ALL_SUBJECTS : subjectFilter;
  const shown = inPeriod.filter(({ session }) =>
    filter === ALL_SUBJECTS ? true : filter === NO_SUBJECT ? !session.subjectId : session.subjectId === filter,
  );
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
    setSubjectFilter(ALL_SUBJECTS);
  };
  const remove = (session: StudySession) => {
    void deleteSession(session.id).then(() =>
      onToast(`Sesión de ${formatStudyMinutes(session.minutes)} borrada del registro.`, {
        label: 'Deshacer',
        onClick: () => void restoreSession(session),
      }),
    );
  };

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
  const pillClass = (selected: boolean) =>
    `hit-44 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-13px font-bold transition-[background-color,transform] duration-150 active:scale-95 ${
      selected ? 'text-white' : 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)]'
    }`;

  return (
    <div
      className="space-y-3.5"
      // Dentro del registro, el «principal» es el malva del Estudio, como en la pestaña
      style={
        {
          '--color-md-primary': 'var(--study-accent)',
          '--color-md-on-primary': 'var(--study-on-accent)',
        } as React.CSSProperties
      }
    >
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

      {/* Resumen del periodo */}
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
        {byDay.length > 0 && (
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">
            Estudiaste {byDay.length} {byDay.length === 1 ? 'día' : 'días'} en este periodo.
          </p>
        )}
      </div>

      {/* Filtro por materia, con los minutos de cada una en el periodo */}
      {(subjectTotals.length > 1 || subjectTotals.some(([id]) => id === NO_SUBJECT)) && (
        <ScrollRow className="custom-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filtrar por materia">
          <button
            type="button"
            aria-pressed={filter === ALL_SUBJECTS}
            onClick={() => setSubjectFilter(ALL_SUBJECTS)}
            className={pillClass(filter === ALL_SUBJECTS)}
            style={filter === ALL_SUBJECTS ? { backgroundColor: 'var(--study-accent)' } : undefined}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            Todas
          </button>
          {subjectTotals.map(([id, minutes]) => {
            const subject = id === NO_SUBJECT ? undefined : subjectById.get(id);
            const color = subject?.color ?? 'var(--color-md-on-surface-variant)';
            const selected = filter === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSubjectFilter(selected ? ALL_SUBJECTS : id)}
                className={pillClass(selected)}
                style={selected ? { backgroundColor: color } : undefined}
              >
                {subject ? (
                  <SubjectBadge icon={subject.icon} color={subject.color} size="sm" />
                ) : (
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" style={selected ? undefined : { color }} />
                )}
                {subject?.name ?? 'Sin materia'} · {formatStudyMinutes(minutes)}
              </button>
            );
          })}
        </ScrollRow>
      )}

      {shown.length === 0 && (
        <p className="flex items-start gap-2.5 rounded-2xl bg-[var(--color-md-surface-container)] px-3.5 py-3 text-sm text-[var(--color-md-on-surface-variant)]">
          <History className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {PERIOD_EMPTY[period]}
        </p>
      )}

      {byDay.map((entries) => {
        const day = entries[0].start;
        const minutes = entries.reduce((sum, { session }) => sum + session.minutes, 0);
        return (
          <section key={toDateKey(day)} className="space-y-1.5" aria-label={dayTitle(day, now)}>
            <header className="flex items-center gap-2 rounded-2xl bg-[var(--color-md-surface-container)] px-3.5 py-2">
              <h3 className="min-w-0 flex-1 truncate text-sm font-black text-[var(--color-md-on-surface)]">{dayTitle(day, now)}</h3>
              <span className="shrink-0 text-xs font-bold text-[var(--color-md-on-surface-variant)]">
                {formatStudyMinutes(minutes)} · {formatSessions(entries.length)}
              </span>
            </header>
            <ul className="space-y-1.5">
              {entries.map(({ session, start }) => {
                const subject = session.subjectId ? subjectById.get(session.subjectId) : undefined;
                const accent = subject?.color ?? 'var(--study-accent)';
                const time = clock(start);
                return (
                  <li
                    key={session.id}
                    className="flex items-center gap-3 rounded-2xl border border-[var(--color-md-outline-variant)]/60 bg-[var(--color-md-card-bg)] py-2 pl-2.5 pr-1.5 soft:border-transparent"
                  >
                    {/* La hora de inicio, en una pastilla del color de la materia */}
                    <span
                      className="flex shrink-0 flex-col items-center rounded-xl px-2 py-1.5"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`,
                      }}
                    >
                      <Clock className="h-3.5 w-3.5" style={{ color: accent }} aria-hidden="true" />
                      <span className="text-13px font-black tabular-nums text-[var(--color-md-on-surface)]">{time}</span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-15px font-semibold text-[var(--color-md-on-surface)]">{subject?.name ?? 'Sin materia'}</p>
                      <p className="truncate text-xs text-[var(--color-md-on-surface-variant)]">Concentración</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[var(--study-accent)] px-2.5 py-1 text-xs font-black text-[var(--study-on-accent)]">
                      {formatStudyMinutes(session.minutes)}
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(session)}
                      aria-label={`Borrar del registro la sesión de las ${time} (${formatStudyMinutes(session.minutes)})`}
                      title="Borrar del registro"
                      className="hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-[background-color,color,transform] duration-150 hover:bg-[var(--color-md-error)]/10 hover:text-[var(--color-md-error)] active:scale-95"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
};
