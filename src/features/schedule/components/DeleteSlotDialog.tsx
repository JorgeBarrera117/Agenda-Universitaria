import React from 'react';
import { Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { DAY_NAMES, type ScheduleSlot } from '../types';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';

interface DeleteSlotDialogProps {
  /** Clase a quitar; null = cerrado. */
  slot: ScheduleSlot | null;
  subjectName?: string;
  onCancel: () => void;
  onConfirm: (slot: ScheduleSlot) => Promise<void>;
}

/**
 * Confirmación para quitar una clase del horario (la usan el horario y la ficha de la materia).
 * Dice exactamente qué bloque se borra (día y horas): una materia suele tener varias clases y es
 * fácil confundir cuál se está quitando. La materia y sus apuntes no se tocan.
 */
export const DeleteSlotDialog: React.FC<DeleteSlotDialogProps> = ({ slot, subjectName, onCancel, onConfirm }) => {
  const formatter = useTimeFormatter();

  const handleConfirm = async () => {
    // ConfirmDialog bloquea los botones mientras se borra
    if (!slot) return;
    await onConfirm(slot);
  };

  return (
    <ConfirmDialog
      isOpen={slot !== null}
      title="¿Eliminar esta clase?"
      confirmLabel="Eliminar"
      confirmIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
      onConfirm={handleConfirm}
      onCancel={onCancel}
    >
      {slot && (
        <>
          Se quitará del horario la clase{subjectName ? <> de <strong>{subjectName}</strong></> : null} del{' '}
          <strong>
            {DAY_NAMES[slot.dayOfWeek].toLowerCase()}, {formatter.range(slot.startTime, slot.endTime)}
          </strong>
          . La materia y tus apuntes se conservan.
        </>
      )}
    </ConfirmDialog>
  );
};
