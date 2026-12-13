import React from 'react';
import type { Subject } from '../../subjects/types';
import { AGENDA_TYPE_LABEL, type AgendaEvent } from '../types';
import { AgendaTypeIcon } from './AgendaTypeIcon';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';

interface AgendaKickerProps {
  event: AgendaEvent;
  subject?: Subject;
  /** Clases del ícono pequeño del tipo (p. ej. para ocultarlo donde ya se ve el grande). */
  typeIconClassName?: string;
  /**
   * Color del evento: con él, el renglón va como píldora tonal de ese color (tarjetas de la Agenda,
   * ADR 039); sin él, texto suelto en gris (franja de próximos).
   */
  chipColor?: string;
}

/** Renglón de arriba de un evento: el ícono del tipo, el tipo y la materia con su insignia. */
export const AgendaKicker: React.FC<AgendaKickerProps> = ({ event, subject, typeIconClassName = 'shrink-0', chipColor }) => (
  <p
    className={`flex min-w-0 items-center gap-1 text-11px font-bold ${
      chipColor ? 'agenda-chip w-fit max-w-full rounded-full py-0.5 pl-1.5 pr-2.5' : 'uppercase tracking-wide text-[var(--color-md-on-surface-variant)]'
    }`}
    style={chipColor ? ({ '--area': chipColor } as React.CSSProperties) : undefined}
  >
    {/* El ícono del tipo, el mismo del filtro */}
    <span className={typeIconClassName} aria-hidden="true">
      <AgendaTypeIcon type={event.type} className="h-3.5 w-3.5" />
    </span>
    <span className="shrink-0 uppercase tracking-wide">{AGENDA_TYPE_LABEL[event.type]} ·</span>
    {/* La materia con su ícono sobre su color, como en Materias */}
    {event.type !== 'holiday' && subject && <SubjectBadge icon={subject.icon} color={subject.color} size="xs" className="shrink-0" />}
    <span className="truncate">{event.type === 'holiday' ? 'Sin avisos de clase' : subject?.name ?? 'Personal'}</span>
  </p>
);
