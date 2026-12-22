import { useEffect } from 'react';
import type { AgendaEvent } from '../../agenda/types';
import { addDaysToKey, fromDateKey, toDateKey } from '../../agenda/utils/agendaDates';
import type { ScheduleSlot } from '../../schedule/types';
import type { AppSettings } from '../../settings/types';
import type { Subject } from '../../subjects/types';
import type { WeatherForReminders } from '../../weather/types';
import { alertLogRepository } from '../repositories/alertLogRepository';
import { ALERT_LOG_DAYS, arrivedAlerts, deliveryStart } from '../utils/alertLog';

/** Hasta qué momento se revisó qué avisos llegaron (ISO, solo en este equipo). */
const DELIVERED_KEY = 'alertCenter.deliveredUntil';

function readDelivered(): string | null {
  try {
    return localStorage.getItem(DELIVERED_KEY);
  } catch {
    return null;
  }
}

interface DeliveryData {
  slots: readonly ScheduleSlot[];
  subjects: readonly Subject[];
  events: readonly AgendaEvent[];
  settings: AppSettings;
  weather: WeatherForReminders | null;
  /** Las clases y la agenda ya se leyeron: antes, revisar daría por vistos avisos que faltan. */
  ready: boolean;
}

/**
 * Lleva a la campana cada aviso cuando llega su hora (ADR 054). Revisa al empezar cada minuto, al volver
 * a la app y al abrirla: lo que tocó mientras estaba cerrada también queda anotado.
 */
export function useAlertDelivery({ slots, subjects, events, settings, weather, ready }: DeliveryData): void {
  useEffect(() => {
    if (!ready) return;
    const deliver = async () => {
      const now = new Date();
      // Con las notificaciones apagadas no llega nada: se sigue desde aquí cuando se enciendan
      if (settings.notificationsEnabled) {
        await alertLogRepository.record(arrivedAlerts(slots, subjects, events, settings, deliveryStart(readDelivered(), now), now, weather));
      }
      localStorage.setItem(DELIVERED_KEY, now.toISOString());
    };
    const run = () => void deliver().catch((err: unknown) => console.warn('No se pudieron anotar los avisos:', err));

    let timer = 0;
    const waitForMinute = () => {
      timer = window.setTimeout(() => {
        run();
        waitForMinute();
      }, 60_200 - (Date.now() % 60_000));
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    run();
    waitForMinute();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [slots, subjects, events, settings, weather, ready]);

  useEffect(() => {
    void alertLogRepository.prune(fromDateKey(addDaysToKey(toDateKey(new Date()), -ALERT_LOG_DAYS)).toISOString()).catch(() => undefined);
  }, []);
}
