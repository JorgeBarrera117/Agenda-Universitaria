import { createContext, useContext, type CSSProperties } from 'react';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import { useMediaQuery } from '../hooks/useMediaQuery';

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

/** Un velo de tinta sobre el color del apartado, opaco: también tapa lo que pasa por detrás de una flecha. */
const VEIL = 'color-mix(in srgb, var(--section-ink) 15%, var(--section-fill))';

/**
 * Fichas de filtro dentro de la cabecera: las libres, en un velo de su color; la elegida, en tinta clara,
 * como los botones. En blanco, una fila entera competía con el buscador.
 */
export const HEADER_CHIP_TOKENS = {
  '--color-md-card-bg': VEIL,
  '--folder-fill': VEIL,
  '--color-md-surface-container-high': 'color-mix(in srgb, var(--section-ink) 24%, var(--section-fill))',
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
  'relative flex h-12 min-w-0 items-center gap-2.5 rounded-2xl bg-[color-mix(in_srgb,var(--section-ink)_12%,transparent)] pl-2.5 pr-1.5 text-[var(--section-ink)] transition-colors duration-150 hover:bg-[color-mix(in_srgb,var(--section-ink)_18%,transparent)]';
