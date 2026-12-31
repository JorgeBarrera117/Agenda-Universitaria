import { createContext, useContext, type CSSProperties } from 'react';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { HEADER_WELL_DEPTH } from '../utils/areaTones';

/**
 * ¿La cabecera del apartado es la de PC, con dos niveles? (acabado Suave y pantalla ancha). Entonces lo que
 * se le pasa en `tools` va dentro de ella; si no, debajo, como en el teléfono (ADR 066).
 */
export function useWideHeader(): boolean {
  const isWide = useMediaQuery('(min-width: 1024px)');
  const { settings } = useAppSettings();
  return isWide && settings.cardSurfaceStyle === 'soft';
}

/** Lo dibuja SectionHeader alrededor de `tools`: una pieza sabe así si está dentro de la cabecera de color. */
export const HeaderToolsContext = createContext(false);

export const useInHeaderTools = (): boolean => useContext(HeaderToolsContext);

/**
 * El fondo de lo que va dentro de la cabecera: su mismo color, más hondo. Con un velo claro, el texto de los
 * filtros perdía contraste (3,1:1 con los tonos «Vivos»); al hundirlo, gana en todos los juegos de tonos
 * (lo comprueba test:colores). Es opaco: también tapa lo que pasa por detrás de una flecha.
 */
const WELL = `color-mix(in srgb, var(--section-fill), #000 ${HEADER_WELL_DEPTH * 100}%)`;
const WELL_HOVER = `color-mix(in srgb, var(--section-fill), #000 ${HEADER_WELL_DEPTH * 100 + 12}%)`;

/** Semana | Horas | Día dentro de la cabecera de PC. */
export const HEADER_WELL_TOKENS = {
  '--header-well': WELL,
  '--color-md-surface-container': WELL,
  '--color-md-surface-container-high': WELL_HOVER,
} as CSSProperties;

/**
 * Fichas de filtro dentro de la cabecera: las libres, hundidas en su color; la elegida, en tinta clara,
 * como los botones. En blanco, una fila entera competía con el buscador.
 */
export const HEADER_CHIP_TOKENS = {
  '--color-md-card-bg': WELL,
  '--folder-fill': WELL,
  '--color-md-surface-container-high': WELL_HOVER,
  '--color-md-on-surface': 'var(--section-ink)',
  '--color-md-on-surface-variant': 'var(--section-ink-muted)',
  '--color-md-primary': 'var(--section-ink)',
  '--color-md-on-primary': 'var(--section-fill)',
  '--color-md-primary-container': 'var(--section-ink)',
  '--color-md-on-primary-container': 'var(--section-fill)',
  '--md-elevation-soft': '0 0 #0000',
} as CSSProperties;

/** Pieza de información dentro de la cabecera (la próxima clase, lo siguiente de la agenda). */
export const HEADER_PIECE_CLASS =
  'relative flex h-11 min-w-0 items-center gap-2.5 rounded-2xl bg-[var(--header-well)] pl-2.5 pr-1 text-[var(--section-ink)] transition-[filter] duration-150 hover:brightness-90';
