import { useLiveQuery } from 'dexie-react-hooks';
import { agendaSoundRepository } from '../repositories/agendaSoundRepository';
import type { AgendaSound } from '../types';

const NONE: AgendaSound[] = [];

/** Las grabaciones para los avisos de la agenda, en vivo desde IndexedDB. */
export function useAgendaSounds() {
  const sounds = useLiveQuery(() => agendaSoundRepository.getAll(), [], NONE);
  return {
    sounds,
    addSound: (name: string, blob: Blob, mimeType: string, durationMs: number) =>
      agendaSoundRepository.add(name, blob, mimeType, durationMs),
    removeSound: (id: string) => agendaSoundRepository.delete(id),
  };
}
