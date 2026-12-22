import React from 'react';

/** Etiqueta discreta junto al nombre de un compañero guardado (`standalone`: en su propio renglón, sin margen). */
export const CompanionTag: React.FC<{ standalone?: boolean }> = ({ standalone = false }) => (
  <span
    className={`${standalone ? '' : 'ml-1.5'} inline-flex shrink-0 items-center rounded-full bg-[var(--color-md-primary-container)] px-1.5 py-px align-middle text-11px font-bold text-[var(--color-md-on-primary-container)]`}
  >
    Compañero
  </span>
);
