import Dexie, { type Table } from 'dexie';
import type { Subject } from '../../features/subjects/types';
import type { SubjectDocumentRecord } from '../../features/subjects/types/document';
import type { Professor } from '../../features/professors/types';
import type { ScheduleSlot } from '../../features/schedule/types';
import type { Note, NoteAudio, NoteImage } from '../../features/notes/types';
import type { AgendaEvent, AgendaSound } from '../../features/agenda/types';
import type { StudySession } from '../../features/study/types';
import type { RoomContact } from '../../features/localRoom/types/room';
import type { AlertLogEntry } from '../../features/alerts/types';
import type { CampusConnection, CampusCourse, CampusEvent, CampusNews } from '../../features/campus/types';

export class AppDatabase extends Dexie {
  subjects!: Table<Subject, string>;
  professors!: Table<Professor, string>;
  scheduleSlots!: Table<ScheduleSlot, string>;
  notes!: Table<Note, string>;
  noteImages!: Table<NoteImage, string>;
  /** Notas de voz de los apuntes (Blob de audio). */
  noteAudios!: Table<NoteAudio, string>;
  /** Agenda: tareas, exámenes, recordatorios y días libres con fecha. */
  agendaEvents!: Table<AgendaEvent, string>;
  /** Agenda: grabaciones con la voz del estudiante para sus avisos (Blob de audio; ADR 051). */
  agendaSounds!: Table<AgendaSound, string>;
  /** Modo estudio: sesiones de concentración terminadas (horas por materia). */
  studySessions!: Table<StudySession, string>;
  /** Sala Local: compañeros guardados (clave = huella verificada de su dispositivo). */
  roomContacts!: Table<RoomContact, string>;
  /** Campus virtual: lo recibido, una fila por UID del calendario. */
  campusEvents!: Table<CampusEvent, string>;
  /** Campus virtual: qué materia es cada curso. */
  campusCourses!: Table<CampusCourse, string>;
  /** Campus virtual: enlace de este equipo (secreto: no va en copias ni transferencias). */
  campusConnection!: Table<CampusConnection, string>;
  /** Campus virtual: bandeja de novedades de este equipo (no va en copias ni transferencias). */
  campusNews!: Table<CampusNews, string>;
  /** Biblioteca: metadatos de archivos y enlaces de cada materia (ADR 049; blobs en AgendaDocsCacheDB). */
  subjectDocuments!: Table<SubjectDocumentRecord, string>;
  /** Campana: avisos que ya llegaron a este equipo (no van en copias ni transferencias; ADR 054). */
  alertLog!: Table<AlertLogEntry, string>;

  constructor() {
    super('AgendaUniversitariaDB');
    this.version(1).stores({
      subjects: 'id, name, code',
      professors: 'id, name, *subjectIds',
      scheduleSlots: 'id, subjectId, professorId, dayOfWeek, startTime',
      notes: 'id, subjectId, title, updatedAt, *tags',
    });
    this.version(2).stores({
      noteImages: 'id, noteId, createdAt',
    });
    this.version(3).stores({
      subjects: 'id, name, code, professorId',
    });
    // Notas de voz: tabla nueva, las existentes no cambian (migración sin pérdida de datos)
    this.version(4).stores({
      noteAudios: 'id, noteId, createdAt',
    });
    // Agenda (tabla nueva): las existentes no cambian, la migración no toca datos
    this.version(5).stores({
      agendaEvents: 'id, date, type, subjectId',
    });
    // Modo estudio (tabla nueva): las existentes no cambian, la migración no toca datos
    this.version(6).stores({
      studySessions: 'id, subjectId, startedAt',
    });
    // Sala Local: compañeros guardados (tabla nueva, la migración no toca datos)
    this.version(7).stores({
      roomContacts: 'deviceId, lastSeen, name',
    });
    // Campus virtual (tablas nuevas, ADR 019): las existentes no cambian, la migración no toca datos
    this.version(8).stores({
      campusEvents: 'uid, course, eventId',
      campusCourses: 'code, subjectId',
      campusConnection: 'id',
    });
    // Novedades del campus (tabla nueva, ADR 048): las existentes no cambian, la migración no toca datos
    this.version(9).stores({
      campusNews: 'id, at, eventId, course',
    });
    // Metadatos de Biblioteca (tabla nueva, ADR 049): las existentes no cambian, los binarios siguen en AgendaDocsCacheDB
    this.version(10).stores({
      subjectDocuments: 'id, subjectId, createdAt',
    });
    // Grabaciones para los avisos de la agenda (tabla nueva, ADR 051): las existentes no cambian
    this.version(11).stores({
      agendaSounds: 'id, createdAt',
    });
    // Historial de avisos (tabla nueva, ADR 054): las existentes no cambian
    this.version(12).stores({
      alertLog: 'id, at',
    });
  }
}

export const db = new AppDatabase();
