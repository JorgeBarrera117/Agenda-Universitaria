import React, { useEffect, useState } from 'react';
import { AlertBanner } from '../../../shared/components/atoms';
import { BellRing, CalendarClock, CloudOff, History, ShieldCheck } from 'lucide-react';
import { SettingsPaperBlock, SettingsSwitchRow } from './SettingsPrimitives';
import { useAppSettings } from '../hooks/useAppSettings';
import {
  AUTO_BACKUP_INTERVAL_DAYS,
  BACKUP_REMINDER_AFTER_DAYS,
  autoBackupLocation,
  canAutoBackup,
  describeDaysAgo,
  getLastBackupAt,
} from '../../../shared/services/backupScheduleService';

/**
 * Copias programadas (Ajustes → Datos y copias de seguridad): cuándo fue el último respaldo, copia
 * automática semanal (solo donde se puede guardar sin preguntar) y recordatorio.
 */
export const BackupScheduleSettings: React.FC<{ usedLabel?: string }> = ({ usedLabel }) => {
  const { settings, updateSettings } = useAppSettings();
  const [lastBackup, setLastBackup] = useState<Date | null>(getLastBackupAt);
  const autoAvailable = canAutoBackup();

  // Se actualiza al exportar desde esta misma pantalla
  useEffect(() => {
    const refresh = () => setLastBackup(getLastBackupAt());
    window.addEventListener('agenda-backup-done', refresh);
    return () => window.removeEventListener('agenda-backup-done', refresh);
  }, []);

  return (
    <SettingsPaperBlock
      icon={<ShieldCheck />}
      title="Tus copias"
      subtitle={`Tus datos viven solo en este dispositivo${usedLabel ? ` y ocupan ${usedLabel}` : ''}. Con una copia puedes recuperarlos.`}
    >
      {/* El aviso común de la app: sin copia es una advertencia; con copia, un dato tranquilo */}
      <AlertBanner tone={lastBackup ? 'info' : 'warning'} icon={lastBackup ? <History aria-hidden="true" /> : <CloudOff aria-hidden="true" />}>
        {lastBackup
          ? `Última copia: ${describeDaysAgo(lastBackup)} (${lastBackup.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })})`
          : 'Aún no has guardado ninguna copia.'}
      </AlertBanner>

      {autoAvailable && (
        <SettingsSwitchRow
          icon={<CalendarClock />}
          title="Copia automática semanal"
          description={`Cada ${AUTO_BACKUP_INTERVAL_DAYS} días, al abrir la app, en ${autoBackupLocation()}.`}
          checked={Boolean(settings.autoBackupEnabled)}
          onChange={(autoBackupEnabled) => updateSettings({ autoBackupEnabled })}
        />
      )}

      <SettingsSwitchRow
        icon={<BellRing />}
        title="Recordarme hacer una copia"
        description={
          settings.autoBackupEnabled && autoAvailable
            ? 'No hace falta mientras la copia automática esté activa.'
            : `Si pasan ${BACKUP_REMINDER_AFTER_DAYS} días sin ninguna.${autoAvailable ? '' : ' El navegador no puede guardarlas solo.'}`
        }
        checked={settings.backupReminderEnabled !== false}
        onChange={(backupReminderEnabled) => updateSettings({ backupReminderEnabled })}
      />
    </SettingsPaperBlock>
  );
};
