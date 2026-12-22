import React, { useEffect } from 'react';
import { AlertTriangle, Bell, CalendarClock, GraduationCap, Settings } from 'lucide-react';
import { PageHeader, PAGE_HEADER_ICON_BUTTON } from '../../../shared/components/PageHeader';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { M3Switch, SettingsPaperBlock, SettingsStack, SettingsVeil } from '../../settings/components/SettingsPrimitives';
import { useAlertCenter } from '../hooks/useAlertCenter';
import type { AlertTarget } from '../utils/alertCenter';
import { alertsSubtitle } from '../utils/alertsSubtitle';
import { ContextualToast } from '../../../shared/components/ContextualToast';
import { BrowserAlertsNote, NotificationPermissionNotice } from '../../settings/components/NotificationPermissionNotice';
import { UpdateAlertCard } from './UpdateAlertCard';
import { CampusNewsRow } from './AlertRows';
import { PendingList, UpcomingDays } from './AlertSections';

interface AlertCenterViewProps {
  onBack: () => void;
  /** Lleva a lo que se tocó: la ficha del evento, la de la materia o el Horario. */
  onOpenTarget: (target: AlertTarget) => void;
  onOpenNotificationSettings: () => void;
}

/**
 * Pantalla «Avisos» del teléfono (ADR 044): como una subvista de Ajustes, con su cabecera y sus
 * tarjetas sobre el papel tapiz. Tocar un aviso abre directamente su ficha.
 */
export const AlertCenterView: React.FC<AlertCenterViewProps> = ({ onBack, onOpenTarget, onOpenNotificationSettings }) => {
  const center = useAlertCenter(true);
  useBackButton(onBack, BACK_PRIORITY.SETTINGS);
  // Se abre desde arriba, como Ajustes
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const { status } = center.permission;
  const total = center.groups.reduce((sum, group) => sum + group.alerts.length, 0);
  const overdue = center.pending.filter((item) => item.kind === 'overdue').length;
  const birthdays = center.pending.length - overdue;
  const pendingSummary = [overdue > 0 && `${overdue} ${overdue === 1 ? 'tarea vencida' : 'tareas vencidas'}`, birthdays > 0 && `${birthdays} cumpleaños hoy`].filter(Boolean).join(' · ');

  return (
    <div className="m3-tab-enter-right mx-auto w-full max-w-2xl space-y-3">
      <PageHeader
        title="Avisos"
        subtitle={alertsSubtitle(center)}
        onBack={onBack}
        backLabel="Cerrar avisos"
        actions={
          <button type="button" onClick={onOpenNotificationSettings} aria-label="Ajustes de notificaciones" title="Ajustes de notificaciones" className={PAGE_HEADER_ICON_BUTTON}>
            <Settings className="h-5 w-5" aria-hidden="true" />
          </button>
        }
      />

      <SettingsStack>
        {center.update && <UpdateAlertCard info={center.update} />}

        <SettingsPaperBlock
          icon={<Bell />}
          title="Notificaciones"
          subtitle={center.notificationsEnabled ? 'De tus clases, tu agenda y el resumen del día.' : 'Apagadas: no sonará ningún aviso.'}
          aside={<M3Switch checked={center.notificationsEnabled} onChange={(value) => void center.setNotificationsEnabled(value)} label="Notificaciones" />}
        >
          {center.notificationsEnabled && status !== null && status !== 'granted' && (
            <NotificationPermissionNotice status={status} onRequest={() => void center.permission.request()} onOpenSettings={center.permission.openSettings} />
          )}
          {center.notificationsEnabled && status === 'granted' && !center.canSchedule && <BrowserAlertsNote />}
        </SettingsPaperBlock>

        {center.pending.length > 0 && (
          <SettingsPaperBlock icon={<AlertTriangle />} title="Pendiente" subtitle={pendingSummary}>
            <div className="-mx-2">
              <PendingList center={center} onOpenTarget={onOpenTarget} />
            </div>
          </SettingsPaperBlock>
        )}

        {center.campusUnread > 0 && (
          <SettingsPaperBlock icon={<GraduationCap />} title="Del campus">
            <div className="-mx-2">
              <CampusNewsRow count={center.campusUnread} onOpen={() => onOpenTarget({ kind: 'campus' })} />
            </div>
          </SettingsPaperBlock>
        )}

        <SettingsPaperBlock
          icon={<CalendarClock />}
          title="Lo que viene"
          subtitle={center.notificationsEnabled && total > 0 ? `${total} ${total === 1 ? 'aviso' : 'avisos'} en los próximos 7 días` : undefined}
        >
          <UpcomingDays
            center={center}
            onOpenTarget={onOpenTarget}
            onOpenSettings={onOpenNotificationSettings}
            renderDay={(group, rows) => (
              <SettingsVeil className="!p-1">
                <h4 className="px-2.5 pb-0.5 pt-1.5 text-xs font-bold text-[var(--color-md-on-surface-variant)]">{group.label}</h4>
                {rows}
              </SettingsVeil>
            )}
          />
        </SettingsPaperBlock>
      </SettingsStack>
      <ContextualToast key={center.notice?.id} message={center.notice?.text ?? null} action={center.notice?.action} variant="success" onClose={center.closeNotice} />
    </div>
  );
};
