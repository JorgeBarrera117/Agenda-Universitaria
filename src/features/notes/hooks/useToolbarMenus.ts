import { useEffect, useRef, useState } from 'react';
import { BACK_PRIORITY, useBackButton } from '../../../shared/hooks/useBackButton';
import type { ToolbarMenuId } from '../types/editorToolbar';
import { TOOLBAR_MENU_CLASS } from '../utils/editorToolbarOptions';

/** Menús que salen sobre la barra del editor: uno abierto a la vez, se cierran al tocar fuera o con Escape. */
export function useToolbarMenus(docked: boolean) {
  const [openMenu, setOpenMenu] = useState<ToolbarMenuId | null>(null);
  // PC: el menú de fuente o tamaño se abre bajo su cuadro (px desde el borde izquierdo de la cinta)
  const [comboAnchor, setComboAnchor] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (menuRef.current?.contains(target) || target?.closest('[data-menu-trigger]')) return;
      setOpenMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpenMenu(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  // Android: Atrás cierra el menú abierto, no el apunte
  useBackButton(() => {
    setOpenMenu(null);
    return true;
  }, BACK_PRIORITY.MODAL, openMenu !== null);

  const toggleMenu = (menu: ToolbarMenuId) => setOpenMenu((current) => (current === menu ? null : menu));

  // PC: Alt+Q busca una opción por su nombre, como en Word
  useEffect(() => {
    if (!docked) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || event.key.toLowerCase() !== 'q') return;
      event.preventDefault();
      setOpenMenu((current) => (current === 'section' ? null : 'section'));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docked]);

  /** PC: abre el menú bajo el botón cuya etiqueta empieza por `labelPrefix`. `width`: lo que ocupa, para que no se salga. */
  const openAnchoredMenu = (menu: ToolbarMenuId, labelPrefix: string, width = 0) => {
    const toolbar = document.querySelector<HTMLElement>('[role="toolbar"][aria-label^="Herramientas"]');
    const button = toolbar?.querySelector<HTMLElement>(`button[aria-label^="${labelPrefix}"]`);
    const bar = toolbar?.getBoundingClientRect();
    setComboAnchor(bar && button ? Math.min(button.getBoundingClientRect().left - bar.left, bar.width - width) : null);
    toggleMenu(menu);
  };

  // PC: los menús de la cinta se abren hacia abajo
  const menuClass = docked
    ? TOOLBAR_MENU_CLASS.replace('bottom-[calc(100%+10px)]', 'top-[calc(100%+10px)]').replace('origin-bottom', 'origin-top')
    : TOOLBAR_MENU_CLASS;
  // PC: bajo el botón que lo abrió
  const anchorStyle = docked && comboAnchor !== null ? { left: comboAnchor } : undefined;

  return { openMenu, setOpenMenu, toggleMenu, openAnchoredMenu, menuRef, menuClass, anchorStyle, setComboAnchor };
}

export type ToolbarMenus = ReturnType<typeof useToolbarMenus>;
