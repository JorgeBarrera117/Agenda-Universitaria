import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ToastAction } from '../../../shared/components/ContextualToast';
import type { AgendaEvent } from '../../agenda/types';
import { completionWords } from '../../agenda/utils/agendaCompletion';
import { useNotificationPermission } from '../../settings/hooks/useNotificationPermission';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { campusRepository } from '../../campus/repositories/campusRepository';
import { isCampusLinkSupported } from '../../campus/services/campusDownload';
import type { CampusNews } from '../../campus/types';
import { campusReminder, campusReminderLater, campusStaleText } from '../../campus/utils/campusAuto';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { addDaysToKey } from '../../agenda/utils/agendaDates';
import { forReminders, useWeather } from '../../weather/state/weatherStore';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { useAvailableUpdate, useInAppUpdate } from '../../../shared/hooks/useInAppUpdate';
import { NotificationService } from '../../../shared/services/notificationService';
import { alertLogRepository } from '../repositories/alertLogRepository';
import { alertSeenStore, useAlertSeen } from '../state/alertSeen';
import type { AlertLogEntry } from '../types';
import { ALERT_CENTER_DAYS, alertTarget, buildPendingItems, buildUpcomingAlerts, hasUnseenPending, type AlertTarget } from '../utils/alertCenter';
import { buildInbox, type InboxRow } from '../utils/alertLog';

const NO_LOG: AlertLogEntry[] = [];
const NO_NEWS: CampusNews[] = [];

/**
 * Datos de la campana (ADR 044 y 054): lo que ya llegó (hoy y días anteriores), lo pendiente, cuándo
 * llega el próximo aviso, si hay algo sin ver y el estado de las notificaciones.
 * @param open el panel está abierto: entonces la hora se actualiza cada minuto y se mira el permiso.
 */
export function useAlertCenter(open: boolean) {
  const { slots, isLoading: slotsLoading } = useSchedule();
  const { subjects } = useSubjects();
  const { events, isLoading: eventsLoading, setDone, updateEvent } = useAgenda();
  const { settings, updateSettings } = useAppSettings();
  const todayKey = useTodayKey();
  const log = useLiveQuery(() => alertLogRepository.getAll(), [], NO_LOG);
  const news = useLiveQuery(() => campusRepository.getNews(), [], NO_NEWS);
  const weather = useWeather();
  const [now, setNow] = useState(() => new Date());
  const seen = useAlertSeen();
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

  const inbox = useMemo(() => buildInbox(log, news, subjects, events, todayKey), [log, news, subjects, events, todayKey]);
  const pending = useMemo(() => {
    // El cumpleaños que ya avisó hoy está en su propia fila: no se repite en «Pendiente»
    const arrived = new Set(inbox.today.map((row) => (row.type === 'alert' ? row.alert.eventId : undefined)));
    return buildPendingItems(events, subjects, todayKey).filter((item) => item.kind !== 'birthday' || !arrived.has(item.eventId));
  }, [events, subjects, todayKey, inbox]);
  const upcoming = useMemo(
    () => (open ? buildUpcomingAlerts(slots, subjects, events, settings, now, ALERT_CENTER_DAYS, forReminders(weather)) : []),
    [open, slots, subjects, events, settings, now, weather]
  );
  // Versión nueva: el punto se enciende al salir y otra vez cuando ya está lista para instalar
  const update = useAvailableUpdate();
  const { state: updateState } = useInAppUpdate();
  const updateReady = updateState.phase === 'ready' && updateState.version === update?.latestVersion;
  const updateMark = update ? `update-${updateReady ? 'ready-' : ''}${update.latestVersion}` : null;
  // El campus que no se actualiza solo también se recuerda ahí
  const campusData = useLiveQuery(async () => ({ connection: await campusRepository.getConnection(), hasActivities: await campusRepository.hasEvents() }), []);
  const campus = campusData ? campusReminder({ ...campusData, linkSupported: isCampusLinkSupported() }, now.getTime()) : null;
  const campusMark = campus ? `campus-${campus}` : null;
  const newest = inbox.today[0]?.at.toISOString() ?? '';
  const unseen = newest > seen.at || hasUnseenPending(pending, seen.ids) || (updateMark !== null && !seen.ids.has(updateMark)) || (campusMark !== null && !seen.ids.has(campusMark));

  /** Al abrir la campana, todo cuenta como visto (de lo pendiente se guarda solo lo que sigue pendiente). */
  const markSeen = useCallback(() => alertSeenStore.open([...pending.map((item) => item.id), ...(updateMark ? [updateMark] : []), ...(campusMark ? [campusMark] : [])]), [pending, updateMark, campusMark]);
  const isNew = useCallback((row: InboxRow) => row.at.toISOString() > seen.previousAt, [seen.previousAt]);

  /** A dónde lleva una fila. Una novedad del campus queda leída al abrirla. */
  const openRow = useCallback((row: InboxRow): AlertTarget => {
    if (row.type === 'alert') return alertTarget(row.alert);
    if (row.type === 'campusMany') return { kind: 'campus' };
    void campusRepository.setNewsRead([row.news.id], true);
    return row.event ? { kind: 'event', id: row.event.id } : { kind: 'campus' };
  }, []);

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

  /** «Más tarde»: el recordatorio del campus vuelve en dos semanas. */
  const hideCampusReminder = useCallback(() => {
    void campusRepository.hideReminder(campusReminderLater()).then(() => showNotice('Te lo recordaremos en dos semanas.'));
  }, [showNotice]);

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
    /** El campus no se actualiza solo: qué recordar, o null. */
    campus: campus && { state: campus, staleText: campusStaleText(campusData?.connection, now.getTime()) },
    hideCampusReminder,
    inbox,
    pending,
    /** Avisos por llegar en los próximos 7 días (solo con la campana abierta). */
    upcoming,
    hasUpcoming: upcoming.length > 0,
    unseen,
    markSeen,
    isNew,
    openRow,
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
    /** Hay algo de lo que avisar: distingue «no hay nada cargado» de «hoy no ha llegado nada». */
    hasContent: slots.length > 0 || events.length > 0,
    settings,
    todayKey,
  };
}
