import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ArrowLeft, Bell, BellOff, CalendarClock, ChevronRight, Clock, Gift, Settings, Sun } from 'lucide-react';
import { M3Switch } from '../../settings/components/SettingsPrimitives';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { useAlertCenter } from '../hooks/useAlertCenter';
import type { PendingItem, UpcomingAlert } from '../utils/alertCenter';
import { AlertPreview, type AlertSelection } from './AlertPreview';

interface AlertCenterButtonProps {
  /** Abre la ficha completa de un evento de la agenda. */
  onOpenEvent: (eventId: string) => void;
  /** Abre la ficha de una materia. */
  onOpenSubject: (subjectId: string) => void;
  /** Lleva al Horario. */
  onOpenSchedule: () => void;
  /** Abre Ajustes → Notificaciones. */
  onOpenNotificationSettings: () => void;
}

type AlertCenter = ReturnType<typeof useAlertCenter>;

const KIND_ICON = { class: Clock, summary: Sun, agenda: CalendarClock } as const;

const ROW_CLASS =
  'flex w-full min-h-[52px] items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.06] active:bg-[var(--color-md-on-surface)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] cursor-pointer';
const ICON_BUTTON =
  'hit-44 flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.08] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)]';

/** En PC (desde 768 px, con la barra de pestañas arriba) los avisos se abren como menú bajo la campana. */
const DESKTOP_QUERY = '(min-width: 768px)';

function selectionOf(alert: UpcomingAlert): AlertSelection {
  if (alert.eventId) return { kind: 'event', eventId: alert.eventId };
  if (alert.slotId && alert.dateKey) return { kind: 'class', slotId: alert.slotId, dateKey: alert.dateKey };
  return { kind: 'summary', dateKey: alert.dateKey ?? '' };
}

/**
 * Campana de la barra superior (ADR 044).
 * - PC: menú desplegable bajo la campana, como el de notificaciones de una red social.
 * - Teléfono: pantalla completa «Avisos».
 * En los dos, tocar un aviso muestra su vista previa en el mismo lugar; «Volver» regresa a la lista.
 * Punto: hay algo pendiente sin ver. Tachada: las notificaciones están apagadas o sin permiso.
 */
export const AlertCenterButton: React.FC<AlertCenterButtonProps> = ({ onOpenEvent, onOpenSubject, onOpenSchedule, onOpenNotificationSettings }) => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<AlertSelection | null>(null);
  const [denied, setDenied] = useState(false);
  const center = useAlertCenter(open);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const muted = !center.notificationsEnabled || center.hasPermission === false;
  const Icon = muted ? BellOff : Bell;
  const showDot = center.unseen && !open;
  const label = `Avisos${muted ? ' (notificaciones apagadas)' : ''}${showDot ? ', hay algo pendiente' : ''}`;

  const close = useCallback(() => {
    setOpen(false);
    setSelection(null);
  }, []);
  const toggleOpen = () => {
    if (open) {
      close();
      return;
    }
    center.markSeen();
    setDenied(false);
    setSelection(null);
    setOpen(true);
  };
  // Atrás: primero sale de la vista previa, después cierra
  const back = useCallback(() => {
    if (selection) setSelection(null);
    else close();
  }, [selection, close]);
  useBackButton(back, BACK_PRIORITY.MODAL, open);

  /** Ir a otra parte de la app: se cierra el panel. */
  const go = (action: () => void) => {
    close();
    action();
  };

  const toggleNotifications = async (enabled: boolean) => {
    const result = await center.setNotificationsEnabled(enabled);
    setDenied(result === 'denied');
  };

  const list = (
    <AlertList
      center={center}
      denied={denied}
      onToggle={(value) => void toggleNotifications(value)}
      onRequestPermission={() => void center.requestPermission().then((granted) => setDenied(!granted))}
      onSelect={setSelection}
      onOpenSettings={() => go(onOpenNotificationSettings)}
    />
  );
  const preview = selection && (
    <AlertPreview
      selection={selection}
      timeFormat={center.timeFormat}
      onOpenEvent={(id) => go(() => onOpenEvent(id))}
      onOpenSubject={(id) => go(() => onOpenSubject(id))}
      onOpenSchedule={() => go(onOpenSchedule)}
    />
  );

  return (
    <div className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggleOpen}
        title="Avisos"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`hit-44 relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--color-md-on-surface)] shadow-2xs transition-all duration-200 active:scale-95 lg:h-11 lg:w-11 xl:h-12 xl:w-12 ${
          open && isDesktop
            ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'bg-[var(--color-md-surface-container-high)] hover:bg-[var(--color-md-secondary-container)]'
        }`}
      >
        <Icon className={`h-4 w-4 lg:h-5 lg:w-5 ${open && isDesktop ? '' : 'text-[var(--color-md-on-surface-variant)]'}`} aria-hidden="true" />
        {showDot && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--color-md-surface-container-high)] bg-[#BA1A1A] dark:bg-[#FFB4AB]"
          />
        )}
      </button>

      {open &&
        (isDesktop ? (
          <DesktopMenu anchorRef={buttonRef} onClose={close} onBack={() => setSelection(null)} inPreview={Boolean(selection)} onOpenSettings={() => go(onOpenNotificationSettings)}>
            {preview ?? list}
          </DesktopMenu>
        ) : (
          <PhoneScreen onBack={back} inPreview={Boolean(selection)} onOpenSettings={() => go(onOpenNotificationSettings)}>
            {preview ?? list}
          </PhoneScreen>
        ))}
    </div>
  );
};

/** Menú bajo la campana (PC). Se cierra con Escape, al tocar fuera o al volver a tocar la campana. */
const DesktopMenu: React.FC<{
  anchorRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onBack: () => void;
  inPreview: boolean;
  onOpenSettings: () => void;
  children: React.ReactNode;
}> = ({ anchorRef, onClose, onBack, inPreview, onOpenSettings, children }) => {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      // Dentro de un diálogo abierto encima (p. ej. una confirmación) no cuenta como «fuera»
      if ((target as Element).closest?.('[role="dialog"]:not([data-alert-menu])')) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      if (inPreview) onBack();
      else {
        onClose();
        anchorRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [anchorRef, onClose, onBack, inPreview]);

  // El foco entra al menú al abrirlo y al cambiar entre la lista y la vista previa
  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, [inPreview]);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Avisos"
      data-alert-menu
      tabIndex={-1}
      className="m3-menu-enter absolute right-0 top-full z-50 mt-2 flex max-h-[min(78vh,680px)] w-[400px] max-w-[calc(100vw-2rem)] origin-top-right flex-col overflow-hidden rounded-3xl border border-[var(--color-md-outline-variant)]/60 bg-[var(--color-md-card-bg)] text-[var(--color-md-on-surface)] shadow-[0_2px_6px_rgb(0_0_0/0.08),0_18px_48px_-12px_rgb(0_0_0/0.35)] focus:outline-none"
    >
      <div className="flex items-center gap-1 px-3 pb-1 pt-3">
        {inPreview && (
          <button type="button" onClick={onBack} aria-label="Volver a los avisos" title="Volver" className={ICON_BUTTON}>
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        <h2 className={`min-w-0 flex-1 text-xl font-bold ${inPreview ? '' : 'pl-2'}`}>Avisos</h2>
        <button type="button" onClick={onOpenSettings} aria-label="Ajustes de notificaciones" title="Ajustes de notificaciones" className={ICON_BUTTON}>
          <Settings className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div key={inPreview ? 'preview' : 'list'} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 ${inPreview ? 'm3-tab-enter-right px-5 pt-2' : ''}`}>
        {children}
      </div>
    </div>
  );
};

/** Pantalla completa de avisos (teléfono). Atrás vuelve de la vista previa a la lista y de la lista a la app. */
const PhoneScreen: React.FC<{ onBack: () => void; inPreview: boolean; onOpenSettings: () => void; children: React.ReactNode }> = ({
  onBack,
  inPreview,
  onOpenSettings,
  children,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  // La página de atrás no se desplaza mientras la pantalla está abierta
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    rootRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  useEffect(() => {
    rootRef.current?.scrollTo({ top: 0 });
  }, [inPreview]);
  // Escape hace lo mismo que Atrás (teclado o ventana angosta en PC)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onBack();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  // En un portal: la barra superior tiene desenfoque de fondo y encerraría un position:fixed
  return createPortal(
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={inPreview ? 'Vista previa del aviso' : 'Avisos'}
      tabIndex={-1}
      className="m3-tab-enter-right fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] focus:outline-none"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <header
        className="sticky top-0 z-10 flex items-center gap-1 border-b border-[var(--color-md-outline-variant)]/40 bg-[var(--color-md-surface)]/95 px-2 pb-2 backdrop-blur-md"
        style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))' }}
      >
        <button type="button" onClick={onBack} aria-label={inPreview ? 'Volver a los avisos' : 'Cerrar avisos'} title="Volver" className={ICON_BUTTON}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 className="min-w-0 flex-1 truncate text-lg font-bold">{inPreview ? 'Vista previa' : 'Avisos'}</h2>
        <button type="button" onClick={onOpenSettings} aria-label="Ajustes de notificaciones" title="Ajustes de notificaciones" className={ICON_BUTTON}>
          <Settings className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>
      <div key={inPreview ? 'preview' : 'list'} className={`mx-auto max-w-xl px-3 pb-6 pt-3 ${inPreview ? 'm3-tab-enter-right px-5' : ''}`}>
        {children}
      </div>
    </div>,
    document.body
  );
};

/** Lista de avisos: estado, pendiente y lo que viene. */
const AlertList: React.FC<{
  center: AlertCenter;
  denied: boolean;
  onToggle: (enabled: boolean) => void;
  onRequestPermission: () => void;
  onSelect: (selection: AlertSelection) => void;
  onOpenSettings: () => void;
}> = ({ center, denied, onToggle, onRequestPermission, onSelect, onOpenSettings }) => {
  const total = center.groups.reduce((sum, group) => sum + group.alerts.length, 0);
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[var(--color-md-outline-variant)] p-3">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Notificaciones</p>
            <p className="text-xs text-[var(--color-md-on-surface-variant)]">
              {center.notificationsEnabled ? 'Te avisa de clases y de la agenda.' : 'Apagadas: no sonará ningún aviso.'}
            </p>
          </div>
          <M3Switch checked={center.notificationsEnabled} onChange={onToggle} label="Notificaciones" />
        </div>
        {center.notificationsEnabled && (center.hasPermission === false || denied) && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#FFDAD6] p-2.5 text-xs text-[#410002] dark:bg-[#93000A] dark:text-[#FFDAD6]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p>Este equipo no dio permiso para mostrar notificaciones, así que no te llegarán.</p>
              <button type="button" onClick={onRequestPermission} className="mt-1.5 cursor-pointer font-semibold underline underline-offset-2">
                Pedir permiso
              </button>
            </div>
          </div>
        )}
      </div>

      {center.pending.length > 0 && (
        <section aria-label="Pendiente">
          <h3 className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">Pendiente</h3>
          <ul>
            {center.pending.map((item) => (
              <li key={item.id}>
                <PendingRow item={item} onOpen={() => onSelect({ kind: 'event', eventId: item.eventId })} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Lo que viene">
        <h3 className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">Lo que viene</h3>
        {!center.notificationsEnabled ? (
          <p className="px-1 py-2 text-sm text-[var(--color-md-on-surface-variant)]">Activa las notificaciones para ver lo que te avisará.</p>
        ) : total === 0 ? (
          <p className="px-1 py-2 text-sm text-[var(--color-md-on-surface-variant)]">No hay avisos en los próximos 7 días.</p>
        ) : (
          <div className="space-y-3">
            {center.groups.map((group) => (
              <div key={group.dateKey}>
                <p className="px-1 pb-0.5 text-sm font-semibold">{group.label}</p>
                <ul>
                  {group.alerts.map((alert) => (
                    <li key={alert.id}>
                      <AlertRow alert={alert} timeFormat={center.timeFormat} onOpen={() => onSelect(selectionOf(alert))} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <button type="button" onClick={onOpenSettings} className={`${ROW_CLASS} border border-[var(--color-md-outline-variant)]`}>
        <Settings className="h-5 w-5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
        <span className="min-w-0 flex-1 text-sm font-semibold">Ajustes de notificaciones</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
      </button>
    </div>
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
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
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
