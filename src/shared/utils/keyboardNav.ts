import type React from 'react';

export interface RovingNavOptions {
  /** Si se permite envolver del último al primero y viceversa (por defecto true). */
  loop?: boolean;
  /** Incluye flechas arriba/abajo además de izquierda/derecha (por defecto true). */
  vertical?: boolean;
}

/**
 * Calcula el índice siguiente para navegación tipo "roving tabindex" (pestañas, radiogroups).
 * Devuelve `null` si la tecla no corresponde a navegación.
 */
export function resolveRovingIndex(
  key: string,
  currentIndex: number,
  total: number,
  options: RovingNavOptions = {}
): number | null {
  if (total <= 0) return null;
  const { loop = true, vertical = true } = options;

  if (key === 'Home') return 0;
  if (key === 'End') return total - 1;

  const isNext = key === 'ArrowRight' || (vertical && key === 'ArrowDown');
  const isPrev = key === 'ArrowLeft' || (vertical && key === 'ArrowUp');
  if (!isNext && !isPrev) return null;

  const delta = isNext ? 1 : -1;
  if (loop) return (currentIndex + delta + total) % total;
  return Math.max(0, Math.min(total - 1, currentIndex + delta));
}

/**
 * Manejador reutilizable para `onKeyDown` en grupos de pestañas o segmentos horizontales.
 */
export function handleRovingKeyDown(
  event: React.KeyboardEvent,
  currentIndex: number,
  total: number,
  onSelectIndex: (nextIndex: number) => void,
  options?: RovingNavOptions
): void {
  const nextIndex = resolveRovingIndex(event.key, currentIndex, total, options);
  if (nextIndex === null) return;
  event.preventDefault();
  onSelectIndex(nextIndex);
}
