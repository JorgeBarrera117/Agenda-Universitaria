import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { useCampusInbox } from '../../campus/hooks/useCampusInbox';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { longDayLabel } from '../../agenda/utils/agendaDates';
import { forReminders, useWeather } from '../../weather/state/weatherStore';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { useAvailableUpdate, useInAppUpdate } from '../../../shared/hooks/useInAppUpdate';
import { NotificationService } from '../../../shared/services/notificationService';
import { ALERT_CENTER_DAYS, buildPendingItems, buildUpcomingAlerts, groupAlertsByDay, hasUnseenPending } from '../utils/alertCenter';

/** Lo «Pendiente» que ya se vio al abrir la campana (solo en este equipo; es un detalle de pantalla). */
const SEEN_KEY = 'alertCenter.seenPending';

function readSeen(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

/**
 * Datos del panel de la campana (ADR 044): lo que va a sonar en 7 días, lo pendiente, si hay algo
 * sin ver y el estado de las notificaciones.
 * @param open el panel está abierto: entonces la hora se actualiza cada minuto y se mira el permiso.
 */
export function useAlertCenter(open: boolean) {
  const { slots } = useSchedule();
  const { subjects } = useSubjects();
  const { events } = useAgenda();
  const { settings, updateSettings } = useAppSettings();
  const todayKey = useTodayKey();
  const campus = useCampusInbox();
  const weather = useWeather();
  const [now, setNow] = useState(() => new Date());
  const [seen, setSeen] = useState(readSeen);
  // null: todavía no se sabe
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  // El permiso se mira al montar (para tachar la campana) y cada vez que se abre el panel
  useEffect(() => {
    void NotificationService.checkPermissions().then(setHasPermission);
    if (!open) return;
    const tick = () => setNow(new Date());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, [open]);

  const pending = useMemo(() => buildPendingItems(events, subjects, todayKey), [events, subjects, todayKey]);
  const groups = useMemo(
    () => (open ? groupAlertsByDay(buildUpcomingAlerts(slots, subjects, events, settings, now, ALERT_CENTER_DAYS, forReminders(weather)), todayKey, longDayLabel) : []),
    [open, slots, subjects, events, settings, now, todayKey, weather]
  );
  // Novedades del campus (ADR 048): enciende el punto solo si llegó algo después de abrir la campana
  const campusMark = campus.latestUnreadAt ? `campus-${campus.latestUnreadAt}` : null;
  // Versión nueva: el punto se enciende al salir y otra vez cuando ya está lista para instalar
  const update = useAvailableUpdate();
  const { state: updateState } = useInAppUpdate();
  const updateReady = updateState.phase === 'ready' && updateState.version === update?.latestVersion;
  const updateMark = update ? `update-${updateReady ? 'ready-' : ''}${update.latestVersion}` : null;
  const unseen = hasUnseenPending(pending, seen) || [campusMark, updateMark].some((mark) => mark !== null && !seen.has(mark));

  /** Al abrir el panel, lo pendiente cuenta como visto (se guarda solo lo que sigue pendiente). */
  const markSeen = useCallback(() => {
    const ids = new Set([...pending.map((item) => item.id), ...(campusMark ? [campusMark] : []), ...(updateMark ? [updateMark] : [])]);
    setSeen(ids);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...ids]));
    } catch {
      // Sin almacenamiento: el punto vuelve a aparecer al reiniciar
    }
  }, [pending, campusMark, updateMark]);

  /** Activa o desactiva todas las notificaciones (igual que Ajustes → Notificaciones). */
  const setNotificationsEnabled = useCallback(
    async (enabled: boolean): Promise<'ok' | 'denied'> => {
      const updated = { ...settings, notificationsEnabled: enabled };
      updateSettings({ notificationsEnabled: enabled });
      if (enabled) {
        let granted = await NotificationService.checkPermissions();
        if (!granted) granted = await NotificationService.requestPermissions();
        setHasPermission(granted);
        if (!granted) return 'denied';
      }
      await NotificationService.syncScheduleNotifications(slots, subjects, updated, events, forReminders(weather));
      return 'ok';
    },
    [settings, updateSettings, slots, subjects, events, weather]
  );

  const requestPermission = useCallback(async () => {
    const granted = await NotificationService.requestPermissions();
    setHasPermission(granted);
    return granted;
  }, []);

  return {
    /** Versión nueva por descargar, instalar o abrir; null si está al día. */
    update,
    groups,
    pending,
    /** Novedades del campus sin leer. */
    campusUnread: campus.unread,
    unseen,
    markSeen,
    notificationsEnabled: settings.notificationsEnabled,
    hasPermission,
    setNotificationsEnabled,
    requestPermission,
    timeFormat: settings.timeFormat,
  };
}
