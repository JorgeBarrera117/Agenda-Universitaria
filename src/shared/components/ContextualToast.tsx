import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CalendarArrowUp,
  ArchiveRestore,
  CheckCircle2,
  Copy,
  Download,
  Info,
  LogOut,
  Pencil,
  Plus,
  Save,
  Share2,
  SquareCheck,
  Trash2,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { SOFT_FLOATING_SHADOW } from './floatingStyles';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error' | 'exit';

export interface ContextualToastProps {
  message: string | null;
  variant?: ToastVariant;
  /** 'nav' deja espacio sobre la barra inferior en móvil; 'compact' se posiciona más cerca del borde inferior; 'composer', sobre la caja de escribir (también en PC) */
  bottomOffset?: 'nav' | 'compact' | 'composer';
  onClose?: () => void;
  /**
   * Milisegundos visible antes de ocultarse solo (llama a onClose). Por defecto según la variante;
   * 0 = se queda hasta que se toque o el componente que lo muestra lo quite.
   */
  durationMs?: number;
  /** Acción opcional junto al texto (p. ej. «Deshacer»). Con acción, el aviso dura al menos 6 s. */
  action?: ToastAction;
  /** Ícono de la operación. Si falta, se deduce del texto (`toastIcon`). */
  icon?: LucideIcon;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

/** Mostrar un aviso, con «Deshacer» u otra acción si hace falta. */
export type ShowToast = (message: string, action?: ToastAction) => void;

/** Tiempo de lectura según la importancia: los errores se quedan un poco más. */
const DEFAULT_DURATION_MS: Record<ToastVariant, number> = {
  success: 3500,
  info: 3500,
  exit: 2500,
  warning: 5000,
  error: 6000,
};

/**
 * Clasifica automáticamente el tipo de aviso contextual según su contenido semántico
 * cuando no se especifica explícitamente la variante.
 */
function inferToastVariant(message: string): ToastVariant {
  const lower = message.toLowerCase();

  if (lower.includes('salir de la aplicación') || lower.includes('presiona de nuevo')) {
    return 'exit';
  }
  if (
    lower.includes('error') ||
    lower.includes('no se pudo') ||
    lower.includes('denegado') ||
    lower.includes('no otorgados') ||
    lower.includes('inválido')
  ) {
    return 'error';
  }
  if (
    lower.includes('debes ') ||
    lower.includes('desactivado') ||
    lower.includes('intenta con') ||
    lower.includes('atención')
  ) {
    return 'warning';
  }
  if (
    lower.includes('éxito') ||
    lower.includes('correctamente') ||
    lower.includes('copiado') ||
    lower.includes('guardado') ||
    lower.includes('guardada') ||
    lower.includes('restaurado') ||
    lower.includes('programados') ||
    lower.includes('activados') ||
    lower.includes('vinculado') ||
    lower.includes('actualizado') ||
    lower.includes('actualizada') ||
    lower.includes('actualizados')
  ) {
    return 'success';
  }
  return 'info';
}

/**
 * Ícono de la operación que anuncia el aviso, como en la versión nativa (cada aviso lleva el símbolo
 * de lo que pasó: guardar, eliminar, copiar…). Se deduce del texto para no tocar cada llamada.
 */
function toastIcon(message: string, variant: ToastVariant): LucideIcon {
  const lower = message.toLowerCase();
  if (variant === 'exit') return LogOut;
  if (variant === 'error' || variant === 'warning') return AlertTriangle;
  if (/eliminad|se eliminó|se eliminaron|se borró|borrad|quitad|se quitó/.test(lower)) return Trash2;
  if (/marcad[ao] como (hech[ao]|rendido|listo)|hecha\.|completad/.test(lower)) return SquareCheck;
  if (/pasó a mañana/.test(lower)) return CalendarArrowUp;
  if (/copiad|portapapeles/.test(lower)) return Copy;
  if (/descarg/.test(lower)) return Download;
  if (/volvió a tus|restaurad|desarchiv/.test(lower)) return ArchiveRestore;
  if (/archivad/.test(lower)) return Archive;
  if (/compartid|se compartió|enviad/.test(lower)) return Share2;
  if (/se agregó|se agregaron|agregad|añadid|se importó|importad|nuev/.test(lower)) return Plus;
  if (/actualizad|editad|cambiad/.test(lower)) return Pencil;
  if (/guardad|se guardó/.test(lower)) return Save;
  return variant === 'success' ? CheckCircle2 : Info;
}

/**
 * Componente Canónico de Aviso Contextual Flotante (Snackbar / Toast M3 Translúcido).
 * Se renderiza mediante Portal en document.body para garantizar centrado horizontal absoluto
 * sin verse afectado por contenedores con transformaciones CSS.
 */
export const ContextualToast: React.FC<ContextualToastProps> = ({
  message,
  variant,
  bottomOffset = 'nav',
  onClose,
  durationMs,
  action,
  icon,
}) => {
  // onClose suele ser una función en línea (cambia en cada render): se lee desde una ref para que
  // el temporizador no se reinicie con cada render del componente que muestra el aviso
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const resolvedVariant = message ? (variant ?? inferToastVariant(message)) : 'info';
  const baseMs = durationMs ?? DEFAULT_DURATION_MS[resolvedVariant];
  // Con una acción hace falta tiempo para leer y alcanzar el botón (0 sigue significando «sin límite»)
  const visibleMs = action && baseMs > 0 ? Math.max(baseMs, 6000) : baseMs;

  // Se oculta solo (como el snackbar de Material Design 3); cada mensaje nuevo reinicia el tiempo
  useEffect(() => {
    if (!message || visibleMs <= 0) return;
    const timer = window.setTimeout(() => onCloseRef.current?.(), visibleMs);
    return () => window.clearTimeout(timer);
  }, [message, visibleMs]);

  if (!message) return null;

  const iconNode = React.createElement(icon ?? toastIcon(message, resolvedVariant), {
    'aria-hidden': true,
    className: 'h-[18px] w-[18px] shrink-0',
  });

  const toastNode = (
    <div
      // Los errores se anuncian al momento (alert); lo demás, cuando el lector termina (status)
      role={resolvedVariant === 'error' ? 'alert' : 'status'}
      data-toast=""
      aria-live={resolvedVariant === 'error' ? 'assertive' : 'polite'}
      className={`fixed inset-x-0 z-[100] flex justify-center px-4 pointer-events-none ${
        bottomOffset === 'compact'
          ? 'bottom-[max(1.5rem,calc(env(safe-area-inset-bottom,0px)+1rem))]'
          : bottomOffset === 'composer'
            ? 'bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))]'
            : 'bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:bottom-8'
      }`}
    >
      <div
        onClick={onClose}
        // Como la nativa: el aviso toma el fondo, la tinta y el borde del menú inferior (también su color
        // propio), y su ícono dice la operación
        className={`pointer-events-auto max-w-[92vw] sm:max-w-md bg-[var(--nav-fill)] text-[var(--nav-ink)] px-4 py-2.5 sm:px-5 sm:py-3 rounded-full border border-[color-mix(in_srgb,var(--nav-ink)_16%,transparent)] shadow-[0_10px_32px_rgba(0,0,0,0.3)] ${SOFT_FLOATING_SHADOW} flex items-center justify-center gap-2.5 animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-200 cursor-pointer select-none`}
      >
        {iconNode}
        <span className="text-xs sm:text-sm font-semibold tracking-tight leading-snug text-center">{message}</span>
        {action && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              action.onClick();
              onClose?.();
            }}
            className="hit-44 -my-1 -mr-2 ml-1 inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-black uppercase tracking-wide text-[var(--nav-ink)] underline-offset-2 transition-colors hover:bg-[color-mix(in_srgb,var(--nav-ink)_12%,transparent)] sm:text-13px"
          >
            {/^deshacer$/i.test(action.label) ? <Undo2 aria-hidden="true" className="h-4 w-4" /> : <ArrowRight aria-hidden="true" className="h-4 w-4" />}
            {action.label}
          </button>
        )}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(toastNode, document.body);
  }

  return toastNode;
};
