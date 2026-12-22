import { useEffect, useMemo } from 'react';
import { agendaSoundPlayer } from '../../features/agenda/services/agendaSoundPlayer';
import { toDateKey } from '../../features/agenda/utils/agendaDates';
import { shortPlaceName, weatherNow } from '../../features/weather/utils/weatherSummary';
import { useSubjects } from '../../features/subjects/hooks/useSubjects';
import { useSchedule } from '../../features/schedule/hooks/useSchedule';
import { useProfessors } from '../../features/professors/hooks/useProfessors';
import { useNotes } from '../../features/notes/hooks/useNotes';
import { useAgenda } from '../../features/agenda/hooks/useAgenda';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import type { NotificationSoundTone } from '../../features/settings/types';
import { NotificationService } from '../services/notificationService';
import { forReminders, startWeatherUpdates, useWeather } from '../../features/weather/state/weatherStore';
import { useAlertDelivery } from '../../features/alerts/hooks/useAlertDelivery';
import { WidgetSyncService } from '../services/widgetSyncService';

const SYNC_DEBOUNCE_MS = 600;

/**
 * Componente sin UI que mantiene sincronizados los recordatorios locales y el widget de Android.
 * Al vivir fuera de App, los cambios en Dexie solo re-renderizan este componente (que devuelve
 * null) y no el layout ni las pestañas.
 */
export function BackgroundSyncManager(): null {
  const { subjects, isLoading: subjectsLoading } = useSubjects();
  const { slots, isLoading: slotsLoading } = useSchedule();
  const { professors } = useProfessors();
  const { notes } = useNotes();
  const { events, isLoading: eventsLoading } = useAgenda();
  const { settings } = useAppSettings();

  // El pronóstico que usan los avisos (ADR 052): solo cambia al descargar otro o al cambiar sus ajustes
  const weatherState = useWeather();
  const { enabled: weatherOn, forecast, rainAdvice } = weatherState;
  const weather = useMemo(() => forReminders({ enabled: weatherOn, forecast, rainAdvice }), [weatherOn, forecast, rainAdvice]);
  useEffect(() => startWeatherUpdates(), []);

  // La campana recibe cada aviso cuando llega su hora (ADR 054)
  useAlertDelivery({ slots, subjects, events, settings, weather, ready: !subjectsLoading && !slotsLoading && !eventsLoading });

  // Windows: el clima de ahora en el ícono junto al reloj, como el widget del teléfono (ADR 052)
  useEffect(() => {
    const desktop = window.electronAPI;
    if (!desktop?.setTrayWeather) return;
    const text =
      weatherState.enabled && weatherState.forecast && weatherState.place
        ? `${shortPlaceName(weatherState.place.name)}: ${weatherNow(weatherState, toDateKey(new Date())).text}`
        : null;
    void desktop.setTrayWeather(text).catch(() => undefined);
  }, [weatherState]);

  // Debounce para agrupar las ráfagas de actualizaciones reactivas de Dexie
  useEffect(() => {
    const timer = setTimeout(() => {
      if (settings.notificationsEnabled && (slots.length > 0 || events.length > 0)) {
        NotificationService.syncScheduleNotifications(slots, subjects, settings, events, weather).catch(console.warn);
      }
    }, SYNC_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [slots, subjects, settings, events, weather]);

  // Escritorio: el permiso de notificaciones ya no se pide solo al arrancar; lo pide la ventana de
  // permisos del primer inicio (features/settings/components/PermissionsIntroModal.tsx) o Ajustes.

  // Escritorio: el aviso de Windows sale en silencio y aquí suena el tono de su sección
  const { notificationSound, notificationTone } = settings;
  useEffect(() => {
    const desktop = window.electronAPI;
    if (!desktop?.onReminderFired) return;
    return desktop.onReminderFired((tone, sound) => {
      const playTone = () =>
        NotificationService.playToneId((tone as NotificationSoundTone | undefined) ?? notificationTone, notificationSound);
      if (!sound || !notificationSound) {
        playTone();
        return;
      }
      // La grabación del estudiante (ADR 051); si ya no está o no se puede oír, el tono de siempre
      void agendaSoundPlayer.playById(sound).then((played) => {
        if (!played) playTone();
      });
    });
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
