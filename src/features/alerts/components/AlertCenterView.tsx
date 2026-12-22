import React, { useEffect, useState } from 'react';
import { AlertTriangle, Bell, CalendarClock, GraduationCap, Settings } from 'lucide-react';
import { PageHeader, PAGE_HEADER_ICON_BUTTON } from '../../../shared/components/PageHeader';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { M3Switch, SettingsPaperBlock, SettingsStack, SettingsVeil } from '../../settings/components/SettingsPrimitives';
import { useAlertCenter } from '../hooks/useAlertCenter';
import { alertTarget, type AlertTarget } from '../utils/alertCenter';
import { UpdateAlertCard } from './UpdateAlertCard';
import { AlertRow, CampusNewsRow, PendingRow, PermissionWarning } from './AlertRows';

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
  const [denied, setDenied] = useState(false);
  useBackButton(onBack, BACK_PRIORITY.SETTINGS);
  // Se abre desde arriba, como Ajustes
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const total = center.groups.reduce((sum, group) => sum + group.alerts.length, 0);
  const toggle = async (enabled: boolean) => setDenied((await center.setNotificationsEnabled(enabled)) === 'denied');

  return (
    <div className="m3-tab-enter-right mx-auto w-full max-w-2xl space-y-3">
      <PageHeader
        title="Avisos"
        subtitle="Próximos 7 días"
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
          subtitle={center.notificationsEnabled ? 'Te avisa de clases y de la agenda.' : 'Apagadas: no sonará ningún aviso.'}
          aside={<M3Switch checked={center.notificationsEnabled} onChange={(value) => void toggle(value)} label="Notificaciones" />}
        >
          {center.notificationsEnabled && (center.hasPermission === false || denied) && (
            <PermissionWarning onRequest={() => void center.requestPermission().then((granted) => setDenied(!granted))} />
          )}
        </SettingsPaperBlock>

        {center.pending.length > 0 && (
          <SettingsPaperBlock icon={<AlertTriangle />} title="Pendiente" subtitle="Tareas vencidas sin hacer y cumpleaños de hoy.">
            <ul className="-mx-2">
              {center.pending.map((item) => (
                <li key={item.id}>
                  <PendingRow item={item} onOpen={() => onOpenTarget({ kind: 'event', id: item.eventId })} />
                </li>
              ))}
            </ul>
          </SettingsPaperBlock>
        )}

        {center.campusUnread > 0 && (
          <SettingsPaperBlock icon={<GraduationCap />} title="Del campus" subtitle="Actividades nuevas, retiradas o con otra fecha.">
            <div className="-mx-2">
              <CampusNewsRow count={center.campusUnread} onOpen={() => onOpenTarget({ kind: 'campus' })} />
            </div>
          </SettingsPaperBlock>
        )}

        <SettingsPaperBlock icon={<CalendarClock />} title="Lo que viene" subtitle="Lo que te avisará, con su hora. Toca uno para abrirlo.">
          {!center.notificationsEnabled ? (
            <p className="text-sm text-[var(--color-md-on-surface-variant)]">Activa las notificaciones para ver lo que te avisará.</p>
          ) : total === 0 ? (
            <p className="text-sm text-[var(--color-md-on-surface-variant)]">No hay avisos en los próximos 7 días.</p>
          ) : (
            <div className="space-y-2.5">
              {center.groups.map((group) => (
                <SettingsVeil key={group.dateKey} className="!p-1">
                  <p className="px-2.5 pb-0.5 pt-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">{group.label}</p>
                  <ul>
                    {group.alerts.map((alert) => (
                      <li key={alert.id}>
                        <AlertRow alert={alert} timeFormat={center.timeFormat} onOpen={() => onOpenTarget(alertTarget(alert))} />
                      </li>
                    ))}
                  </ul>
                </SettingsVeil>
              ))}
            </div>
          )}
        </SettingsPaperBlock>
      </SettingsStack>
    </div>
  );
};
