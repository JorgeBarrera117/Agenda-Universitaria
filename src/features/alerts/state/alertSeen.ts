import { useSyncExternalStore } from 'react';

/**
 * Qué se vio de la campana (solo en este equipo; es un detalle de pantalla). Vive fuera de los
 * componentes porque el botón de la barra y la pantalla del teléfono lo comparten.
 */
export interface AlertSeen {
  /** Última vez que se miró la campana (ISO); vacío si nunca. */
  at: string;
  /** La vez anterior: lo que llegó después se marca como nuevo mientras está abierta. */
  previousAt: string;
  /** Tareas vencidas y versiones ya vistas. */
  ids: ReadonlySet<string>;
}

const KEY = 'alertCenter.seen';

function read(): AlertSeen {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw && typeof raw === 'object' && 'at' in raw && typeof raw.at === 'string') {
      const ids = 'ids' in raw && Array.isArray(raw.ids) ? raw.ids.filter((id): id is string => typeof id === 'string') : [];
      return { at: raw.at, previousAt: raw.at, ids: new Set(ids) };
    }
  } catch {
    // Sin almacenamiento o dañado: todo cuenta como nuevo
  }
  return { at: '', previousAt: '', ids: new Set() };
}

let current = read();
const listeners = new Set<() => void>();

function save(next: AlertSeen): void {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify({ at: next.at, ids: [...next.ids] }));
  } catch {
    // Sin almacenamiento: el punto vuelve a aparecer al reiniciar
  }
  listeners.forEach((listener) => listener());
}

export const alertSeenStore = {
  /** Se abrió la campana: lo que llegó desde la vez anterior queda marcado como nuevo. */
  open(ids: Iterable<string>): void {
    save({ at: new Date().toISOString(), previousAt: current.at, ids: new Set(ids) });
  },
  /** Se cerró: lo que llegó mientras estaba abierta también se vio. */
  close(): void {
    save({ ...current, at: new Date().toISOString() });
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useAlertSeen = (): AlertSeen => useSyncExternalStore(subscribe, () => current);
