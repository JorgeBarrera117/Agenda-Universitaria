import React from 'react';
import { Building2, Clock, Laptop, UserRound } from 'lucide-react';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import {
  ABOVE_STRETCHED_CLASS,
  CARD_INTERACTIVE_CLASS,
  CARD_SURFACE_CLASS,
  STRETCHED_CARD_BUTTON_CLASS,
} from '../../../shared/styles/surfaces';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { ClassProgressBar } from './ClassProgressBar';
import { ClassStateTag } from './ClassCardParts';
import { NOW_CARD_CLASS, NOW_CARD_STYLE, classMenuItems, type ClassCardActions, type ClassCardInfo } from './classCard';

/**
 * Tarjeta de una clase en la columna de su día (vista Semana): ícono y menú arriba; debajo, a todo el
 * ancho, nombre, hora, aula y docente. Tocarla abre la ficha de la materia; las acciones van en el ⋮.
 */
export const WeekClassCard: React.FC<{ info: ClassCardInfo; actions: ClassCardActions }> = ({ info, actions }) => {
  const formatter = useTimeFormatter();
  const { slot, subject, professor, isVirtual, place, state, progress } = info;
  const { onOpenSubject } = actions;
  const name = subject?.name || 'Materia';
  const range = formatter.range(slot.startTime, slot.endTime);

  return (
    <article
      data-context-host
      style={state === 'now' ? NOW_CARD_STYLE : ({ '--card-tint': subject?.color } as React.CSSProperties)}
      className={`${CARD_SURFACE_CLASS} ${CARD_INTERACTIVE_CLASS} content-auto group overflow-hidden p-2.5 pr-1 ${
        state === 'now' ? NOW_CARD_CLASS : 'card-tinted'
      }`}
    >
      <div className="flex items-center gap-2">
        <SubjectBadge icon={subject?.icon} color={subject?.color} size="md" />
        <span className="min-w-0 flex-1">
          {/* «Día libre» lo dice el encabezado de la columna, una vez para todas sus clases */}
          {state !== 'off' && <ClassStateTag state={state} />}
        </span>
        <M3KebabMenu
          title={name}
          subtitle={range}
          accent={subject?.color}
          className={ABOVE_STRETCHED_CLASS}
          ariaLabel={`Opciones de ${name}`}
          items={classMenuItems(info, actions, true)}
        />
      </div>

      <h4 className="mt-1.5 line-clamp-2 pr-1.5 text-15px font-medium leading-snug text-[var(--color-md-on-surface)] [overflow-wrap:anywhere] soft:font-bold">
        {onOpenSubject ? (
          <button type="button" onClick={() => onOpenSubject(slot.subjectId)} className={STRETCHED_CARD_BUTTON_CLASS}>
            {name}
            <span className="sr-only"> · ver ficha de la materia</span>
          </button>
        ) : (
          name
        )}
      </h4>

      <div className="mt-1.5 space-y-1 pr-2">
        <p className="flex items-center gap-1.5 text-14px font-medium tabular-nums text-[var(--color-md-on-surface)]">
          <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
          {range}
        </p>
        {/* Con Suave, el aula es una etiqueta en píldora (ADR 021) */}
        <p className="flex min-w-0 items-center gap-1.5 text-14px text-[var(--color-md-on-surface-variant)] soft:w-fit soft:max-w-full soft:rounded-full soft:bg-[var(--color-md-on-surface)]/[0.06] soft:px-2 soft:py-0.5 soft:text-[var(--color-md-on-surface)]">
          {isVirtual ? <Laptop className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          <span className="truncate">{(isVirtual ? place : slot.classroom) || 'Sin aula'}</span>
        </p>
        {professor && (
          <p className="flex min-w-0 items-center gap-1.5 text-13px text-[var(--color-md-on-surface-variant)]">
            <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{professor.name}</span>
          </p>
        )}
        {progress && (
          <div className="pt-1">
            <ClassProgressBar percent={progress.progressPercent} minutesRemaining={progress.minutesRemaining} />
          </div>
        )}
      </div>
    </article>
  );
};
