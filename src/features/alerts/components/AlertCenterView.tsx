import React, { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { PageHeader, PAGE_HEADER_ICON_BUTTON } from '../../../shared/components/PageHeader';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { M3Switch } from '../../settings/components/SettingsPrimitives';
import { useAlertCenter } from '../hooks/useAlertCenter';
import type { AlertTarget } from '../utils/alertCenter';
import { alertsSubtitle } from '../utils/alertsSubtitle';
import { ContextualToast } from '../../../shared/components/ContextualToast';
import { alertSeenStore } from '../state/alertSeen';
import { AlertHistory, TodayAlerts } from './AlertSections';
import { AlertTabs, type AlertTab } from './AlertTabs';

interface AlertCenterViewProps {
  onBack: () => void;
  /** Lleva a lo que se tocó: la ficha del evento, la de la materia o el Horario. */
  onOpenTarget: (target: AlertTarget) => void;
  onOpenNotificationSettings: () => void;
}

/**
 * Pantalla «Avisos» del teléfono (ADR 044 y 054): los de hoy, según van llegando, y el historial, con
 * las mismas pestañas que Materias | Docentes. Tocar un aviso abre directamente su ficha.
 */
export const AlertCenterView: React.FC<AlertCenterViewProps> = ({ onBack, onOpenTarget, onOpenNotificationSettings }) => {
  const center = useAlertCenter(true);
  useBackButton(onBack, BACK_PRIORITY.SETTINGS);
  const [tab, setTab] = useState<AlertTab>('today');
  // Lo que llegó con la pantalla abierta también se vio
  useEffect(() => () => alertSeenStore.close(), []);
  // Se abre desde arriba, como Ajustes
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <div className="m3-tab-enter-right mx-auto w-full max-w-2xl space-y-3">
      <PageHeader
        title="Avisos"
        subtitle={alertsSubtitle(center)}
        onBack={onBack}
        backLabel="Cerrar avisos"
        actions={
          <>
            <M3Switch checked={center.notificationsEnabled} onChange={(value) => void center.setNotificationsEnabled(value)} label="Notificaciones" />
            <button type="button" onClick={onOpenNotificationSettings} aria-label="Ajustes de notificaciones" title="Ajustes de notificaciones" className={`${PAGE_HEADER_ICON_BUTTON} ml-2`}>
              <Settings className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        }
      />

      <div>
        <AlertTabs value={tab} onChange={setTab} />
        <div className="rounded-b-[24px] rounded-tr-[24px] bg-[var(--folder-fill)] px-2 pb-3 pt-4 text-[var(--color-md-on-surface)] shadow-2xs">
          {tab === 'today' ? (
            <TodayAlerts center={center} onOpenTarget={onOpenTarget} onOpenSettings={onOpenNotificationSettings} />
          ) : (
            <AlertHistory center={center} onOpenTarget={onOpenTarget} />
          )}
        </div>
      </div>
      <ContextualToast key={center.notice?.id} message={center.notice?.text ?? null} action={center.notice?.action} variant="success" onClose={center.closeNotice} />
    </div>
  );
};
