import type { CSSProperties } from 'react';
import { Edit2, FilePlus2, FolderOpen, Trash2, Video } from 'lucide-react';
import type { KebabMenuItem } from '../../../shared/components/M3KebabMenu';
import type { Professor } from '../../professors/types';
import type { Subject } from '../../subjects/types';
import type { CurrentClassPulse } from '../hooks/useCampusPulse';
import type { ScheduleSlot } from '../types';
import type { ClassMeeting } from '../utils/classMeeting';

/**
 * En qué momento está una clase de hoy; null si es de otro día o aún falta y no es la próxima. `off`: ese día
 * es libre en la agenda y no se da.
 */
export type ClassState = 'now' | 'next' | 'done' | 'off' | null;

/** Lo que muestran las dos tarjetas de una clase (Semana y Día), calculado una sola vez con las mismas reglas. */
export interface ClassCardInfo {
  slot: ScheduleSlot;
  subject?: Subject;
  /** El docente de la clase o, si no tiene uno propio, el titular de la materia. */
  professor?: Professor;
  isVirtual: boolean;
  /** Aula con edificio, o «Virtual · Zoom»; null si no hay datos. */
  place: string | null;
  meeting: ClassMeeting | null;
  state: ClassState;
  /** Avance, solo si está en curso. */
  progress: CurrentClassPulse | null;
  /** Minutos libres desde la clase anterior del mismo día (0 si no se muestra). */
  freeBefore: number;
  previousEnd: string | null;
}

export interface ClassCardActions {
  onOpenSubject?: (subjectId: string) => void;
  onTakeNote?: (subjectId: string) => void;
  onOpenFiles: (subject: Subject) => void;
  onJoin: (meeting: ClassMeeting) => void;
  onEdit: (slot: ScheduleSlot) => void;
  onDelete: (slot: ScheduleSlot) => void;
}

/** Contorno y relleno de la clase en curso, igual en las dos vistas. */
export const NOW_CARD_CLASS = 'ring-[1.5px] ring-inset ring-[var(--color-md-primary)]';
export const NOW_CARD_STYLE: CSSProperties = {
  background: 'color-mix(in srgb, var(--color-md-primary-container) 70%, var(--md-card-surface))',
  borderColor: 'var(--color-md-primary)',
};

const MENU_ICON = 'h-3.5 w-3.5 text-[var(--color-md-primary)]';

/**
 * Opciones del menú ⋮ de una clase, siempre en el mismo orden: usarla, cambiarla y, al final, eliminarla.
 * `full` incluye lo que en la vista Día ya está a la vista como botón.
 */
export function classMenuItems(info: ClassCardInfo, actions: ClassCardActions, full: boolean): KebabMenuItem[] {
  const { slot, subject, meeting } = info;
  const { onTakeNote } = actions;
  const items: KebabMenuItem[] = [];
  if (full) {
    if (meeting) items.push({ id: 'join', label: meeting.label, icon: <Video className={MENU_ICON} />, onClick: () => actions.onJoin(meeting) });
    if (onTakeNote) items.push({ id: 'notes', label: 'Tomar apunte', icon: <FilePlus2 className={MENU_ICON} />, onClick: () => onTakeNote(slot.subjectId) });
    if (subject) items.push({ id: 'files', label: 'Ver archivos', icon: <FolderOpen className={MENU_ICON} />, onClick: () => actions.onOpenFiles(subject) });
  }
  items.push(
    { id: 'edit', label: 'Editar clase', icon: <Edit2 className={MENU_ICON} />, onClick: () => actions.onEdit(slot) },
    { id: 'delete', label: 'Eliminar clase', icon: <Trash2 className="h-3.5 w-3.5" />, variant: 'destructive', onClick: () => actions.onDelete(slot) },
  );
  return items;
}
