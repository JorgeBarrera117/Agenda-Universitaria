import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, Info, LogOut } from 'lucide-react';
import { SOFT_FLOATING_SHADOW } from './floatingStyles';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error' | 'exit';

export interface ContextualToastProps {
  message: string | null;
  variant?: ToastVariant;
  /** 'nav' deja espacio sobre la barra inferior en móvil; 'compact' se posiciona más cerca del borde inferior */
  bottomOffset?: 'nav' | 'compact';
  onClose?: () => void;
  /**
   * Milisegundos visible antes de ocultarse solo (llama a onClose). Por defecto según la variante;
   * 0 = se queda hasta que se toque o el componente que lo muestra lo quite.
   */
  durationMs?: number;
  /** Acción opcional junto al texto (p. ej. «Deshacer»). Con acción, el aviso dura al menos 6 s. */
  action?: ToastAction;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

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
export function inferToastVariant(message: string): ToastVariant {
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

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    border: string;
    iconBg: string;
    iconColor: string;
    /** Con Suave: chip del icono teñido sobre el papel, en vez del vidrio oscuro (ADR 021). */
    softIcon: string;
    IconComponent: React.FC<{ className?: string }>;
  }
> = {
  exit: {
    border: 'border-amber-400/35 dark:border-amber-400/30',
    iconBg: 'bg-amber-500/20 border border-amber-400/35',
    iconColor: 'text-amber-300',
    softIcon: 'soft:border-0 soft:bg-amber-500/15 soft:text-amber-700 soft:dark:text-amber-300',
    IconComponent: LogOut,
  },
  warning: {
    border: 'border-amber-400/35 dark:border-amber-400/30',
    iconBg: 'bg-amber-500/20 border border-amber-400/35',
    iconColor: 'text-amber-300',
    softIcon: 'soft:border-0 soft:bg-amber-500/15 soft:text-amber-700 soft:dark:text-amber-300',
    IconComponent: AlertTriangle,
  },
  error: {
    border: 'border-rose-400/40 dark:border-rose-400/35',
    iconBg: 'bg-rose-500/25 border border-rose-400/40',
    iconColor: 'text-rose-300',
    softIcon: 'soft:border-0 soft:bg-rose-500/15 soft:text-rose-700 soft:dark:text-rose-300',
    IconComponent: AlertTriangle,
  },
  success: {
    border: 'border-emerald-400/35 dark:border-emerald-400/30',
    iconBg: 'bg-emerald-500/20 border border-emerald-400/35',
    iconColor: 'text-emerald-300',
    softIcon: 'soft:border-0 soft:bg-emerald-500/15 soft:text-emerald-700 soft:dark:text-emerald-300',
    IconComponent: CheckCircle2,
  },
  info: {
    border: 'border-sky-400/35 dark:border-sky-400/30',
    iconBg: 'bg-sky-500/20 border border-sky-400/35',
    iconColor: 'text-sky-300',
    softIcon: 'soft:border-0 soft:bg-sky-500/15 soft:text-sky-700 soft:dark:text-sky-300',
    IconComponent: Info,
  },
};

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

  const style = VARIANT_STYLES[resolvedVariant];
  const Icon = style.IconComponent;

  const toastNode = (
    <div
      // Los errores se anuncian al momento (alert); lo demás, cuando el lector termina (status)
      role={resolvedVariant === 'error' ? 'alert' : 'status'}
      aria-live={resolvedVariant === 'error' ? 'assertive' : 'polite'}
      className={`fixed inset-x-0 z-[100] flex justify-center px-4 pointer-events-none ${
        bottomOffset === 'compact'
          ? 'bottom-[max(1.5rem,calc(env(safe-area-inset-bottom,0px)+1rem))]'
          : 'bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:bottom-8'
      }`}
    >
      <div
        onClick={onClose}
        // Con Suave: cápsula de papel con la sombra de los botones flotantes, sin vidrio oscuro
        className={`pointer-events-auto max-w-[92vw] sm:max-w-md bg-[#141923]/78 dark:bg-[#161C26]/80 backdrop-blur-xl text-[#F8FAFC] px-4 py-2.5 sm:px-5 sm:py-3 rounded-full shadow-[0_10px_32px_rgba(0,0,0,0.35)] border ${style.border} soft:border-transparent soft:bg-[var(--color-md-card-bg)] soft:text-[var(--color-md-on-surface)] soft:backdrop-blur-none ${SOFT_FLOATING_SHADOW} flex items-center justify-center gap-2.5 animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-200 cursor-pointer select-none`}
      >
        <span
          className={`w-6 h-6 rounded-full ${style.iconBg} ${style.softIcon} flex items-center justify-center shrink-0`}
        >
          <Icon className={`w-3.5 h-3.5 ${style.iconColor} soft:text-current stroke-[2.4]`} />
        </span>
        <span className="text-xs sm:text-sm font-semibold tracking-tight leading-snug text-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] soft:drop-shadow-none">
          {message}
        </span>
        {action && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              action.onClick();
              onClose?.();
            }}
            className="-my-1 -mr-2 ml-1 min-h-9 shrink-0 rounded-full px-3 text-xs font-black uppercase tracking-wide text-sky-300 transition-colors hover:bg-white/10 soft:text-[var(--color-md-primary)] soft:hover:bg-[var(--color-md-primary)]/[0.08] sm:text-13px"
          >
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
