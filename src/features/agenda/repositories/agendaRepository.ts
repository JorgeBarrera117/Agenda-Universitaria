import { db } from '../../../shared/db/AppDatabase';
import {
  AGENDA_LIMITS,
  AGENDA_REPEAT_MAX,
  AGENDA_YEARLY_TYPES,
  type AgendaChecklistItem,
  type AgendaEvent,
  type AgendaRepeat,
  type CreateAgendaEventDTO,
  type UpdateAgendaEventDTO,
} from '../types';
import { nextYearlyKey, repeatDates, toDateKey } from '../utils/agendaDates';
import { isCompletable } from '../utils/agendaCompletion';
import { cleanAlertLeads, cleanDailyReminder, cleanRemindAt } from '../utils/agendaAlerts';

export interface IAgendaRepository {
  getAll(): Promise<AgendaEvent[]>;
  create(data: CreateAgendaEventDTO): Promise<AgendaEvent>;
  /** Crea el evento en cada fecha de la repetición; devuelve cuántos creó. */
  createSeries(data: CreateAgendaEventDTO, repeat: AgendaRepeat): Promise<number>;
  setChecklist(id: string, checklist: AgendaChecklistItem[]): Promise<void>;
  /** Elimina todos los eventos de una serie. */
  deleteSeries(seriesId: string): Promise<number>;
  update(id: string, data: UpdateAgendaEventDTO): Promise<void>;
  setDone(id: string, done: boolean): Promise<void>;
  delete(id: string): Promise<void>;
  /** Vuelve a guardar un evento borrado tal como estaba, con su id (Deshacer). */
  restore(event: AgendaEvent): Promise<void>;
  /** Lo mismo con todas las fechas de una serie. */
  restoreMany(events: AgendaEvent[]): Promise<void>;
  /** Pasa al año siguiente los eventos de cada año cuya fecha ya pasó; devuelve cuántos movió. */
  rollYearly(todayKey: string): Promise<number>;
}

/** Quita lo que no aplica al tipo (hora y aviso en días libres, «hecho» en lo que no se completa). */
function normalize<T extends UpdateAgendaEventDTO>(data: T): T {
  const result = { ...data };
  if (result.type === 'holiday') {
    result.time = undefined;
    result.remind = 'none';
    result.reminders = undefined;
    result.remindAt = undefined;
    result.dailyReminder = undefined;
    result.sound = undefined;
    result.yearly = undefined;
    result.subjectId = undefined;
    result.done = undefined;
  } else if (result.type) {
    result.endDate = undefined;
    if (!isCompletable(result.type)) result.done = undefined;
    if (result.type !== 'task') result.checklist = undefined;
    if (result.type !== 'exam') result.study = undefined;
    if (!AGENDA_YEARLY_TYPES.includes(result.type)) result.yearly = undefined;
  }
  // Avisos (ADR 043): sin valores desconocidos ni listas vacías
  if (result.reminders) {
    result.reminders = cleanAlertLeads(result.reminders);
    if (result.reminders.length === 0) result.reminders = undefined;
  }
  if (result.remindAt) {
    result.remindAt = cleanRemindAt(result.remindAt);
    if (result.remindAt.length === 0) result.remindAt = undefined;
  }
  if (result.dailyReminder) result.dailyReminder = cleanDailyReminder(result.dailyReminder);
  if (result.yearly === false) result.yearly = undefined;
  // Un evento de cada año con fecha pasada (p. ej. el día en que nació) se guarda en su próxima fecha
  if (result.yearly && typeof result.date === 'string') result.date = nextYearlyKey(result.date, toDateKey(new Date()));
  if (result.checklist) {
    result.checklist = result.checklist
      .map((item) => ({ ...item, text: item.text.trim().slice(0, AGENDA_LIMITS.step) }))
      .filter((item) => item.text)
      .slice(0, AGENDA_LIMITS.steps);
    if (result.checklist.length === 0) result.checklist = undefined;
  }
  if (result.study && result.study.length === 0) result.study = undefined;
  if (typeof result.title === 'string') result.title = result.title.trim().slice(0, AGENDA_LIMITS.title);
  if (result.place) result.place = result.place.slice(0, AGENDA_LIMITS.place);
  if (result.notes) result.notes = result.notes.slice(0, AGENDA_LIMITS.notes);
  return result;
}

export class DexieAgendaRepository implements IAgendaRepository {
  async getAll(): Promise<AgendaEvent[]> {
    return db.agendaEvents.toArray();
  }

  async create(data: CreateAgendaEventDTO): Promise<AgendaEvent> {
    const now = new Date().toISOString();
    const event: AgendaEvent = { ...normalize(data), id: crypto.randomUUID(), createdAt: now, updatedAt: now };
    await db.agendaEvents.add(event);
    return event;
  }

  async createSeries(data: CreateAgendaEventDTO, repeat: AgendaRepeat): Promise<number> {
    const now = new Date().toISOString();
    const seriesId = crypto.randomUUID();
    const base = normalize(data);
    const events: AgendaEvent[] = repeatDates(base.date, repeat, repeat.until, AGENDA_REPEAT_MAX).map((date) => ({
      ...base,
      date,
      seriesId,
      // Un día y hora concretos no se copian a cada fecha; una serie tampoco se repite cada año
      remindAt: undefined,
      yearly: undefined,
      // Cada fecha con sus propias subtareas sin marcar
      checklist: base.checklist?.map((item) => ({ ...item, id: crypto.randomUUID(), done: false })),
      done: base.type === 'task' ? false : undefined,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    }));
    await db.agendaEvents.bulkAdd(events);
    return events.length;
  }

  async setChecklist(id: string, checklist: AgendaChecklistItem[]): Promise<void> {
    await db.agendaEvents.update(id, { checklist, updatedAt: new Date().toISOString() });
  }

  async deleteSeries(seriesId: string): Promise<number> {
    return db.agendaEvents.filter((event) => event.seriesId === seriesId).delete();
  }

  async update(id: string, data: UpdateAgendaEventDTO): Promise<void> {
    await db.agendaEvents.update(id, { ...normalize(data), updatedAt: new Date().toISOString() });
  }

  async setDone(id: string, done: boolean): Promise<void> {
    await db.agendaEvents.update(id, { done, updatedAt: new Date().toISOString() });
  }

  async delete(id: string): Promise<void> {
    await db.agendaEvents.delete(id);
  }

  async restore(event: AgendaEvent): Promise<void> {
    await db.agendaEvents.put(event);
  }

  async restoreMany(events: AgendaEvent[]): Promise<void> {
    await db.agendaEvents.bulkPut(events);
  }

  async rollYearly(todayKey: string): Promise<number> {
    // La fecha guardada avanza: así la ven igual la agenda, los widgets, las copias y la versión nativa
    return db.agendaEvents
      .filter((event) => Boolean(event.yearly) && event.date < todayKey)
      .modify((event) => {
        event.date = nextYearlyKey(event.date, todayKey);
        // Lo completado fue el de este año: el siguiente vuelve a estar pendiente y a avisar
        event.done = undefined;
        event.updatedAt = new Date().toISOString();
      });
  }
}

export const agendaRepository = new DexieAgendaRepository();
