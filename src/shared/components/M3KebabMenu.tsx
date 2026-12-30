import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, MoreVertical } from 'lucide-react';
import { useBackButton, BACK_PRIORITY } from '../hooks/useBackButton';
import { useExitTransition, MOTION_EXIT_MS } from '../hooks/useExitTransition';
import { FLOATING_SURFACE_SHADOW } from './floatingStyles';

export interface KebabMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: 'default' | 'primary' | 'destructive';
  disabled?: boolean;
}

export interface M3KebabMenuProps {
  items: KebabMenuItem[];
  ariaLabel?: string;
  className?: string;
  /** Alineación horizontal del menú flotante respecto al disparador */
  align?: 'left' | 'right';
  /** Obsoleta: el disparador mide siempre 36 px con zona táctil de 44 px (auditoría de diseño). */
  size?: 'sm' | 'md';
  /**
   * Con texto, el disparador es un botón tonal M3 con ícono, etiqueta y flecha (▾). Así se
   * reconoce como botón: para menús importantes y sueltos, no dentro de tarjetas.
   */
  label?: string;
  /** Ícono del botón con texto (por defecto, los tres puntos). */
  icon?: React.ReactNode;
  /**
   * Reemplaza el estilo del disparador: con texto, el tonal (p. ej. botón flotante de color sólido);
   * sin texto, el tamaño y el color del círculo (p. ej. los botones crema del Estudio).
   */
  triggerClassName?: string;
  triggerStyle?: React.CSSProperties;
  /**
   * Encabezado del menú (como en la app nativa): el nombre de lo que se va a tocar, una línea de
   * contexto y el color de su materia o apartado. Así no se borra o edita lo que no era.
   */
  title?: string;
  subtitle?: string;
  accent?: string;
}

/** Medidas del menú desplegado, para calcular hacia dónde abre. */
const MENU_WIDTH = 256;
const ITEM_HEIGHT = 52;
const HEADER_HEIGHT = 62;

/**
 * M3KebabMenu - Menú contextual canónico Material Design 3 de 3 puntos (⋮ / Overflow Menu).
 * 
 * Diseñado bajo principios de ergonomía móvil (UI/UX Pro Max):
 * 1. Renderizado vía React Portal (createPortal en document.body) para inmunidad absoluta
 *    contra overflow:hidden, clipping de tarjetas, scrollbars y z-index stacking context traps.
 * 2. Mínimo 44x44px touch target envolvente para cumplir WCAG 2.1 AA.
 * 3. Posicionamiento inteligente (Smart Flip vertical y horizontal) con coordenadas fijas.
 * 4. Integración con botón Atrás de Android (useBackButton prioridad 85) y tecla Escape.
 * 5. Cierre reactivo al hacer scroll exterior para evitar desacople de capas en móviles.
 * 6. Clic derecho (o pulsación larga) en cualquier parte de su tarjeta (`data-context-host`): el mismo
 *    menú, junto al cursor (ADR 056).
 */
export const M3KebabMenu: React.FC<M3KebabMenuProps> = ({
  items,
  ariaLabel = 'Más opciones',
  className = '',
  align = 'right',
  label,
  icon,
  triggerClassName,
  triggerStyle,
  title,
  subtitle,
  accent,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [openDirection, setOpenDirection] = useState<'down' | 'up'>('down');
  const triggerRef = useRef<HTMLButtonElement>(null);
  /** Dónde se hizo clic derecho; null si se abrió con el ⋮. */
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { isClosing, runExit } = useExitTransition(MOTION_EXIT_MS.menu);
  // Lo destructivo va separado del resto por un divisor (proximidad): no queda pegado a «Editar»
  const firstDangerIndex = items.findIndex((item) => item.variant === 'destructive');
  const hasDangerDivider = firstDangerIndex > 0;
  // Cierre con animación de salida; el portal se desmonta al terminar
  const closeMenu = useCallback(() => runExit(() => setIsOpen(false)), [runExit]);

  // Cerrar menú con el botón físico "Atrás" de Android si está desplegado
  useBackButton(
    () => {
      closeMenu();
      return true;
    },
    BACK_PRIORITY.MODAL + 5, // Prioridad 85: superior a modales estándar
    isOpen
  );

  // Calcular coordenadas de pantalla precisas en el viewport para el Portal flotante
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const pointer = pointerRef.current;
    const rect = pointer ? new DOMRect(pointer.x, pointer.y, 0, 0) : triggerRef.current.getBoundingClientRect();

    const menuWidth = MENU_WIDTH; // «Archivos vinculados (0)» entra entero también en el teléfono
    const menuHeight = items.length * ITEM_HEIGHT + 16 + (hasDangerDivider ? 9 : 0) + (title ? HEADER_HEIGHT : 0);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    // Si hay menos espacio abajo que la altura del menú y más espacio arriba, abrir hacia arriba
    const shouldOpenUp = spaceBelow < menuHeight && spaceAbove > spaceBelow;
    setOpenDirection(shouldOpenUp ? 'up' : 'down');

    // Coordenada Top (con margen de seguridad de 8px del borde de pantalla)
    const top = shouldOpenUp
      ? Math.max(8, rect.top - menuHeight - 6)
      : Math.min(window.innerHeight - menuHeight - 8, rect.bottom + 6);

    // Coordenada Left (alineación derecha por defecto)
    let left: number;
    if (align === 'right' && !pointer) {
      left = rect.right - menuWidth;
    } else {
      left = rect.left;
    }
    // Mantener siempre dentro de los bordes visibles del viewport
    left = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, left));

    setCoords({ top, left });
  }, [align, items.length, hasDangerDivider, title]);

  // Clic derecho en la tarjeta: el mismo menú, donde está el cursor
  useEffect(() => {
    const host = triggerRef.current?.closest<HTMLElement>('[data-context-host]');
    if (!host) return;
    const handleContextMenu = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Los campos de texto y los enlaces conservan su menú (pegar, copiar la dirección…)
      if (event.defaultPrevented || target.closest('input, textarea, a[href], [contenteditable="true"]')) return;
      event.preventDefault();
      pointerRef.current = { x: event.clientX, y: event.clientY };
      updatePosition();
      setIsOpen(true);
    };
    host.addEventListener('contextmenu', handleContextMenu);
    return () => host.removeEventListener('contextmenu', handleContextMenu);
  }, [updatePosition]);

  // Manejo de eventos de cierre (clic fuera, escape, resize, scroll)
  useEffect(() => {
    if (!isOpen) return;

    updatePosition();

    const handleResize = () => updatePosition();

    const handleScroll = (e: Event) => {
      // Si el scroll ocurre dentro del propio menú, no cerrarlo
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      closeMenu();
    };

    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        closeMenu();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        triggerRef.current?.focus({ preventScroll: true });
        closeMenu();
      }
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, { capture: true });
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, updatePosition, closeMenu]);

  const toggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isOpen) {
      pointerRef.current = null;
      updatePosition();
      setIsOpen(true);
    } else {
      closeMenu();
    }
  };

  const handleItemClick = (e: React.MouseEvent, item: KebabMenuItem) => {
    e.stopPropagation();
    if (item.disabled) return;
    // El foco vuelve al ⋮ antes de la acción: así, si la acción abre un diálogo, al cerrarlo el foco
    // regresa aquí y no se pierde en la página (WCAG 2.4.3; bitácora de mejoras continuas)
    triggerRef.current?.focus({ preventScroll: true });
    closeMenu();
    item.onClick();
  };

  // Un solo tamaño en toda la app (auditoría de diseño, hallazgo 01): círculo de 36 px con zona táctil
  // de 44 px (el mínimo de Apple) e ícono de 18 px. La prop `size` ya no cambia nada.
  const triggerSizeClasses = 'w-9 h-9';
  const iconSizeClasses = 'w-[18px] h-[18px]';

  return (
    <div
      className={`relative inline-flex items-center justify-center ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {label ? (
        /* Botón tonal con texto (M3 filled tonal button): se entiende sin adivinar */
        <button
          ref={triggerRef}
          type="button"
          onClick={toggleMenu}
          aria-label={ariaLabel}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          style={triggerStyle}
          className={`inline-flex items-center gap-1.5 transition-all duration-150 ease-out active:scale-95 ${
            triggerClassName ??
            `h-10 rounded-full pl-3.5 pr-3 text-sm font-semibold ${
              isOpen
                ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] shadow-2xs'
                : 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)] hover:shadow-2xs hover:brightness-[0.97]'
            }`
          }`}
        >
          <span className="flex h-4 w-4 items-center justify-center [&>svg]:h-4 [&>svg]:w-4" aria-hidden="true">
            {icon ?? <MoreVertical />}
          </span>
          <span>{label}</span>
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      ) : (
        /* Botón de ícono con contenedor tonal suave: el círculo indica que se puede tocar */
        <button
          ref={triggerRef}
          type="button"
          onClick={toggleMenu}
          aria-label={ariaLabel}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          className={`relative flex items-center justify-center rounded-full transition-all duration-150 ease-out cursor-pointer active:scale-95 ${
            triggerClassName ??
            `${triggerSizeClasses} ${isOpen
              ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] shadow-2xs'
              : // Con Suave, solo el ⋮ sobre el papel; el velo aparece al pasar el cursor (ADR 021)
                'bg-[var(--color-md-on-surface)]/[0.07] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-on-surface)]/[0.12] soft:bg-transparent soft:text-[var(--color-md-on-surface-variant)] soft:hover:bg-[var(--color-md-on-surface)]/[0.08] soft:hover:text-[var(--color-md-on-surface)]'
            }`
          }`}
        >
          {/* Zona táctil invisible de 44×44 px (36 + 4 por lado), también en PC */}
          <span className="absolute -inset-1 rounded-full" aria-hidden="true" />
          <MoreVertical className={iconSizeClasses} />
        </button>
      )}

      {/* Menú Desplegable Renderizado en Portal Fuera de la Tarjeta (Inmune a overflow:hidden) */}
      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={ariaLabel}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${MENU_WIDTH}px`,
              maxWidth: 'calc(100vw - 20px)',
              zIndex: 9999,
            }}
            className={`bg-[var(--color-md-card-bg)] border border-[var(--color-md-outline-variant)] rounded-3xl ${FLOATING_SURFACE_SHADOW} p-1.5 space-y-0.5 select-none soft:border-[color-mix(in_srgb,var(--color-md-card-bg),#000_12%)] dark:soft:border-[color-mix(in_srgb,var(--color-md-card-bg),#fff_10%)] ${isClosing ? 'm3-menu-exit' : 'm3-menu-enter'} ${
              openDirection === 'up'
                ? align === 'right' ? 'origin-bottom-right' : 'origin-bottom-left'
                : align === 'right' ? 'origin-top-right' : 'origin-top-left'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {title && (
              <>
                <div className="flex items-center gap-2.5 px-3 pb-2 pt-1.5">
                  {accent && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: accent }} />}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[15px] font-bold leading-5 text-[var(--color-md-on-surface)]">{title}</p>
                    {subtitle && <p className="truncate text-13px leading-[18px] text-[var(--color-md-on-surface-variant)]">{subtitle}</p>}
                  </div>
                </div>
                <div role="separator" className="mx-2 mb-1 h-px bg-[var(--color-md-outline-variant)]" />
              </>
            )}
            {items.map((item, index) => {
              const isDestructive = item.variant === 'destructive';
              const isPrimary = item.variant === 'primary';

              return (
                <React.Fragment key={item.id}>
                  {hasDangerDivider && index === firstDangerIndex && (
                    <div role="separator" className="mx-2 my-1 h-px bg-[var(--color-md-outline-variant)]" />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={(e) => handleItemClick(e, item)}
                    className={`w-full flex min-h-[52px] sm:min-h-11 items-center gap-3 px-2.5 py-1.5 rounded-2xl text-15px font-semibold transition-colors text-left cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed select-none active:scale-[0.98] ${
                      isDestructive
                        ? 'text-[var(--color-md-error)] hover:bg-[var(--color-md-error)]/10'
                        : isPrimary
                        ? 'text-[var(--color-md-primary)] hover:bg-[var(--color-md-primary-container)]'
                        : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-on-surface)]/[0.06]'
                    }`}
                  >
                    {/* Cada acción con su ícono en una baldosa; lo que borra, en baldosa roja (como la nativa) */}
                    <span
                      aria-hidden="true"
                      className={`shrink-0 flex items-center justify-center w-8 h-8 rounded-xl [&>svg]:w-[17px] [&>svg]:h-[17px] [&>svg]:text-inherit ${
                        isDestructive
                          ? 'bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)]'
                          : isPrimary
                          ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                          : 'bg-[var(--color-md-on-surface)]/[0.07] text-[var(--color-md-on-surface)]'
                      }`}
                    >
                      {item.icon ?? <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                    </span>
                    <span className="truncate flex-1">{item.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
};
