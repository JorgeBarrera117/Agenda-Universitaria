import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ToastAction } from '../../../shared/components/ContextualToast';
import type { AgendaEvent } from '../../agenda/types';
import { completionWords } from '../../agenda/utils/agendaCompletion';
import { useNotificationPermission } from '../../settings/hooks/useNotificationPermission';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { useCampusInbox } from '../../campus/hooks/useCampusInbox';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { addDaysToKey, longDayLabel } from '../../agenda/utils/agendaDates';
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
  const { slots, isLoading: slotsLoading } = useSchedule();
  const { subjects } = useSubjects();
  const { events, isLoading: eventsLoading, setDone, updateEvent } = useAgenda();
  const { settings, updateSettings } = useAppSettings();
  const todayKey = useTodayKey();
  const campus = useCampusInbox();
  const weather = useWeather();
  const [now, setNow] = useState(() => new Date());
  const [seen, setSeen] = useState(readSeen);
  const [notice, setNotice] = useState<{ id: number; text: string; action?: ToastAction } | null>(null);
  const permission = useNotificationPermission();
  const { refresh: refreshPermission, request: requestPermission } = permission;

  // El permiso se vuelve a mirar cada vez que se abre el panel
  useEffect(() => {
    if (!open) return;
    void refreshPermission();
    const tick = () => setNow(new Date());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, [open, refreshPermission]);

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

  const showNotice = useCallback((text: string, action?: ToastAction) => setNotice((prev) => ({ id: (prev?.id ?? 0) + 1, text, action })), []);
  const closeNotice = useCallback(() => setNotice(null), []);

  /** Tarea vencida que ya se hizo, sin salir del panel; se puede deshacer. */
  const completeEvent = useCallback(
    (event: AgendaEvent) => {
      void setDone(event.id, true).then(() =>
        showNotice(`${event.title} ${completionWords(event.type)?.marked ?? 'marcada como hecha'}.`, { label: 'Deshacer', onClick: () => void setDone(event.id, false) })
      );
    },
    [setDone, showNotice]
  );
  const postponeEvent = useCallback(
    (event: AgendaEvent) => {
      void updateEvent(event.id, { date: addDaysToKey(todayKey, 1) }).then(() =>
        showNotice(`${event.title} pasó a mañana.`, { label: 'Deshacer', onClick: () => void updateEvent(event.id, { date: event.date }) })
      );
    },
    [updateEvent, showNotice, todayKey]
  );

  /** Activa o desactiva todas las notificaciones (igual que Ajustes → Notificaciones). */
  const setNotificationsEnabled = useCallback(
    async (enabled: boolean): Promise<void> => {
      const updated = { ...settings, notificationsEnabled: enabled };
      updateSettings({ notificationsEnabled: enabled });
      if (enabled) {
        // Sin permiso, el panel lo dice en su propio aviso
        if ((await refreshPermission()) !== 'granted' && !(await requestPermission())) return;
      }
      await NotificationService.syncScheduleNotifications(slots, subjects, updated, events, forReminders(weather));
    },
    [settings, updateSettings, slots, subjects, events, weather, refreshPermission, requestPermission]
  );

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
    permission,
    /** Este equipo avisa a su hora (un navegador no puede). */
    canSchedule: NotificationService.canSchedule(),
    setNotificationsEnabled,
    completeEvent,
    postponeEvent,
    notice,
    closeNotice,
    /** Aún no se leyeron las clases o la agenda. */
    isLoading: slotsLoading || eventsLoading,
    /** Hay algo de lo que avisar: distingue «no hay nada cargado» de «no toca nada estos días». */
    hasContent: slots.length > 0 || events.length > 0,
    settings,
    todayKey,
  };
}
