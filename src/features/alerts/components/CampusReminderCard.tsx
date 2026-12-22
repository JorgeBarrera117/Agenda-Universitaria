import React from 'react';
import { Clock, GraduationCap, Link2 } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';

interface CampusReminderCardProps {
  state: 'noLink' | 'failing';
  /** «Lleva 3 días sin poder actualizarse.» */
  staleText: string;
  onFix: () => void;
  onLater: () => void;
}

/** Fijado en la campana cuando el campus no se actualiza solo: qué pasa, qué se pierde y cómo se arregla. */
export const CampusReminderCard: React.FC<CampusReminderCardProps> = ({ state, staleText, onFix, onLater }) => {
  const noLink = state === 'noLink';
  return (
    <section
      aria-label="Campus virtual"
      className="space-y-3 rounded-2xl bg-[var(--color-md-secondary-container)] p-3 text-[var(--color-md-on-secondary-container)] soft:rounded-3xl soft:p-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]"
        >
          <GraduationCap className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug">{noLink ? 'Tu campus no se actualiza solo' : 'No se pudo actualizar tu campus'}</p>
          <p className="mt-0.5 text-xs leading-snug">
            {noLink
              ? 'Falta el enlace del calendario, así que no te enterarás de lo nuevo que publiquen tus profesores. Se pega una sola vez.'
              : `${staleText} Comprueba tu internet; si sigue igual, copia otra vez el enlace desde tu campus.`}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="sm" icon={<Link2 className="h-4 w-4" aria-hidden="true" />} onClick={onFix}>
          {noLink ? 'Conectar' : 'Revisar'}
        </Button>
        <Button variant="secondary" size="sm" icon={<Clock className="h-4 w-4" aria-hidden="true" />} onClick={onLater}>
          Más tarde
        </Button>
      </div>
    </section>
  );
};
