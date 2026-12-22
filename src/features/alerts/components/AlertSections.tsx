import React, { useState } from 'react';
import { BellRing, CalendarCheck, CalendarClock, ChevronDown, Settings2 } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import type { useAlertCenter } from '../hooks/useAlertCenter';
import { alertTarget, splitDays, type AlertDayGroup, type AlertTarget } from '../utils/alertCenter';
import { AlertRow, PendingRow } from './AlertRows';

/**
 * Las listas del panel, iguales en el menú de PC y en la pantalla del teléfono: solo cambia el marco
 * que las rodea (ley de similitud).
 */
type Center = ReturnType<typeof useAlertCenter>;

const MORE_CLASS =
  'flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-3 text-13px font-bold text-[var(--color-md-primary)] transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)]';

const MoreButton: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className={MORE_CLASS}>
    {children}
    <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
  </button>
);

/** Pendientes que se ven sin pedir más: una lista larga de vencidas no puede tapar lo que viene. */
const PENDING_AT_FIRST = 3;

export const PendingList: React.FC<{ center: Center; onOpenTarget: (target: AlertTarget) => void }> = ({ center, onOpenTarget }) => {
  const [showAll, setShowAll] = useState(false);
  const hidden = center.pending.length - PENDING_AT_FIRST;
  // Uno solo de más no se esconde: el botón ocuparía lo mismo que la fila
  const cut = !showAll && hidden > 1;
  return (
    <>
      <ul>
        {(cut ? center.pending.slice(0, PENDING_AT_FIRST) : center.pending).map((item) => (
          <li key={item.id}>
            <PendingRow item={item} onOpen={() => onOpenTarget({ kind: 'event', id: item.eventId })} onComplete={center.completeEvent} onPostpone={center.postponeEvent} />
          </li>
        ))}
      </ul>
      {cut && <MoreButton onClick={() => setShowAll(true)}>Ver las otras {hidden}</MoreButton>}
    </>
  );
};

/** Lo que falta para que haya avisos, con el botón que lo resuelve. */
const UpcomingEmpty: React.FC<{ center: Center; onOpenTarget: (target: AlertTarget) => void; onOpenSettings: () => void }> = ({ center, onOpenTarget, onOpenSettings }) => {
  if (center.isLoading) return null;
  const { settings } = center;
  const noMoments = !settings.notify15MinBefore && !settings.notifyAtClassStart && !settings.dailySummaryEnabled;
  const text = !center.hasContent
    ? 'Agrega tus clases o una actividad y aquí verás cuándo te avisará.'
    : noMoments
      ? 'Los avisos de clase están desmarcados. Elige cuándo quieres que te avise.'
      : 'Nada que avisar en los próximos 7 días.';
  return (
    <div className="space-y-3 px-2 py-1">
      <p className="text-sm text-[var(--color-md-on-surface-variant)]">{text}</p>
      {!center.hasContent ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<CalendarClock className="h-4 w-4" aria-hidden="true" />} onClick={() => onOpenTarget({ kind: 'schedule' })}>
            Ir al Horario
          </Button>
          <Button variant="secondary" size="sm" icon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />} onClick={() => onOpenTarget({ kind: 'agenda' })}>
            Ir a la Agenda
          </Button>
        </div>
      ) : noMoments ? (
        <Button variant="secondary" size="sm" icon={<Settings2 className="h-4 w-4" aria-hidden="true" />} onClick={onOpenSettings}>
          Elegir cuándo
        </Button>
      ) : null}
    </div>
  );
};

interface UpcomingDaysProps {
  center: Center;
  onOpenTarget: (target: AlertTarget) => void;
  onOpenSettings: () => void;
  /** El marco de cada día: un título en el menú, un bloque en el teléfono. */
  renderDay: (group: AlertDayGroup, rows: React.ReactNode) => React.ReactNode;
}

/** «Lo que viene», por día: primero los dos más cercanos y el resto con un botón (Hick y Pareto). */
export const UpcomingDays: React.FC<UpcomingDaysProps> = ({ center, onOpenTarget, onOpenSettings, renderDay }) => {
  const [showAll, setShowAll] = useState(false);
  const total = center.groups.reduce((sum, group) => sum + group.alerts.length, 0);

  if (!center.notificationsEnabled)
    return (
      <div className="space-y-3 px-2 py-1">
        <p className="text-sm text-[var(--color-md-on-surface-variant)]">
          {total > 0
            ? `Con las notificaciones apagadas no te ${total === 1 ? 'llegará 1 aviso' : `llegarán ${total} avisos`} de los próximos 7 días.`
            : 'Las notificaciones están apagadas: no te avisará de nada.'}
        </p>
        <Button variant="primary" size="sm" icon={<BellRing className="h-4 w-4" aria-hidden="true" />} onClick={() => void center.setNotificationsEnabled(true)}>
          Encender notificaciones
        </Button>
      </div>
    );
  if (total === 0) return <UpcomingEmpty center={center} onOpenTarget={onOpenTarget} onOpenSettings={onOpenSettings} />;

  const { first, rest } = splitDays(center.groups);
  return (
    <div className="space-y-2.5">
      {(showAll ? center.groups : first).map((group) => (
        <React.Fragment key={group.dateKey}>
          {renderDay(
            group,
            <ul>
              {group.alerts.map((alert) => (
                <li key={alert.id}>
                  <AlertRow alert={alert} settings={center.settings} todayKey={center.todayKey} onOpen={() => onOpenTarget(alertTarget(alert))} />
                </li>
              ))}
            </ul>
          )}
        </React.Fragment>
      ))}
      {!showAll && rest.length > 0 && (
        <MoreButton onClick={() => setShowAll(true)}>
          Ver {rest.length} días más · {rest.reduce((sum, group) => sum + group.alerts.length, 0)} avisos
        </MoreButton>
      )}
    </div>
  );
};
