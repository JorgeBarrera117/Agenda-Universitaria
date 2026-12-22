import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, BellOff, ChevronRight, Settings } from 'lucide-react';
import { M3Switch } from '../../settings/components/SettingsPrimitives';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { useAlertCenter } from '../hooks/useAlertCenter';
import { alertTarget, type AlertTarget } from '../utils/alertCenter';
import { UpdateAlertCard } from './UpdateAlertCard';
import { AlertRow, CampusNewsRow, PendingRow, PermissionWarning } from './AlertRows';

interface AlertCenterButtonProps {
  /** Teléfono: abre la pantalla «Avisos». */
  onOpenScreen: () => void;
  /** Lleva a lo que se tocó: la ficha del evento, la de la materia o el Horario. */
  onOpenTarget: (target: AlertTarget) => void;
  /** Abre Ajustes → Notificaciones. */
  onOpenNotificationSettings: () => void;
}

const ICON_BUTTON =
  'hit-44 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.08] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)]';

/** En PC (desde 768 px, con las pestañas arriba) los avisos se abren como menú bajo la campana. */
const DESKTOP_QUERY = '(min-width: 768px)';

/**
 * Campana de la barra superior (ADR 044).
 * - PC: menú desplegable bajo la campana, como el de notificaciones de una red social.
 * - Teléfono: pantalla «Avisos» (AlertCenterView), como una subvista de Ajustes.
 * Tocar un aviso abre directamente su ficha. Punto: hay algo pendiente sin ver.
 * Tachada: las notificaciones están apagadas o sin permiso.
 */
export const AlertCenterButton: React.FC<AlertCenterButtonProps> = ({ onOpenScreen, onOpenTarget, onOpenNotificationSettings }) => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [open, setOpen] = useState(false);
  const center = useAlertCenter(open);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const muted = !center.notificationsEnabled || center.hasPermission === false;
  const Icon = muted ? BellOff : Bell;
  const showDot = center.unseen && !open;
  const label = `Avisos${muted ? ' (notificaciones apagadas)' : ''}${showDot ? ', hay algo pendiente' : ''}`;

  const close = useCallback(() => setOpen(false), []);
  useBackButton(close, BACK_PRIORITY.MODAL, open);

  const onClick = () => {
    if (open) {
      close();
      return;
    }
    center.markSeen();
    if (isDesktop) setOpen(true);
    else onOpenScreen();
  };
  const go = (action: () => void) => {
    close();
    action();
  };

  return (
    <div className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={onClick}
        title="Avisos"
        aria-label={label}
        aria-haspopup={isDesktop ? 'dialog' : undefined}
        aria-expanded={isDesktop ? open : undefined}
        className={`hit-44 relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-2xs transition-all duration-200 active:scale-95 lg:h-11 lg:w-11 xl:h-12 xl:w-12 ${
          open
            ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-secondary-container)]'
        }`}
      >
        <Icon className="h-4 w-4 lg:h-5 lg:w-5" aria-hidden="true" />
        {showDot && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--color-md-surface-container-high)] bg-[var(--color-md-badge)]"
          />
        )}
      </button>

      {open && isDesktop && (
        <DesktopMenu
          anchorRef={buttonRef}
          center={center}
          onClose={close}
          onOpenTarget={(target) => go(() => onOpenTarget(target))}
          onOpenSettings={() => go(onOpenNotificationSettings)}
        />
      )}
    </div>
  );
};

/** Menú bajo la campana (PC). Se cierra con Escape, al tocar fuera o al volver a tocar la campana. */
const DesktopMenu: React.FC<{
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  center: ReturnType<typeof useAlertCenter>;
  onClose: () => void;
  onOpenTarget: (target: AlertTarget) => void;
  onOpenSettings: () => void;
}> = ({ anchorRef, center, onClose, onOpenTarget, onOpenSettings }) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [denied, setDenied] = useState(false);
  // Va en un portal: dentro de la barra superior heredaría sus colores (texto claro para su fondo
  // oscuro) y la tarjeta se vería deslavada. Se coloca bajo la campana, alineado a su borde derecho.
  const [place, setPlace] = useState<{ top: number; right: number } | null>(null);
  useLayoutEffect(() => {
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (rect) setPlace({ top: rect.bottom + 8, right: Math.max(8, window.innerWidth - rect.right) });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update);
    };
  }, [anchorRef]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onClose();
      anchorRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [anchorRef, onClose]);

  const total = center.groups.reduce((sum, group) => sum + group.alerts.length, 0);
  const toggle = async (enabled: boolean) => setDenied((await center.setNotificationsEnabled(enabled)) === 'denied');
  const sectionTitle = 'mb-1 px-2 text-xs font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]';

  // El foco entra al menú en cuanto aparece (ya colocado)
  const placed = place !== null;
  useEffect(() => {
    if (placed) panelRef.current?.focus({ preventScroll: true });
  }, [placed]);

  if (!place) return null;
  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Avisos"
      tabIndex={-1}
      style={{ top: place.top, right: place.right }}
      className="m3-menu-enter md-card fixed z-50 flex max-h-[min(78vh,680px)] w-[400px] max-w-[calc(100vw-2rem)] origin-top-right flex-col overflow-hidden rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] text-[var(--color-md-on-surface)] shadow-[0_2px_6px_rgb(0_0_0/0.08),0_18px_48px_-12px_rgb(0_0_0/0.35)] focus:outline-none"
    >
      <div className="flex items-center gap-2 px-4 pb-2 pt-3.5">
        <h2 className="min-w-0 flex-1 text-lg font-bold">Avisos</h2>
        <M3Switch checked={center.notificationsEnabled} onChange={(value) => void toggle(value)} label="Notificaciones" />
        <button type="button" onClick={onOpenSettings} aria-label="Ajustes de notificaciones" title="Ajustes de notificaciones" className={ICON_BUTTON}>
          <Settings className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-2 pb-3">
        {center.update && <UpdateAlertCard info={center.update} />}

        {center.notificationsEnabled && (center.hasPermission === false || denied) && (
          <div className="px-2">
            <PermissionWarning onRequest={() => void center.requestPermission().then((granted) => setDenied(!granted))} />
          </div>
        )}

        {center.pending.length > 0 && (
          <section aria-label="Pendiente">
            <h3 className={sectionTitle}>Pendiente</h3>
            <ul>
              {center.pending.map((item) => (
                <li key={item.id}>
                  <PendingRow item={item} onOpen={() => onOpenTarget({ kind: 'event', id: item.eventId })} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {center.campusUnread > 0 && (
          <section aria-label="Del campus">
            <h3 className={sectionTitle}>Del campus</h3>
            <CampusNewsRow count={center.campusUnread} onOpen={() => onOpenTarget({ kind: 'campus' })} />
          </section>
        )}

        <section aria-label="Lo que viene">
          {!center.notificationsEnabled ? (
            <p className="px-2 py-2 text-sm text-[var(--color-md-on-surface-variant)]">Notificaciones apagadas: actívalas para ver lo que te avisará.</p>
          ) : total === 0 ? (
            <p className="px-2 py-2 text-sm text-[var(--color-md-on-surface-variant)]">No hay avisos en los próximos 7 días.</p>
          ) : (
            <div className="space-y-3">
              {center.groups.map((group) => (
                <div key={group.dateKey}>
                  <h3 className={sectionTitle}>{group.label}</h3>
                  <ul>
                    {group.alerts.map((alert) => (
                      <li key={alert.id}>
                        <AlertRow alert={alert} timeFormat={center.timeFormat} onOpen={() => onOpenTarget(alertTarget(alert))} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        <button
          type="button"
          onClick={onOpenSettings}
          className="flex w-full cursor-pointer items-center gap-2 rounded-2xl px-3 py-2.5 text-left text-sm font-semibold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-on-surface)]/[0.06]"
        >
          <span className="min-w-0 flex-1">Ajustes de notificaciones</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>,
    document.body
  );
};
