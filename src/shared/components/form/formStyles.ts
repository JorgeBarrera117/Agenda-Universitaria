/**
 * Estilo común de inputs y textareas de formulario, solo con tokens del tema. Con el acabado Suave
 * (ADR 021) el campo es un bloque relleno del tono del contenedor, sin contorno hasta enfocarlo; dentro de una hoja de ese mismo tono, `--field-fill` (Modal) lo pone en
 * el papel de las tarjetas, para que se vea dónde escribir.
 */
export const formInputClass =
  'w-full min-h-[44px] rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] px-3 py-2 text-sm font-medium text-[var(--color-md-on-surface)] placeholder:text-[var(--color-md-on-surface-variant)] placeholder:opacity-80 transition-colors duration-150 focus:border-[var(--color-md-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-md-primary)]/30 ' +
  'soft:rounded-2xl soft:border-transparent soft:bg-[var(--field-fill,var(--color-md-surface-container))] soft:focus:border-[var(--color-md-primary)]';
