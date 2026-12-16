import React, { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { Modal, ModalActions } from './Modal';
import { Button } from './atoms';

/** Botón delineado de peligro para una segunda acción (p. ej. «Eliminar las 5 fechas», «Salir sin guardar»). */
const SECONDARY_DANGER_BUTTON =
  'mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-[#BA1A1A] px-4 text-sm font-bold text-[#BA1A1A] transition-colors hover:bg-[#BA1A1A]/10 active:scale-[0.98] disabled:opacity-50 dark:border-[#FFB4AB] dark:text-[#FFB4AB] dark:hover:bg-[#FFB4AB]/10 [&>svg]:h-4 [&>svg]:w-4';

export interface ConfirmDialogProps {
  isOpen: boolean;
  /** Pregunta corta con el verbo de la acción: «¿Eliminar materia?». */
  title: string;
  /** Qué pasa exactamente: qué se borra, qué se conserva y si se puede deshacer. */
  children: React.ReactNode;
  /** El mismo verbo del título («Eliminar», «Quitar», «Salir»), nunca «Confirmar» o «Aceptar». */
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  /** Cancelar, la X, Escape, Atrás o tocar fuera. */
  onCancel: () => void;
  cancelLabel?: string;
  /** danger: borra o quita algo (rojo); primary: una acción normal (color del tema). */
  tone?: 'danger' | 'primary';
  /** Ícono de la acción; por defecto la papelera. También va junto al título si la acción no es de peligro. */
  confirmIcon?: React.ReactNode;
  /** Una segunda salida, delineada en rojo y a todo el ancho, encima de los botones. */
  secondaryAction?: { label: string; onClick: () => void | Promise<void>; icon?: React.ReactNode };
}

/**
 * Confirmación común de la app (ADR 020, conexión uniforme): el mismo diálogo para eliminar una
 * materia, un docente, un apunte, una clase o salir sin guardar.
 * - El foco empieza en «Cancelar» (efecto por defecto seguro): Intro o Espacio nunca borran por error.
 * - La acción dice su verbo y va a la derecha (en el teléfono, a todo el ancho junto al pulgar).
 * - Mientras la acción trabaja, los botones se bloquean y la acción muestra que está en curso.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  cancelLabel = 'Cancelar',
  tone = 'danger',
  confirmIcon,
  secondaryAction,
}) => {
  const [busy, setBusy] = useState(false);

  const run = async (action: () => void | Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  // Como la nativa: cada botón lleva su ícono (X para cancelar, el de la acción para confirmar) y el
  // título lleva el triángulo de advertencia si la acción borra o quita algo
  const actionIcon = confirmIcon ?? <Trash2 />;
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !busy && onCancel()}
      title={title}
      maxWidth="md"
      centered
      titleIcon={tone === 'danger' ? <AlertTriangle /> : actionIcon}
    >
      <div className="text-15px leading-[22px] text-[var(--color-md-on-surface-variant)] [&_strong]:text-[var(--color-md-on-surface)]">{children}</div>
      {secondaryAction && (
        <button type="button" className={SECONDARY_DANGER_BUTTON} disabled={busy} onClick={() => void run(secondaryAction.onClick)}>
          {secondaryAction.icon ?? actionIcon}
          {secondaryAction.label}
        </button>
      )}
      {/* Mismo ancho para los dos botones: antes, con etiquetas largas («Seguir editando» y «Salir sin
          guardar»), no cabían en 384 px y se salían por la izquierda */}
      <ModalActions layout="equal">
        <Button variant="ghost" size="sm" icon={<X />} onClick={onCancel} disabled={busy} data-autofocus>
          {cancelLabel}
        </Button>
        <Button variant={tone === 'danger' ? 'danger' : 'primary'} size="sm" icon={actionIcon} isLoading={busy} onClick={() => void run(onConfirm)}>
          {confirmLabel}
        </Button>
      </ModalActions>
    </Modal>
  );
};
