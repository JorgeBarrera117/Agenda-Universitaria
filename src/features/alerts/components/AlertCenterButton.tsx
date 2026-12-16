import React, { useState } from 'react';
import { AlertTriangle, Bell, BellOff, CalendarClock, ChevronRight, Clock, Gift, Settings, Sun } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { M3Switch } from '../../settings/components/SettingsPrimitives';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import { useAlertCenter } from '../hooks/useAlertCenter';
import type { PendingItem, UpcomingAlert } from '../utils/alertCenter';

interface AlertCenterButtonProps {
  /** Abre la ficha de un evento de la agenda. */
  onOpenEvent: (eventId: string) => void;
  /** Lleva al Horario (avisos de clase y resumen del día). */
  onOpenSchedule: () => void;
  /** Abre Ajustes → Notificaciones. */
  onOpenNotificationSettings: () => void;
}

const KIND_ICON = { class: Clock, summary: Sun, agenda: CalendarClock } as const;

const ROW_CLASS =
  'flex w-full min-h-[52px] items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] active:bg-[var(--color-md-on-surface)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] cursor-pointer';

/**
 * Campana de la barra superior (ADR 044): abre el panel de avisos con lo que va a sonar en los
 * próximos 7 días, lo pendiente y el interruptor de las notificaciones.
 * - Punto: hay algo pendiente (vencida o cumpleaños) que no se vio.
 * - Tachada: las notificaciones están apagadas o el sistema no dio permiso.
 */
export const AlertCenterButton: React.FC<AlertCenterButtonProps> = ({ onOpenEvent, onOpenSchedule, onOpenNotificationSettings }) => {
  const [open, setOpen] = useState(false);
  const [denied, setDenied] = useState(false);
  const center = useAlertCenter(open);
  const muted = !center.notificationsEnabled || center.hasPermission === false;
  const Icon = muted ? BellOff : Bell;
  const showDot = center.unseen && !open;

  const label = `Avisos${muted ? ' (notificaciones apagadas)' : ''}${showDot ? ', hay algo pendiente' : ''}`;

  const openPanel = () => {
    center.markSeen();
    setDenied(false);
    setOpen(true);
  };
  const close = () => setOpen(false);
  const go = (action: () => void) => {
    setOpen(false);
    action();
  };

  const toggle = async (enabled: boolean) => {
    const result = await center.setNotificationsEnabled(enabled);
    setDenied(result === 'denied');
  };

  const openAlert = (alert: UpcomingAlert) => {
    if (alert.eventId) go(() => onOpenEvent(alert.eventId as string));
    else go(onOpenSchedule);
  };

  const total = center.groups.reduce((sum, group) => sum + group.alerts.length, 0);

  return (
    <>
      <button
        type="button"
        onClick={openPanel}
        title="Avisos"
        aria-label={label}
        aria-haspopup="dialog"
        className="hit-44 relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)] shadow-2xs transition-all duration-200 hover:bg-[var(--color-md-secondary-container)] active:scale-95 lg:h-11 lg:w-11 xl:h-12 xl:w-12"
      >
        <Icon className="h-4 w-4 text-[var(--color-md-on-surface-variant)] lg:h-5 lg:w-5" aria-hidden="true" />
        {showDot && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--color-md-surface-container-high)] bg-[#BA1A1A] dark:bg-[#FFB4AB]"
          />
        )}
      </button>

      <Modal isOpen={open} onClose={close} title="Avisos" maxWidth="md" dismissOnBackdrop>
        <div className="space-y-5">
          {/* Estado: interruptor general y por qué no llegarían */}
          <div className="rounded-2xl border border-[var(--color-md-outline-variant)] p-3">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[var(--color-md-on-surface)]">Notificaciones</p>
                <p className="text-xs text-[var(--color-md-on-surface-variant)]">
                  {center.notificationsEnabled ? 'Te avisa de clases y de la agenda.' : 'Apagadas: no sonará ningún aviso.'}
                </p>
              </div>
              <M3Switch checked={center.notificationsEnabled} onChange={(value) => void toggle(value)} label="Notificaciones" />
            </div>
            {center.notificationsEnabled && (center.hasPermission === false || denied) && (
              <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#FFDAD6] p-2.5 text-xs text-[#410002] dark:bg-[#93000A] dark:text-[#FFDAD6]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p>Este equipo no dio permiso para mostrar notificaciones, así que no te llegarán.</p>
                  <button
                    type="button"
                    onClick={() => void center.requestPermission().then((granted) => setDenied(!granted))}
                    className="mt-1.5 cursor-pointer font-semibold underline underline-offset-2"
                  >
                    Pedir permiso
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Pendiente */}
          {center.pending.length > 0 && (
            <section aria-labelledby="alerts-pending">
              <h3 id="alerts-pending" className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">
                Pendiente
              </h3>
              <ul>
                {center.pending.map((item) => (
                  <li key={item.id}>
                    <PendingRow item={item} onOpen={() => go(() => onOpenEvent(item.eventId))} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Lo que viene */}
          <section aria-labelledby="alerts-upcoming">
            <h3 id="alerts-upcoming" className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">
              Lo que viene
            </h3>
            {!center.notificationsEnabled ? (
              <p className="px-1 py-2 text-sm text-[var(--color-md-on-surface-variant)]">Activa las notificaciones para ver lo que te avisará.</p>
            ) : total === 0 ? (
              <p className="px-1 py-2 text-sm text-[var(--color-md-on-surface-variant)]">No hay avisos en los próximos 7 días.</p>
            ) : (
              <div className="space-y-3">
                {center.groups.map((group) => (
                  <div key={group.dateKey}>
                    <p className="px-1 pb-0.5 text-sm font-semibold text-[var(--color-md-on-surface)]">{group.label}</p>
                    <ul>
                      {group.alerts.map((alert) => (
                        <li key={alert.id}>
                          <AlertRow alert={alert} timeFormat={center.timeFormat} onOpen={() => openAlert(alert)} />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

          <button type="button" onClick={() => go(onOpenNotificationSettings)} className={`${ROW_CLASS} border border-[var(--color-md-outline-variant)]`}>
            <Settings className="h-5 w-5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
            <span className="min-w-0 flex-1 text-sm font-semibold text-[var(--color-md-on-surface)]">Ajustes de notificaciones</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
          </button>
        </div>
      </Modal>
    </>
  );
};

const AlertRow: React.FC<{ alert: UpcomingAlert; timeFormat: Parameters<typeof formatClockTime>[1]; onOpen: () => void }> = ({ alert, timeFormat, onOpen }) => {
  const Icon = KIND_ICON[alert.kind];
  const time = `${String(alert.at.getHours()).padStart(2, '0')}:${String(alert.at.getMinutes()).padStart(2, '0')}`;
  return (
    <button type="button" onClick={onOpen} className={ROW_CLASS}>
      <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-[var(--color-md-on-surface-variant)]">{formatClockTime(time, timeFormat)}</span>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]"
        style={alert.subject?.color ? { backgroundColor: `${alert.subject.color}26`, color: alert.subject.color } : undefined}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[var(--color-md-on-surface)]">{alert.title}</span>
        <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">{alert.body}</span>
      </span>
    </button>
  );
};

const PendingRow: React.FC<{ item: PendingItem; onOpen: () => void }> = ({ item, onOpen }) => {
  const birthday = item.kind === 'birthday';
  const Icon = birthday ? Gift : AlertTriangle;
  return (
    <button type="button" onClick={onOpen} className={ROW_CLASS}>
      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
          birthday
            ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'bg-[#FFDAD6] text-[#410002] dark:bg-[#93000A] dark:text-[#FFDAD6]'
        }`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[var(--color-md-on-surface)]">{item.title}</span>
        <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">{birthday ? 'Cumpleaños: es hoy' : item.detail}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
    </button>
  );
};
