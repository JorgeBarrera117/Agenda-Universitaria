import { useEffect } from 'react';
import { useSubjects } from '../../features/subjects/hooks/useSubjects';
import { useSchedule } from '../../features/schedule/hooks/useSchedule';
import { useProfessors } from '../../features/professors/hooks/useProfessors';
import { useNotes } from '../../features/notes/hooks/useNotes';
import { useAgenda } from '../../features/agenda/hooks/useAgenda';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import type { NotificationSoundTone } from '../../features/settings/types';
import { NotificationService } from '../services/notificationService';
import { WidgetSyncService } from '../services/widgetSyncService';

const SYNC_DEBOUNCE_MS = 600;

/**
 * Componente sin UI que mantiene sincronizados los recordatorios locales y el widget de Android.
 * Al vivir fuera de App, los cambios en Dexie solo re-renderizan este componente (que devuelve
 * null) y no el layout ni las pestañas.
 */
export function BackgroundSyncManager(): null {
  const { subjects } = useSubjects();
  const { slots } = useSchedule();
  const { professors } = useProfessors();
  const { notes } = useNotes();
  const { events } = useAgenda();
  const { settings } = useAppSettings();

  // Debounce para agrupar las ráfagas de actualizaciones reactivas de Dexie
  useEffect(() => {
    const timer = setTimeout(() => {
      if (settings.notificationsEnabled && (slots.length > 0 || events.length > 0)) {
        NotificationService.syncScheduleNotifications(slots, subjects, settings, events).catch(console.warn);
      }
    }, SYNC_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [slots, subjects, settings, events]);

  // Escritorio: el permiso de notificaciones ya no se pide solo al arrancar; lo pide la ventana de
  // permisos del primer inicio (features/settings/components/PermissionsIntroModal.tsx) o Ajustes.

  // Escritorio: el aviso de Windows sale en silencio y aquí suena el tono de su sección
  const { notificationSound, notificationTone } = settings;
  useEffect(() => {
    const desktop = window.electronAPI;
    if (!desktop?.onReminderFired) return;
    return desktop.onReminderFired((tone) =>
      NotificationService.playToneId((tone as NotificationSoundTone | undefined) ?? notificationTone, notificationSound)
    );
  }, [notificationSound, notificationTone]);

  useEffect(() => {
    const timer = setTimeout(() => {
      WidgetSyncService.syncWidgetData(slots, subjects, professors, notes, {
        theme: settings.theme,
        colorPalette: settings.colorPalette,
        customPalette: settings.customPalette,
        visibleDays: settings.visibleDays,
        timeFormat: settings.timeFormat,
        areaTones: settings.areaTones,
      }, events).catch(console.warn);
    }, SYNC_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [slots, subjects, professors, notes, events, settings.theme, settings.colorPalette, settings.customPalette, settings.visibleDays, settings.timeFormat, settings.areaTones]);

  return null;
}
