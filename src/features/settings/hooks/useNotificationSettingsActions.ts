import { useState } from 'react';
import { NotificationService } from '../../../shared/services/notificationService';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { forReminders, useWeather } from '../../weather/state/weatherStore';
import type { ScheduleSlot } from '../../schedule/types';
import type { Subject } from '../../subjects/types';
import type { AppSettings } from '../types';
import { useNotificationPermission } from './useNotificationPermission';

interface UseNotificationSettingsActionsParams {
  settings: AppSettings;
  subjects: Subject[];
  slots: ScheduleSlot[];
  updateSettings: (next: Partial<AppSettings>) => void;
  onShowToast: (message: string) => void;
}

/**
 * Estado y acciones de la sub-página «Notificaciones y avisos» de Ajustes.
 */
export function useNotificationSettingsActions({
  settings,
  subjects,
  slots,
  updateSettings,
  onShowToast,
}: UseNotificationSettingsActionsParams) {
  const { events } = useAgenda();
  const weather = useWeather();
  const permission = useNotificationPermission();
  const [isTestingNotification, setIsTestingNotification] = useState(false);

  // La lista completa: sin la agenda ni el clima, el equipo se quedaba un momento sin esos avisos
  const sync = (updated: AppSettings) => NotificationService.syncScheduleNotifications(slots, subjects, updated, events, forReminders(weather));

  const handleToggleNotifications = async (enabled: boolean) => {
    const updated = { ...settings, notificationsEnabled: enabled };
    updateSettings({ notificationsEnabled: enabled });
    // Sin permiso, la propia pantalla dice qué falta: no hace falta otro aviso encima
    if (enabled && (await permission.refresh()) !== 'granted' && !(await permission.request())) return;
    await sync(updated);
    onShowToast(enabled ? 'Notificaciones encendidas.' : 'Notificaciones apagadas.');
  };

  const handleToggleSpecificNotification = async (key: 'notify15MinBefore' | 'notifyAtClassStart' | 'notificationSound') => {
    const updated = { ...settings, [key]: !settings[key] };
    updateSettings({ [key]: updated[key] });
    if (updated.notificationsEnabled) await sync(updated);
  };

  const handleTestNotification = async () => {
    setIsTestingNotification(true);
    try {
      const sent = await NotificationService.sendTestNotification(settings);
      await permission.refresh();
      onShowToast(sent ? 'Aviso de prueba mostrado: así se verán.' : 'No se pudo mostrar el aviso de prueba.');
    } finally {
      setIsTestingNotification(false);
    }
  };

  /** Al dar el permiso llega un aviso de prueba: se comprueba al momento que funciona. */
  const handleRequestPermission = async () => {
    if (await permission.request()) await handleTestNotification();
  };

  return {
    permissionStatus: permission.status,
    openPermissionSettings: permission.openSettings,
    isTestingNotification,
    handleToggleNotifications,
    handleToggleSpecificNotification,
    handleRequestPermission,
    handleTestNotification,
  };
}
