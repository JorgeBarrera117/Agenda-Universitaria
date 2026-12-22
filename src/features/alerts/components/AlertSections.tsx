import React, { useState } from 'react';
import { BellRing, CalendarCheck, CalendarClock, ChevronDown, Settings2, Sunrise } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { longDayLabel, relativeDayLabel } from '../../agenda/utils/agendaDates';
import { BrowserAlertsNote, NotificationPermissionNotice } from '../../settings/components/NotificationPermissionNotice';
import type { useAlertCenter } from '../hooks/useAlertCenter';
import type { AlertTarget } from '../utils/alertCenter';
import type { InboxRow } from '../utils/alertLog';
import { InboxRowView, PendingRow } from './AlertRows';
import { CampusReminderCard } from './CampusReminderCard';
import { UpdateAlertCard } from './UpdateAlertCard';

/**
 * Las dos listas de la campana (ADR 054), iguales en el menú de PC y en la pantalla del teléfono: solo
 * cambia el marco que las rodea (ley de similitud).
 */
type Center = ReturnType<typeof useAlertCenter>;

interface AlertListProps {
  center: Center;
  onOpenTarget: (target: AlertTarget) => void;
  onOpenSettings: () => void;
}

const TITLE_CLASS = 'mb-0.5 px-2.5 text-xs font-bold text-[var(--color-md-on-surface-variant)]';

const MORE_CLASS =
  'flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-3 text-13px font-bold text-[var(--color-md-primary)] transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)]';

const MoreButton: React.FC<{ onClick: () => void; children: React.ReactNode }> = ({ onClick, children }) => (
  <button type="button" onClick={onClick} className={MORE_CLASS}>
    {children}
    <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
  </button>
);

const Rows: React.FC<{ rows: readonly InboxRow[]; center: Center; onOpenTarget: (target: AlertTarget) => void; markNew?: boolean }> = ({ rows, center, onOpenTarget, markNew = false }) => (
  <ul>
    {rows.map((row) => (
      // Lo que llega con la campana abierta entra con una animación corta, sin mover lo que se está leyendo
      <li key={`${row.id}:${row.at.getTime()}`} className="m3-view-enter">
        <InboxRowView row={row} settings={center.settings} todayKey={center.todayKey} isNew={markNew && center.isNew(row)} onOpen={() => onOpenTarget(center.openRow(row))} />
      </li>
    ))}
  </ul>
);

/** Pendientes que se ven sin pedir más: una lista larga de vencidas no puede tapar lo que llega. */
const PENDING_AT_FIRST = 3;

const PendingList: React.FC<{ center: Center; onOpenTarget: (target: AlertTarget) => void }> = ({ center, onOpenTarget }) => {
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

/** Hoy todavía no llega nada: cuándo será el próximo o qué falta para que haya avisos. */
const TodayEmpty: React.FC<AlertListProps> = ({ center, onOpenTarget, onOpenSettings }) => {
  const { settings } = center;
  const noMoments = !settings.notify15MinBefore && !settings.notifyAtClassStart && !settings.dailySummaryEnabled;
  if (!center.hasContent)
    return (
      <div className="space-y-3 px-2.5 py-1">
        <p className="text-sm text-[var(--color-md-on-surface-variant)]">Agrega tus clases o una actividad y aquí llegarán sus avisos.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" icon={<CalendarClock className="h-4 w-4" aria-hidden="true" />} onClick={() => onOpenTarget({ kind: 'schedule' })}>
            Ir al Horario
          </Button>
          <Button variant="secondary" size="sm" icon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />} onClick={() => onOpenTarget({ kind: 'agenda' })}>
            Ir a la Agenda
          </Button>
        </div>
      </div>
    );
  if (noMoments && !center.hasUpcoming)
    return (
      <div className="space-y-3 px-2.5 py-1">
        <p className="text-sm text-[var(--color-md-on-surface-variant)]">Los avisos de clase están desmarcados. Elige cuándo quieres que te avise.</p>
        <Button variant="secondary" size="sm" icon={<Settings2 className="h-4 w-4" aria-hidden="true" />} onClick={onOpenSettings}>
          Elegir cuándo
        </Button>
      </div>
    );
  return <p className="px-2.5 py-1 text-sm text-[var(--color-md-on-surface-variant)]">Hoy no ha llegado ningún aviso. Aparecerán aquí a su hora.</p>;
};

/** «Avisos»: lo que llegó hoy, lo último primero, y lo que sigue pendiente. */
export const TodayAlerts: React.FC<AlertListProps> = (props) => {
  const { center, onOpenTarget } = props;
  const { status } = center.permission;
  const rows = center.inbox.today;
  const hasSummary = rows.some((row) => row.type === 'alert' && row.alert.kind === 'summary');
  return (
    <div className="space-y-4">
      {center.update && <UpdateAlertCard info={center.update} />}
      {center.campus && <CampusReminderCard {...center.campus} onFix={() => onOpenTarget({ kind: 'campusLink' })} onLater={center.hideCampusReminder} />}

      {!center.notificationsEnabled ? (
        <div className="space-y-3 px-2.5 py-1">
          <p className="text-sm text-[var(--color-md-on-surface-variant)]">Las notificaciones están apagadas: aquí no llegará nada nuevo.</p>
          <Button variant="primary" size="sm" icon={<BellRing className="h-4 w-4" aria-hidden="true" />} onClick={() => void center.setNotificationsEnabled(true)}>
            Encender notificaciones
          </Button>
        </div>
      ) : status !== null && status !== 'granted' ? (
        <div className="px-2">
          <NotificationPermissionNotice status={status} onRequest={() => void center.permission.request()} onOpenSettings={center.permission.openSettings} />
        </div>
      ) : null}

      {center.pending.length > 0 && (
        <section aria-label="Pendiente">
          <h3 className={TITLE_CLASS}>Pendiente</h3>
          <PendingList center={center} onOpenTarget={onOpenTarget} />
        </section>
      )}

      {!center.isLoading && (rows.length > 0 || center.notificationsEnabled) && (
        <section aria-label="Hoy">
          {(rows.length > 0 || center.pending.length > 0) && <h3 className={TITLE_CLASS}>Hoy</h3>}
          {rows.length > 0 ? <Rows rows={rows} center={center} onOpenTarget={onOpenTarget} markNew /> : <TodayEmpty {...props} />}
        </section>
      )}

      {/* El resumen se puede leer en cualquier momento, no solo cuando llega su aviso */}
      {!center.isLoading && center.hasContent && !hasSummary && (
        <div className="px-2">
          <Button variant="secondary" size="sm" icon={<Sunrise className="h-4 w-4" aria-hidden="true" />} onClick={() => onOpenTarget({ kind: 'summary', dateKey: center.todayKey })}>
            Ver el resumen de hoy
          </Button>
        </div>
      )}

      {center.notificationsEnabled && status === 'granted' && !center.canSchedule && (
        <div className="px-2">
          <BrowserAlertsNote />
        </div>
      )}
    </div>
  );
};

/** Días del historial que se ven sin pedir más. */
const DAYS_AT_FIRST = 3;

/** «Historial»: los avisos de los días anteriores, del más reciente al más viejo. */
export const AlertHistory: React.FC<Pick<AlertListProps, 'center' | 'onOpenTarget'>> = ({ center, onOpenTarget }) => {
  const [showAll, setShowAll] = useState(false);
  const { history } = center.inbox;
  if (center.isLoading) return null;
  if (history.length === 0)
    return <p className="px-2.5 py-1 text-sm text-[var(--color-md-on-surface-variant)]">Aún no hay avisos de otros días. Los de hoy pasarán aquí mañana y se guardan 30 días.</p>;
  const hidden = history.length - DAYS_AT_FIRST;
  const cut = !showAll && hidden > 1;
  return (
    <div className="space-y-4">
      {(cut ? history.slice(0, DAYS_AT_FIRST) : history).map((day) => (
        <section key={day.dateKey} aria-label={longDayLabel(day.dateKey)}>
          <h3 className={TITLE_CLASS}>{relativeDayLabel(day.dateKey, center.todayKey) === 'Ayer' ? 'Ayer' : longDayLabel(day.dateKey)}</h3>
          <Rows rows={day.rows} center={center} onOpenTarget={onOpenTarget} />
        </section>
      ))}
      {cut && <MoreButton onClick={() => setShowAll(true)}>Ver {hidden} días más</MoreButton>}
    </div>
  );
};
