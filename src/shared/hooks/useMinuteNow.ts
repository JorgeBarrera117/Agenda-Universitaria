import { useMemo, useSyncExternalStore } from 'react';

const MINUTE_MS = 60_000;
const currentMinute = () => Math.floor(Date.now() / MINUTE_MS);

const listeners = new Set<() => void>();
let timer: number | undefined;
const notify = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) {
    timer = window.setInterval(notify, 15_000);
    document.addEventListener('visibilitychange', notify);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', notify);
  };
}

/**
 * La hora actual, al minuto. Un solo reloj para toda la app: una lista con muchas tarjetas no crea un
 * temporizador por cada una, y solo se vuelve a pintar cuando cambia el minuto.
 */
export function useMinuteNow(): Date {
  const minute = useSyncExternalStore(subscribe, currentMinute);
  return useMemo(() => new Date(minute * MINUTE_MS), [minute]);
}
