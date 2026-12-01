import { db } from '../../../shared/db/AppDatabase';
import type { Subject, CreateSubjectDTO, UpdateSubjectDTO } from '../types';
import type { ScheduleSlot } from '../../schedule/types';
import type { Note, NoteAudio, NoteImage } from '../../notes/types';

export interface ISubjectRepository {
  getAll(): Promise<Subject[]>;
  getById(id: string): Promise<Subject | undefined>;
  create(data: CreateSubjectDTO): Promise<Subject>;
  update(id: string, data: UpdateSubjectDTO): Promise<void>;
  delete(id: string): Promise<void>;
  /** Archiva las materias en curso con el semestre en que se cursaron. Devuelve cuántas archivó. */
  archiveActive(semester: string): Promise<number>;
}

export class DexieSubjectRepository implements ISubjectRepository {
  async getAll(): Promise<Subject[]> {
    return db.subjects.toArray();
  }

  async getById(id: string): Promise<Subject | undefined> {
    return db.subjects.get(id);
  }

  async create(data: CreateSubjectDTO): Promise<Subject> {
    const subject: Subject = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    };

    await db.transaction('rw', [db.subjects, db.professors], async () => {
      await db.subjects.add(subject);

      // Sincronización bidireccional: si se asignó un docente, vincular esta materia a su lista
      if (subject.professorId) {
        const prof = await db.professors.get(subject.professorId);
        if (prof && !(prof.subjectIds || []).includes(subject.id)) {
          await db.professors.update(prof.id, {
            subjectIds: [...(prof.subjectIds || []), subject.id],
          });
        }
      }
    });

    return subject;
  }

  async update(id: string, data: UpdateSubjectDTO): Promise<void> {
    await db.transaction('rw', [db.subjects, db.professors], async () => {
      const existing = await db.subjects.get(id);
      if (!existing) return;

      const oldProfessorId = existing.professorId;
      const newProfessorId = data.professorId;

      await db.subjects.update(id, data);

      // Si cambió el profesor asignado, sincronizar ambas entidades
      if (data.professorId !== undefined && oldProfessorId !== newProfessorId) {
        // Desvincular del docente previo
        if (oldProfessorId) {
          const oldProf = await db.professors.get(oldProfessorId);
          if (oldProf && (oldProf.subjectIds || []).includes(id)) {
            await db.professors.update(oldProf.id, {
              subjectIds: (oldProf.subjectIds || []).filter((sid) => sid !== id),
            });
          }
        }
        // Vincular al nuevo docente
        if (newProfessorId) {
          const newProf = await db.professors.get(newProfessorId);
          if (newProf && !(newProf.subjectIds || []).includes(id)) {
            await db.professors.update(newProf.id, {
              subjectIds: [...(newProf.subjectIds || []), id],
            });
          }
        }
      }
    });
  }

  async delete(id: string): Promise<void> {
    // Transacción atómica: si se borra una materia, borramos también los slots del horario asociados
    await db.transaction('rw', [db.subjects, db.scheduleSlots, db.notes, db.noteImages, db.noteAudios, db.professors, db.agendaEvents], async () => {
      await db.scheduleSlots.where('subjectId').equals(id).delete();
      // Los eventos de la agenda se conservan, sin materia (una tarea pendiente no debe desaparecer)
      await db.agendaEvents.where('subjectId').equals(id).modify({ subjectId: undefined });
      // Fotos y notas de voz de sus apuntes también (antes quedaban huérfanas en la base de datos)
      const noteIds = (await db.notes.where('subjectId').equals(id).primaryKeys()) as string[];
      if (noteIds.length > 0) {
        await db.noteImages.where('noteId').anyOf(noteIds).delete();
        await db.noteAudios.where('noteId').anyOf(noteIds).delete();
      }
      await db.notes.where('subjectId').equals(id).delete();
      
      // Actualizar referencias en profesores
      const profs = await db.professors.toArray();
      for (const p of profs) {
        if ((p.subjectIds || []).includes(id)) {
          await db.professors.update(p.id, {
            subjectIds: (p.subjectIds || []).filter((sid) => sid !== id),
          });
        }
      }

      await db.subjects.delete(id);
    });
  }

  async archiveActive(semester: string): Promise<number> {
    // Solo cambia la marca y el semestre: sus apuntes (note.subjectId), archivos y docente
    // siguen apuntando a la misma materia
    return db.subjects.filter((subject) => !subject.isArchived).modify({ isArchived: true, semester });
  }
}

export const subjectRepository = new DexieSubjectRepository();

/* ------------------------- Instantánea para «Deshacer» (asistentes de IA) ------------------------- */

/** Todo lo que se pierde o cambia al borrar una materia (ver delete). */
export interface SubjectSnapshot {
  subject: Subject;
  slots: ScheduleSlot[];
  notes: Note[];
  images: NoteImage[];
  audios: NoteAudio[];
  /** Eventos de la agenda que tenían esta materia (al borrarla quedan sin materia). */
  eventIds: string[];
  /** Docentes que la tenían en su lista. */
  professorIds: string[];
}

export async function snapshotSubject(id: string): Promise<SubjectSnapshot | undefined> {
  const subject = await db.subjects.get(id);
  if (!subject) return undefined;
  const notes = await db.notes.where('subjectId').equals(id).toArray();
  const noteIds = notes.map((note) => note.id);
  return {
    subject,
    slots: await db.scheduleSlots.where('subjectId').equals(id).toArray(),
    notes,
    images: noteIds.length ? await db.noteImages.where('noteId').anyOf(noteIds).toArray() : [],
    audios: noteIds.length ? await db.noteAudios.where('noteId').anyOf(noteIds).toArray() : [],
    eventIds: (await db.agendaEvents.where('subjectId').equals(id).primaryKeys()) as string[],
    professorIds: (await db.professors.toArray()).filter((p) => (p.subjectIds || []).includes(id)).map((p) => p.id),
  };
}

/** Vuelve a poner una materia borrada con todo lo suyo, con los mismos id. */
export async function restoreSubjectSnapshot(snapshot: SubjectSnapshot): Promise<void> {
  const { subject } = snapshot;
  await db.transaction('rw', [db.subjects, db.scheduleSlots, db.notes, db.noteImages, db.noteAudios, db.professors, db.agendaEvents], async () => {
    await db.subjects.put(subject);
    if (snapshot.slots.length) await db.scheduleSlots.bulkPut(snapshot.slots);
    if (snapshot.notes.length) await db.notes.bulkPut(snapshot.notes);
    if (snapshot.images.length) await db.noteImages.bulkPut(snapshot.images);
    if (snapshot.audios.length) await db.noteAudios.bulkPut(snapshot.audios);
    if (snapshot.eventIds.length) await db.agendaEvents.where('id').anyOf(snapshot.eventIds).modify({ subjectId: subject.id });
    for (const professor of await db.professors.where('id').anyOf(snapshot.professorIds).toArray()) {
      if (!(professor.subjectIds || []).includes(subject.id)) await db.professors.update(professor.id, { subjectIds: [...(professor.subjectIds || []), subject.id] });
    }
  });
}
