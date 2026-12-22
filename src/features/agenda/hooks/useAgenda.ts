import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../shared/db/AppDatabase';
import { agendaRepository } from '../repositories/agendaRepository';
import type { AgendaChecklistItem, AgendaEvent, AgendaRepeat, CreateAgendaEventDTO, UpdateAgendaEventDTO } from '../types';

/** Valor mientras llega la primera lectura: así no se confunde «aún no se leyó» con «no hay nada». */
const LOADING: AgendaEvent[] = [];

/** Eventos de la agenda ordenados por fecha y hora, en vivo desde IndexedDB. */
export function useAgenda() {
  const events = useLiveQuery(
    async () => {
      const all = await db.agendaEvents.toArray();
      return all.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99:99').localeCompare(b.time ?? '99:99'));
    },
    [],
    LOADING
  );

  return {
    events,
    isLoading: events === LOADING,
    addEvent: (dto: CreateAgendaEventDTO) => agendaRepository.create(dto),
    addSeries: (dto: CreateAgendaEventDTO, repeat: AgendaRepeat) => agendaRepository.createSeries(dto, repeat),
    setChecklist: (id: string, checklist: AgendaChecklistItem[]) => agendaRepository.setChecklist(id, checklist),
    removeSeries: (seriesId: string) => agendaRepository.deleteSeries(seriesId),
    updateEvent: (id: string, dto: UpdateAgendaEventDTO) => agendaRepository.update(id, dto),
    setDone: (id: string, done: boolean) => agendaRepository.setDone(id, done),
    removeEvent: (id: string) => agendaRepository.delete(id),
    /** Deshacer: devuelve los eventos tal como estaban, con su id. */
    restoreEvents: (previous: AgendaEvent[]) => agendaRepository.restoreMany(previous),
  };
}
