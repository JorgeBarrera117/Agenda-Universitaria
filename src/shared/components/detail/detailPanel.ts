import { createContext } from 'react';

/** PC: desde aquí la ficha cabe al lado de la lista (el mismo corte que las columnas laterales). */
export const DETAIL_PANEL_QUERY = '(min-width: 1024px)';

export interface DetailPanelInfo {
  /** Se llegó desde otro apartado: cerrar vuelve allá, así que lleva una flecha en vez de una equis. */
  returns: boolean;
}

/**
 * Con valor, `DetailScreen` se dibuja como panel lateral junto a su lista en vez de ocupar la pantalla
 * (ADR 056). La misma ficha sirve para las dos formas.
 */
export const DetailPanelContext = createContext<DetailPanelInfo | null>(null);

/** La tarjeta cuya ficha está abierta en el panel. */
export const PANEL_SELECTED_CLASS = 'ring-[1.5px] ring-inset ring-[var(--color-md-primary)]';

/** Rejilla de tarjetas con el panel abierto al lado: menos columnas, para que no se aprieten. */
export const PANEL_GRID_CLASS = 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 2xl:grid-cols-3';
