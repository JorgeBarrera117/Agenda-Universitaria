import { db } from '../../../shared/db/AppDatabase';
import type { Professor, CreateProfessorDTO, UpdateProfessorDTO } from '../types';

/** Un docente eliminado y las clases y materias que tenían su nombre. */
export interface RemovedProfessor {
  professor: Professor;
  slotIds: string[];
  subjectIds: string[];
}

export interface IProfessorRepository {
  getAll(): Promise<Professor[]>;
  getById(id: string): Promise<Professor | undefined>;
  create(data: CreateProfessorDTO): Promise<Professor>;
  update(id: string, data: UpdateProfessorDTO): Promise<void>;
  delete(id: string): Promise<void>;
  /** Elimina y devuelve lo necesario para `restore`, o undefined si no existe. */
  remove(id: string): Promise<RemovedProfessor | undefined>;
  /** Vuelve a guardar un docente borrado y su vínculo con clases y materias (Deshacer). */
  restore(professor: Professor, slotIds: string[], subjectIds: string[]): Promise<void>;
}

/**
 * Asigna la materia al docente. Una materia tiene un solo docente: si ya tenía otro, se quita de
 * la lista de ese docente para que la materia no aparezca en las dos tarjetas.
 * Debe llamarse dentro de una transacción sobre professors y subjects.
 */
async function assignSubjectTo(subjectId: string, professorId: string): Promise<void> {
  const subject = await db.subjects.get(subjectId);
  if (!subject) return;
  const previousId = subject.professorId;
  if (previousId && previousId !== professorId) {
    const previous = await db.professors.get(previousId);
    if (previous && (previous.subjectIds || []).includes(subjectId)) {
      await db.professors.update(previousId, {
        subjectIds: (previous.subjectIds || []).filter((sid) => sid !== subjectId),
      });
    }
  }
  await db.subjects.update(subjectId, { professorId });
}

export class DexieProfessorRepository implements IProfessorRepository {
  async getAll(): Promise<Professor[]> {
    return db.professors.toArray();
  }

  async getById(id: string): Promise<Professor | undefined> {
    return db.professors.get(id);
  }

  async create(data: CreateProfessorDTO): Promise<Professor> {
    const professor: Professor = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };

    await db.transaction('rw', [db.professors, db.subjects], async () => {
      await db.professors.add(professor);

      // Sincronización bidireccional: asignar este docente a las materias seleccionadas
      if (professor.subjectIds && professor.subjectIds.length > 0) {
        for (const subjectId of professor.subjectIds) {
          await assignSubjectTo(subjectId, professor.id);
        }
      }
    });

    return professor;
  }

  async update(id: string, data: UpdateProfessorDTO): Promise<void> {
    await db.transaction('rw', [db.professors, db.subjects], async () => {
      await db.professors.update(id, data);

      if (data.subjectIds) {
        // Encontrar materias que tenían asignado a este profesor
        const assignedSubjects = await db.subjects.where('professorId').equals(id).toArray();
        for (const sub of assignedSubjects) {
          if (!data.subjectIds.includes(sub.id)) {
            await db.subjects.update(sub.id, { professorId: undefined });
          }
        }

        // Asignar a las materias seleccionadas
        for (const sid of data.subjectIds) {
          await assignSubjectTo(sid, id);
        }
      }
    });
  }

  async delete(id: string): Promise<void> {
    await db.transaction('rw', [db.professors, db.scheduleSlots, db.subjects], async () => {
      // Limpiar referencia de profesor en los slots de horario y en las materias
      await db.scheduleSlots.where('professorId').equals(id).modify({ professorId: undefined });
      await db.subjects.where('professorId').equals(id).modify({ professorId: undefined });
      await db.professors.delete(id);
    });
  }

  async remove(id: string): Promise<RemovedProfessor | undefined> {
    return db.transaction('rw', [db.professors, db.scheduleSlots, db.subjects], async () => {
      const professor = await db.professors.get(id);
      if (!professor) return undefined;
      const slotIds = (await db.scheduleSlots.where('professorId').equals(id).primaryKeys()) as string[];
      const subjectIds = (await db.subjects.where('professorId').equals(id).primaryKeys()) as string[];
      await this.delete(id);
      return { professor, slotIds, subjectIds };
    });
  }

  async restore(professor: Professor, slotIds: string[], subjectIds: string[]): Promise<void> {
    await db.transaction('rw', [db.professors, db.scheduleSlots, db.subjects], async () => {
      await db.professors.put(professor);
      if (slotIds.length) await db.scheduleSlots.where('id').anyOf(slotIds).modify({ professorId: professor.id });
      if (subjectIds.length) await db.subjects.where('id').anyOf(subjectIds).modify({ professorId: professor.id });
    });
  }
}

export const professorRepository = new DexieProfessorRepository();
