import React from 'react';
import { Clock, FilePlus2, FolderOpen, Laptop, MapPin, UserRound, Video } from 'lucide-react';
import { Button, Card } from '../../../shared/components/atoms';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { areaVars } from '../../../shared/components/floatingStyles';
import { ABOVE_STRETCHED_CLASS, STRETCHED_CARD_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { ClassProgressBar } from './ClassProgressBar';
import { ClassStateTag } from './ClassCardParts';
import { NOW_CARD_CLASS, NOW_CARD_STYLE, classMenuItems, type ClassCardActions, type ClassCardInfo } from './classCard';

const DETAIL_ICON = 'h-3.5 w-3.5 shrink-0 opacity-70';

/** Tarjeta de una clase en la vista Día: los mismos datos que en Semana, más el código y las acciones a la vista. */
export const DayClassCard: React.FC<{ info: ClassCardInfo; actions: ClassCardActions }> = ({ info, actions }) => {
  const formatter = useTimeFormatter();
  const { slot, subject, professor, isVirtual, place, meeting, state, progress } = info;
  const { onOpenSubject, onTakeNote } = actions;
  const name = subject?.name || 'Materia';
  const range = formatter.range(slot.startTime, slot.endTime);

  return (
    <Card
      padding="compact"
      tint={state === 'now' ? undefined : subject?.color}
      interactive
      style={state === 'now' ? NOW_CARD_STYLE : undefined}
      className={`content-auto flex flex-col gap-2.5 ${state === 'now' ? NOW_CARD_CLASS : ''}`}
    >
      <div className="flex items-start gap-3">
        <SubjectBadge icon={subject?.icon} color={subject?.color} size="lg" />
        <div className="min-w-0 flex-1">
          <h4 className="line-clamp-2 text-sm font-extrabold leading-tight text-[var(--color-md-on-surface)] sm:text-base">
            {onOpenSubject ? (
              <button type="button" onClick={() => onOpenSubject(slot.subjectId)} className={STRETCHED_CARD_BUTTON_CLASS}>
                {name}
                <span className="sr-only"> · ver ficha de la materia</span>
              </button>
            ) : (
              name
            )}
          </h4>
          {/* Código como texto; la única cápsula es el estado */}
          {(subject?.code || (state && state !== 'off')) && (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              {subject?.code && (
                <span className="text-11px font-medium text-[var(--color-md-on-surface-variant)]">
                  <span className="sr-only">Código: </span>
                  {subject.code}
                </span>
              )}
              {/* «Día libre» ya lo dice la franja del día, una vez para todas sus clases */}
              {state !== 'off' && <ClassStateTag state={state} />}
            </div>
          )}
        </div>
        <M3KebabMenu
          title={name}
          subtitle={range}
          accent={subject?.color}
          className={ABOVE_STRETCHED_CLASS}
          ariaLabel={`Opciones de ${name}`}
          items={classMenuItems(info, actions, false)}
        />
      </div>

      {/* Datos de la clase: texto limpio con íconos sutiles (no parecen botones) */}
      <ul className="space-y-1 text-xs text-[var(--color-md-on-surface-variant)]">
        <li className="flex items-center gap-1.5">
          <Clock className={DETAIL_ICON} aria-hidden="true" />
          <span className="font-semibold tabular-nums text-[var(--color-md-on-surface)]">{range}</span>
        </li>
        {place && (
          <li className="flex min-w-0 items-center gap-1.5">
            {isVirtual ? <Laptop className={DETAIL_ICON} aria-hidden="true" /> : <MapPin className={DETAIL_ICON} aria-hidden="true" />}
            {!isVirtual && <span className="sr-only">Aula: </span>}
            <span className="truncate">{place}</span>
          </li>
        )}
        {professor && (
          <li className="flex min-w-0 items-center gap-1.5">
            <UserRound className={DETAIL_ICON} aria-hidden="true" />
            <span className="sr-only">Docente: </span>
            <span className="truncate">{professor.name}</span>
          </li>
        )}
      </ul>

      {progress && <ClassProgressBar percent={progress.progressPercent} minutesRemaining={progress.minutesRemaining} />}

      {/* Pie: solo los botones reales, en la zona del pulgar */}
      {(onTakeNote || meeting || subject) && (
        <div className="mt-auto space-y-2 border-t border-[var(--color-md-outline-variant)] pt-2.5">
          {/* Clase virtual con enlace: unirse es lo principal, a todo el ancho y arriba. Lleno solo cuando toca */}
          {meeting && (
            <Button
              variant={state === 'now' ? 'primary' : 'outline'}
              size="xs"
              onClick={() => actions.onJoin(meeting)}
              aria-label={`${meeting.label}: ${name}`}
              icon={<Video className="h-4 w-4" />}
              className={`${ABOVE_STRETCHED_CLASS} min-h-10 w-full whitespace-nowrap`}
            >
              {meeting.label}
            </Button>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {subject && (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => actions.onOpenFiles(subject)}
                aria-label={`Ver archivos de ${name}`}
                icon={<FolderOpen className="h-4 w-4" />}
                style={areaVars('documents')}
                className={`${ABOVE_STRETCHED_CLASS} area-text min-h-10 shrink-0 whitespace-nowrap`}
              >
                Archivos
              </Button>
            )}
            {onTakeNote && (
              <Button
                variant="secondary"
                size="xs"
                onClick={() => onTakeNote(slot.subjectId)}
                aria-label={`Tomar apunte de ${name}`}
                icon={<FilePlus2 className="h-4 w-4" />}
                style={areaVars('notes')}
                className={`${ABOVE_STRETCHED_CLASS} area-tonal min-h-10 shrink-0 whitespace-nowrap`}
              >
                Tomar apunte
              </Button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
};
