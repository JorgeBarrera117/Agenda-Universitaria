import React, { useCallback, useEffect, useImperativeHandle, useState } from 'react';
import { Check, Loader2, LogOut } from 'lucide-react';
import { ConfirmDialog } from '../ConfirmDialog';
import { ContextualToast } from '../ContextualToast';
import { PAGE_HEADER_PRIMARY_BUTTON, PageHeader } from '../PageHeader';
import { DETAIL_ASIDE_CLASS, DETAIL_COLUMNS_CLASS, DETAIL_PC_WIDTH_CLASS } from '../detail/DetailKit';
import { useBackButton, BACK_PRIORITY } from '../../hooks/useBackButton';
import { useExitTransition, MOTION_EXIT_MS } from '../../hooks/useExitTransition';
import { useAppSettings } from '../../../features/settings/hooks/useAppSettings';

export interface FormSheetHandle {
  /** Sale con la animación de cierre (p. ej. tras confirmar "Salir sin guardar"). */
  close: () => void;
}

interface FormSheetProps {
  title: string;
  subtitle?: string;
  /** Sale del formulario (flecha, Escape o botón físico de Android), tras la animación de cierre. */
  onBack: () => void;
  /** Guarda opcional: devuelve false para quedarse (p. ej. para pedir confirmación antes de salir). */
  onRequestBack?: () => boolean;
  /**
   * Hay cambios sin guardar: al salir (flecha, Esc o Atrás de Android) se pregunta «¿Salir sin
   * guardar?». Antes, materias, docentes, agenda y clases perdían lo escrito sin avisar.
   */
  dirty?: boolean;
  /** Qué se pierde, para el diálogo de salir. */
  discardMessage?: string;
  sheetRef?: React.Ref<FormSheetHandle>;
  backLabel: string;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  isSubmitting?: boolean;
  submitDisabled?: boolean;
  error?: string | null;
  onDismissError?: () => void;
  backPriority?: number;
  /** Vista previa en vivo (tarjeta de identidad compacta) que se actualiza mientras se escribe. */
  preview?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Hoja de formulario M3 compartida por los formularios de creación/edición:
 * encabezado fijo con el estilo de Ajustes (atrás · título · acción primaria) y una superficie continua
 * con secciones separadas por divisores, sin tarjetas anidadas.
 */
export const FormSheet: React.FC<FormSheetProps> = ({
  title,
  subtitle,
  onBack,
  onRequestBack,
  dirty = false,
  discardMessage = 'Se perderán los cambios que escribiste en este formulario.',
  sheetRef,
  backLabel,
  onSubmit,
  submitLabel,
  isSubmitting = false,
  submitDisabled = false,
  error,
  onDismissError,
  backPriority = BACK_PRIORITY.MODAL,
  preview,
  children,
}) => {
  const { isClosing, runExit } = useExitTransition(MOTION_EXIT_MS.sheet);
  const { settings } = useAppSettings();
  // Suave (ADR 021): cada FormSection es su propia tarjeta; aquí solo se apilan con aire entre ellas
  const isSoft = settings.cardSurfaceStyle === 'soft';

  const exit = useCallback(() => runExit(onBack), [runExit, onBack]);

  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const requestBack = useCallback(() => {
    if (onRequestBack && !onRequestBack()) return;
    if (dirty && !isSubmitting) {
      setConfirmDiscard(true);
      return;
    }
    exit();
  }, [onRequestBack, dirty, isSubmitting, exit]);

  useImperativeHandle(sheetRef, () => ({ close: exit }), [exit]);

  useBackButton(() => {
    requestBack();
    return true;
  }, backPriority, true);

  // Escape vuelve atrás, salvo que lo esté usando un diálogo o un menú abierto encima
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"], [role="menu"], [role="listbox"]')) return;
      requestBack();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [requestBack]);

  return (
    <>
    <form
      onSubmit={onSubmit}
      noValidate
      className={`mx-auto w-full max-w-3xl pb-10 ${preview ? DETAIL_PC_WIDTH_CLASS : ''} ${isClosing ? 'm3-sheet-exit' : 'm3-sheet-enter'}`}
    >
      {/* Encabezado fijo con el estilo de Ajustes: volver · título · Guardar (envía el formulario) */}
      <PageHeader
        title={title}
        subtitle={subtitle}
        onBack={requestBack}
        backLabel={backLabel}
        className="-mx-4 mb-1"
        actions={
          <button type="submit" disabled={isSubmitting || submitDisabled} className={PAGE_HEADER_PRIMARY_BUTTON}>
            {isSubmitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="h-3.5 w-3.5 stroke-[2.8]" aria-hidden="true" />
            )}
            <span>{isSubmitting ? 'Guardando…' : submitLabel}</span>
          </button>
        }
      />

      <ContextualToast
        message={error ?? null}
        variant="error"
        bottomOffset="compact"
        // El error dice qué corregir: se queda hasta tocarlo o volver a guardar (a los 6 s se perdía)
        durationMs={0}
        onClose={() => onDismissError?.()}
      />

      {/* En PC, como las fichas: la vista previa a la izquierda (fija) y las secciones a la derecha */}
      <div className={preview ? DETAIL_COLUMNS_CLASS : ''}>
        {preview && (
          <div className={`mb-3 lg:mb-0 ${DETAIL_ASIDE_CLASS}`} aria-label="Vista previa">
            {preview}
          </div>
        )}

        <div
          className={
            isSoft
              ? 'min-w-0 space-y-3 text-[var(--color-md-on-surface)]'
              : 'md-card min-w-0 divide-y divide-[var(--color-md-outline-variant)] overflow-hidden rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] text-[var(--color-md-on-surface)] shadow-xs'
          }
        >
          {children}
        </div>
      </div>
    </form>

    {/* Siempre montado para que el diálogo también anime su salida; fuera del <form> para no enviarlo */}
    <ConfirmDialog
      isOpen={confirmDiscard}
      title="¿Salir sin guardar?"
      cancelLabel="Seguir editando"
      confirmLabel="Salir sin guardar"
      confirmIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
      onConfirm={() => {
        setConfirmDiscard(false);
        exit();
      }}
      onCancel={() => setConfirmDiscard(false)}
    >
      {discardMessage}
    </ConfirmDialog>
    </>
  );
};
