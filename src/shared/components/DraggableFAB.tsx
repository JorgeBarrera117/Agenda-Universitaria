import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Plus } from 'lucide-react';
import {
  FAB_BUTTON_SIZE as BUTTON_SIZE,
  FAB_DOCK_EVENT,
  FAB_EDGE_OFFSET as EDGE_OFFSET,
  FAB_SAFE_TOP as SAFE_TOP,
  FAB_STORAGE_KEY,
  fabDockedPosition,
  fabViewportWidth,
  fabSafeBottom,
  readFabDock,
  useFabBottomReserve,
  type DockPosition,
} from './fabLayout';
import { AREA_COLOR, areaStyle, SOFT_FLOATING_SHADOW } from './floatingStyles';
import { useNavActionSlot } from './navActionSlot';
import { useCreateAction } from '../navigation/createAction';

export type FABColorScheme =
  | 'schedule'
  | 'agenda'
  | 'subjects'
  | 'professors'
  | 'notes'
  | 'documents'
  | 'study'
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'purple';

const FAB_THEMES: Record<
  FABColorScheme,
  {
    bg: string;
    text: string;
    shadow: string;
    dragRing: string;
  }
> = {
  schedule: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  agenda: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  study: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  documents: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  blue: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  subjects: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  emerald: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  professors: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  amber: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  notes: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
  purple: {
    bg: 'bg-[var(--color-md-accent)]',
    text: 'text-[var(--color-md-on-accent)]',
    shadow: 'shadow-[0_6px_16px_rgba(0,0,0,0.28),0_2px_4px_rgba(0,0,0,0.2)]',
    dragRing: 'ring-4 ring-[var(--color-md-accent-container)]',
  },
};

interface DraggableFABProps {
  onClick: () => void;
  label: string;
  icon?: React.ReactNode;
  colorScheme?: FABColorScheme;
  className?: string;
}

export const DraggableFAB: React.FC<DraggableFABProps> = ({
  onClick,
  label,
  icon,
  colorScheme = 'schedule',
  className = '',
}) => {
  // `Ctrl + N` crea lo mismo que este botón
  useCreateAction(onClick);
  const currentTheme = FAB_THEMES[colorScheme] || FAB_THEMES.schedule;
  // Hueco del menú inferior (teléfono): ahí va el botón en vez de flotar
  const navSlot = useNavActionSlot();
  // Cada apartado con color propio (Horario, Agenda, Materias, Docentes, Apuntes y Archivos) usa el
  // mismo color que su botón de agregar de la cabecera y su selector (ADR 020, conexión uniforme)
  const areaColor = colorScheme in AREA_COLOR ? AREA_COLOR[colorScheme as keyof typeof AREA_COLOR] : null;
  // Todo del color del área, también con Suave: sin aro de tinta (se veía como un contorno negro). El
  // contorno es un tono más claro del mismo color
  const fabColors = areaColor ? 'bg-[var(--area)] text-white' : `${currentTheme.bg} ${currentTheme.text}`;
  // Dimensiones del viewport
  const [viewport, setViewport] = useState({
    width: typeof window !== 'undefined' ? fabViewportWidth() : 390,
    height: typeof window !== 'undefined' ? window.innerHeight : 844,
  });

  // Cargar posición inicial guardada en localStorage o usar posición por defecto (inferior derecha)
  // Por defecto: apegado al borde derecho, justo sobre la barra de navegación inferior (~80% de altura)
  const [dock, setDock] = useState<DockPosition>(readFabDock);
  // Espacio para lo que flota debajo (la cápsula de la sección, ver fabLayout.ts)
  const bottomReserve = useFabBottomReserve();

  // Estado de arrastre activo y estado de espera de activación segura (previene clics fantasma o por error)
  const [isDragging, setIsDragging] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const actionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blockGhostClickUntilRef = useRef<number>(0);

  // Interceptor en fase de captura para bloquear cualquier "Ghost Click" sobre elementos debajo del botón flotante
  useEffect(() => {
    const swallowGhostClick = (e: MouseEvent) => {
      if (performance.now() < blockGhostClickUntilRef.current) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    window.addEventListener('click', swallowGhostClick, true);
    return () => {
      window.removeEventListener('click', swallowGhostClick, true);
      if (actionTimerRef.current) {
        clearTimeout(actionTimerRef.current);
      }
    };
  }, []);

  // Límite inferior seguro (sobre la barra de navegación móvil cuando vw < 768px, o cerca del borde inferior en horizontal/PC)
  const getSafeBottom = useCallback(
    (vh: number, vw = viewport.width) => fabSafeBottom(vh, vw, bottomReserve),
    [viewport.width, bottomReserve]
  );

  // Cálculo de posición docked en reposo
  const getDockedPosition = useCallback(
    (d: DockPosition, vw = viewport.width, vh = viewport.height) => fabDockedPosition(d, vw, vh, bottomReserve),
    [viewport.width, viewport.height, bottomReserve]
  );

  /** Dónde está el botón mientras se arrastra (para soltarlo en el borde más cercano). */
  const livePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Mientras se arrastra, la cápsula que lo une con lo de debajo (FabCapsule) se aparta
  useEffect(() => {
    if (!isDragging) return;
    const root = document.documentElement;
    root.setAttribute('data-fab-dragging', 'true');
    return () => root.removeAttribute('data-fab-dragging');
  }, [isDragging]);

  // Referencias para capturar coordenadas y tiempo del puntero con seguimiento 1:1
  const pointerStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    initialBtnX: number;
    initialBtnY: number;
    startTime: number;
    hasDragged: boolean;
  } | null>(null);

  // Escuchar redimensionamiento de pantalla y sincronización entre pestañas
  useEffect(() => {
    const handleResize = () => {
      setViewport({
        width: fabViewportWidth(),
        height: window.innerHeight,
      });
    };

    const handleSync = (e: Event) => {
      const custom = e as CustomEvent<DockPosition>;
      if (custom.detail) {
        setDock(custom.detail);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener(FAB_DOCK_EVENT, handleSync);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener(FAB_DOCK_EVENT, handleSync);
    };
  }, []);

  // Posición en reposo. Mientras se arrastra, el botón se mueve escribiendo en el DOM (handlePointerMove):
  // este valor no cambia y React no toca el transform
  const dockedCoords = getDockedPosition(dock);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    // Aceptar solo clic principal o touch
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (isActivating) return;

    e.stopPropagation();

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    const vw = fabViewportWidth();
    const vh = window.innerHeight;
    const startCoords = getDockedPosition(dock, vw, vh);
    livePosRef.current = startCoords;

    pointerStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      initialBtnX: startCoords.x,
      initialBtnY: startCoords.y,
      startTime: performance.now(),
      hasDragged: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pointerStartRef.current) return;

    e.stopPropagation();

    const deltaX = e.clientX - pointerStartRef.current.pointerX;
    const deltaY = e.clientY - pointerStartRef.current.pointerY;
    const distance = Math.hypot(deltaX, deltaY);

    // Umbral de discriminación: si se mueve más de 8px se considera arrastre, no tap
    if (distance > 8 || pointerStartRef.current.hasDragged) {
      if (!pointerStartRef.current.hasDragged) {
        pointerStartRef.current.hasDragged = true;
        setIsDragging(true);
      }

      const vw = fabViewportWidth();
      const vh = window.innerHeight;
      const sBottom = getSafeBottom(vh, vw);

      const targetX = pointerStartRef.current.initialBtnX + deltaX;
      const targetY = pointerStartRef.current.initialBtnY + deltaY;

      // Restricción vertical y horizontal dentro de la pantalla real
      const clampedY = Math.min(Math.max(targetY, SAFE_TOP), sBottom);
      const clampedX = Math.min(
        Math.max(targetX, EDGE_OFFSET),
        Math.max(EDGE_OFFSET, vw - BUTTON_SIZE - EDGE_OFFSET)
      );

      livePosRef.current = { x: clampedX, y: clampedY };

      // Actualización directa en el DOM (0ms latencia, 60/120 FPS reales siguiendo el dedo/mouse)
      if (btnRef.current) {
        btnRef.current.style.transition = 'none';
        btnRef.current.style.transform = `translate3d(${Math.round(clampedX)}px, ${Math.round(clampedY)}px, 0)`;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!pointerStartRef.current) return;

    e.stopPropagation();
    e.preventDefault();

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    const { hasDragged, startTime } = pointerStartRef.current;
    const pressDuration = performance.now() - startTime;
    pointerStartRef.current = null;

    // Activar escudo contra clics fantasma durante 400ms para que ningún elemento debajo se presione por error
    blockGhostClickUntilRef.current = performance.now() + 400;

    if (!hasDragged) {
      setIsDragging(false);

      // Si mantuvo presionado más de 420ms sin moverse (intento de agarre cancelado), no disparar acción por error
      if (pressDuration > 420) {
        return;
      }

      // Tiempo de espera de seguridad (220ms) antes de ejecutar la acción para absorber el toque
      // y evitar que elementos de la vista siguiente o inferior se presionen accidentalmente
      setIsActivating(true);
      if (actionTimerRef.current) {
        clearTimeout(actionTimerRef.current);
      }
      actionTimerRef.current = setTimeout(() => {
        setIsActivating(false);
        actionTimerRef.current = null;
        onClick();
      }, 220);
      return;
    }

    // Si hubo arrastre, encajar suavemente contra el borde izquierdo o derecho más cercano
    const vw = fabViewportWidth();
    const vh = window.innerHeight;
    const finalPos = livePosRef.current;

    const btnCenterX = finalPos.x + BUTTON_SIZE / 2;
    const screenMidX = vw / 2;
    const newSide: 'left' | 'right' = btnCenterX < screenMidX ? 'left' : 'right';

    // Se guarda dónde lo soltó sin contar la cápsula de esta sección: si lo lleva hasta abajo, en
    // las secciones sin nada debajo (Agenda) también queda abajo del todo
    const clampedY = Math.min(Math.max(finalPos.y, SAFE_TOP), fabSafeBottom(vh, vw, 0));
    const newYRatio = clampedY / vh;

    const newDock: DockPosition = {
      side: newSide,
      yRatio: Number(newYRatio.toFixed(3)),
    };

    const snapCoords = getDockedPosition(newDock, vw, vh);
    livePosRef.current = snapCoords;

    if (btnRef.current) {
      btnRef.current.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
      btnRef.current.style.transform = `translate3d(${Math.round(snapCoords.x)}px, ${Math.round(snapCoords.y)}px, 0)`;
    }

    setViewport({ width: vw, height: vh });
    setDock(newDock);
    setIsDragging(false);

    try {
      localStorage.setItem(FAB_STORAGE_KEY, JSON.stringify(newDock));
      window.dispatchEvent(
        new CustomEvent(FAB_DOCK_EVENT, { detail: newDock })
      );
    } catch {}
  };

  const handlePointerCancel = () => {
    pointerStartRef.current = null;
    setIsDragging(false);
    if (btnRef.current) {
      const resetCoords = getDockedPosition(dock, fabViewportWidth(), window.innerHeight);
      btnRef.current.style.transition = 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)';
      btnRef.current.style.transform = `translate3d(${Math.round(resetCoords.x)}px, ${Math.round(resetCoords.y)}px, 0)`;
    }
  };

  const fabElement = (
    <div
      className={
        // En pantallas anchas aparece solo tras desplazarse: lo decide el CSS (variante scrolled:,
        // ver useScrolledAttribute) para no volver a dibujar el botón cada vez que se cruza el umbral
        isDragging ? 'block' : 'block sm:pointer-events-none scrolled:sm:pointer-events-auto'
      }
    >
      <button
        ref={btnRef}
        type="button"
        data-draggable-fab="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
        aria-label={label}
        title={label}
        style={{
          transform: `translate3d(${Math.round(dockedCoords.x)}px, ${Math.round(dockedCoords.y)}px, 0) ${isActivating ? 'scale(0.9)' : 'scale(1)'}`,
          transition: isDragging
            ? 'none'
            : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
          touchAction: 'none',
          ...(areaColor ? areaStyle(areaColor) : {}),
        }}
        className={`fixed top-0 left-0 z-40 w-14 h-14 rounded-2xl flex items-center justify-center ${fabColors} ${currentTheme.shadow} border-2 border-white/30 soft:rounded-full ${SOFT_FLOATING_SHADOW} touch-none select-none cursor-grab active:cursor-grabbing ${
          isDragging
            ? `shadow-2xl ${currentTheme.dragRing} opacity-95`
            : 'opacity-100 sm:opacity-0 sm:pointer-events-none scrolled:sm:opacity-100 scrolled:sm:pointer-events-auto'
        } ${className}`}
      >
        <span
          className={`flex items-center justify-center rounded-full transition-transform duration-200 ${
            isDragging
              ? 'scale-110'
              : 'scale-100 sm:scale-50 scrolled:sm:scale-100 group-active:scale-95'
          }`}
        >
          {icon || <Plus className="w-6 h-6 stroke-[2.4]" />}
        </span>
      </button>
    </div>
  );

  // En el teléfono, con el menú inferior a la vista, el botón va dentro del menú (como la nativa)
  if (navSlot) {
    return createPortal(
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        title={label}
        style={areaColor ? areaStyle(areaColor) : undefined}
        className={`flex h-[42px] w-[42px] items-center justify-center rounded-full border-[1.5px] border-white/30 shadow-xs transition-transform duration-150 ease-out active:scale-95 ${
          areaColor ? 'bg-[var(--area)] text-white' : `${currentTheme.bg} ${currentTheme.text}`
        } ${className}`}
      >
        <span className="flex items-center justify-center [&>svg]:h-5 [&>svg]:w-5">{icon || <Plus className="h-5 w-5 stroke-[2.4]" />}</span>
      </button>,
      navSlot
    );
  }

  if (typeof document !== 'undefined') {
    return createPortal(fabElement, document.body);
  }

  return fabElement;
};
