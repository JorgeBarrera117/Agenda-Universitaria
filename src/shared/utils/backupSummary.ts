import type { ParsedBackup } from './backupSchema';

/** Cuánto hay de cada cosa; `null` = la copia no trae esa parte y lo de ahora se queda. */
export interface BackupCounts {
  subjects: number;
  scheduleSlots: number;
  notes: number;
  professors: number;
  agendaEvents: number | null;
  documents: number | null;
  studySessions: number | null;
}

export interface BackupPreview {
  /** Cuándo se hizo la copia; null si no lo dice o la fecha no es válida. */
  exportedAt: Date | null;
  counts: BackupCounts;
  /** Trae nombre, foto, colores y papel tapiz. */
  hasPersonal: boolean;
}

export interface BackupComparisonRow {
  label: string;
  now: number;
  /** `null`: no viene en la copia, así que no cambia. */
  incoming: number | null;
}

/** Lo que trae una copia ya validada. No toca nada. */
export function describeBackup(parsed: unknown, backup: ParsedBackup, documents: number | null, hasPersonal: boolean): BackupPreview {
  const raw = (parsed as { exportedAt?: unknown }).exportedAt;
  const date = typeof raw === 'string' ? new Date(raw) : null;
  return {
    exportedAt: date && !Number.isNaN(date.getTime()) ? date : null,
    hasPersonal,
    counts: {
      subjects: backup.subjects.length,
      scheduleSlots: backup.scheduleSlots.length,
      notes: backup.notes.length,
      professors: backup.professors.length,
      agendaEvents: backup.agendaEvents?.length ?? null,
      documents,
      studySessions: backup.studySessions?.length ?? null,
    },
  };
}

/**
 * Nombre de la copia que se guarda antes de restaurar otra. Lleva la hora para no pisar la copia de hoy,
 * que puede ser justo la que se está restaurando (en Windows, el mismo nombre se sobrescribe).
 */
export function safetyCopyName(now: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return `agenda_universitaria_copia_completa_${day}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.json`;
}

const ROWS: readonly { key: keyof BackupCounts; label: string }[] = [
  { key: 'subjects', label: 'Materias' },
  { key: 'scheduleSlots', label: 'Clases del horario' },
  { key: 'agendaEvents', label: 'Actividades de la agenda' },
  { key: 'notes', label: 'Apuntes' },
  { key: 'documents', label: 'Archivos' },
  { key: 'professors', label: 'Docentes' },
  { key: 'studySessions', label: 'Sesiones de estudio' },
];

/** Lo de ahora frente a lo de la copia; lo que está vacío en los dos lados no se muestra. */
export function compareBackup(now: BackupCounts, incoming: BackupCounts): BackupComparisonRow[] {
  return ROWS.map(({ key, label }) => ({ label, now: now[key] ?? 0, incoming: incoming[key] })).filter((row) => row.now > 0 || (row.incoming ?? 0) > 0);
}
