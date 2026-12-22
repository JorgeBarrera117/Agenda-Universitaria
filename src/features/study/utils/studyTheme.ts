import type { CSSProperties } from 'react';

/**
 * Dentro del Estudio, el «principal» del tema es su malva: así los controles compartidos (fichas,
 * interruptores, selector) siguen la paleta del apartado sin tocar cada componente.
 */
export const STUDY_THEME = {
  '--color-md-primary': 'var(--study-accent)',
  '--color-md-on-primary': 'var(--study-on-accent)',
  '--color-md-primary-container': 'color-mix(in srgb, var(--study-accent) 20%, var(--color-md-card-bg))',
  '--color-md-on-primary-container': 'var(--color-md-on-surface)',
} as CSSProperties;
