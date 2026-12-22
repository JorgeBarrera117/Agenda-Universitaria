import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../shared/db/AppDatabase';
import { scheduleRepository } from '../repositories/scheduleRepository';
import type { ScheduleSlot, CreateScheduleSlotDTO, UpdateScheduleSlotDTO, DayOfWeek } from '../types';

/** Referencia estable mientras Dexie responde: no rehace los cálculos que dependen de las clases. */
const NO_SLOTS: ScheduleSlot[] = [];

export function useSchedule() {
  const loadedSlots = useLiveQuery(() => db.scheduleSlots.toArray(), []);
  const slots = loadedSlots ?? NO_SLOTS;

  const addSlot = async (dto: CreateScheduleSlotDTO) => {
    return scheduleRepository.create(dto);
  };

  /** Varias clases de una materia a la vez (una por día de la semana). */
  const addSlots = async (dtos: CreateScheduleSlotDTO[]) => {
    return scheduleRepository.createMany(dtos);
  };

  const updateSlot = async (id: string, dto: UpdateScheduleSlotDTO) => {
    return scheduleRepository.update(id, dto);
  };

  const removeSlot = async (id: string) => {
    return scheduleRepository.delete(id);
  };

  /** Deshacer: vuelve a guardar una clase recién eliminada, tal como estaba. */
  const restoreSlot = async (slot: ScheduleSlot) => {
    return scheduleRepository.restore(slot);
  };

  const getSlotsByDay = (day: DayOfWeek) => {
    return slots
      .filter((s) => s.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  };

  return {
    slots,
    /** Aún no llegan las clases: sirve para no mostrar un instante el horario vacío. */
    isLoading: loadedSlots === undefined,
    addSlot,
    addSlots,
    updateSlot,
    removeSlot,
    restoreSlot,
    getSlotsByDay,
  };
}
