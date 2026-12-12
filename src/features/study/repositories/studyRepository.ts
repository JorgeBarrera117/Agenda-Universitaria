import { db } from '../../../shared/db/AppDatabase';
import type { StudySession } from '../types';

export interface IStudyRepository {
  /** Guarda una sesión de concentración. */
  add(session: Omit<StudySession, 'id'>): Promise<StudySession>;
  /** Sesiones que empezaron desde `fromIso` (inclusive). */
  since(fromIso: string): Promise<StudySession[]>;
  /** Todas las sesiones, de la más reciente a la más antigua (el Registro de estudio). */
  all(): Promise<StudySession[]>;
  /** Quita una sesión (Deshacer de un registro hecho por un asistente). */
  delete(id: string): Promise<void>;
  getById(id: string): Promise<StudySession | undefined>;
  /** Vuelve a guardar una sesión borrada, con su id (Deshacer). */
  restore(session: StudySession): Promise<void>;
}

export class DexieStudyRepository implements IStudyRepository {
  async add(session: Omit<StudySession, 'id'>): Promise<StudySession> {
    const saved: StudySession = { ...session, minutes: Math.max(1, Math.round(session.minutes)), id: crypto.randomUUID() };
    await db.studySessions.add(saved);
    return saved;
  }

  async since(fromIso: string): Promise<StudySession[]> {
    return db.studySessions.where('startedAt').aboveOrEqual(fromIso).toArray();
  }

  async all(): Promise<StudySession[]> {
    return db.studySessions.orderBy('startedAt').reverse().toArray();
  }

  async delete(id: string): Promise<void> {
    await db.studySessions.delete(id);
  }

  async getById(id: string): Promise<StudySession | undefined> {
    return db.studySessions.get(id);
  }

  async restore(session: StudySession): Promise<void> {
    await db.studySessions.put(session);
  }
}

export const studyRepository = new DexieStudyRepository();
