import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { campusRepository } from '../repositories/campusRepository';

/** Cuándo se abre en el campus cada actividad (su «Se abre»), por id del evento de la agenda. */
export interface CampusOpening {
  date: string;
  time?: string;
}

/**
 * Las aperturas del campus por evento de la agenda: la tarjeta dice «Publicada» (o «Abre») con ellas.
 * Un evento sin apertura muestra el día en que se anotó.
 */
export function useCampusOpens(): ReadonlyMap<string, CampusOpening> {
  const events = useLiveQuery(() => campusRepository.getEvents(), []);
  return useMemo(() => {
    const opens = new Map<string, CampusOpening>();
    for (const row of events ?? []) {
      if (row.kind === 'open' && row.eventId) opens.set(row.eventId, { date: row.date, time: row.time });
    }
    return opens;
  }, [events]);
}
