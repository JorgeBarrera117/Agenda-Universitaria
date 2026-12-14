/**
 * Superficies de legibilidad sobre el papel tapiz (Fase 9). Dan un respaldo translúcido con
 * desenfoque a los textos que antes flotaban directamente sobre el fondo, para que se lean bien
 * sobre cualquier patrón o foto. Solo usan tokens del tema.
 */

/** Cápsula de cabecera de pantalla: título, insignias, subtítulo y acciones principales. */
/**
 * Encabezado de una lista («Lunes · 2 clases», «Directorio alfabético»): franja a todo el ancho
 * con la superficie al 85 % y desenfoque, para leerse sobre cualquier foto de fondo. Es plana y
 * rectangular (no una píldora), así no parece un botón.
 *
 * Con Suave el velo era del mismo papel que el fondo y se perdía: es una pieza de papel del ancho de su
 * texto, como las de la cabecera, con la sombra de las tarjetas (ADR 021, decisión 51).
 */
export const LIST_HEADER_CLASS =
  'flex items-baseline justify-between gap-2 rounded-xl bg-[var(--color-md-surface)]/85 px-3 py-1.5 backdrop-blur-md soft:w-fit soft:max-w-full soft:gap-3 soft:rounded-full soft:bg-[var(--folder-fill)] soft:px-4 soft:py-2 soft:shadow-[var(--md-elevation-soft)] soft:backdrop-blur-none';

export const HEADER_SCRIM_CLASS =
  'md-card rounded-2xl border border-[var(--color-md-outline-variant)]/30 bg-[var(--color-md-surface)]/70 p-3 shadow-2xs backdrop-blur-md';

/** Chip tonal para etiquetas de sección (p. ej. "Directorio alfabético · 5 docentes"). */
/**
 * Píldora de filtro común (Agenda, Apuntes y Archivos): 40 px de alto y la misma forma en toda la app
 * (ley de similitud, ADR 020). Elegida: tonal del tema; con `colored`, el color lo pone quien la usa
 * por `style` (el de la materia). Sin elegir: con el acabado de tarjeta, para leerse sobre una foto.
 * Con Suave la elegida va en tinta (relleno del color principal): el tonal claro se perdía entre las
 * blancas sin elegir (decisión 51).
 */
/**
 * Píldora de filtro (FilterPill de la versión nativa): 44 px de alto; la elegida en el contenedor
 * primario, las demás en el papel de las tarjetas, sin borde. `colored` queda por compatibilidad:
 * la elegida ya no se rellena con el color de la materia (el color va en su cuadrito).
 */
export function filterChipClass(selected: boolean, colored = false): string {
  void colored;
  return `inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm transition-[background-color,transform] duration-150 ease-out active:scale-[0.98] ${
    selected
      ? 'bg-[var(--color-md-primary-container)] font-semibold text-[var(--color-md-on-primary-container)] shadow-2xs'
      : 'bg-[var(--color-md-card-bg)] font-medium text-[var(--color-md-on-surface)] shadow-2xs soft:shadow-[var(--md-elevation-soft)] hover:bg-[var(--color-md-surface-container-high)]'
  }`;
}

/** Chip de opción de Ajustes: la misma píldora de filtro (con Suave, la elegida en tinta). */
export function settingsChipClass(selected: boolean): string {
  return filterChipClass(selected);
}

export const TONAL_CHIP_CLASS =
  'inline-flex items-center rounded-full border border-[var(--color-md-outline-variant)]/50 bg-[var(--color-md-surface-container)]/85 px-3 py-1 text-11px font-bold text-[var(--color-md-on-surface-variant)] shadow-2xs backdrop-blur-sm';

/**
 * Botón que cubre toda la tarjeta (patrón "stretched link"): va en el título y su ::after se
 * extiende sobre la tarjeta (que es relative), así tocar cualquier parte abre la ficha sin
 * anidar botones dentro de otro botón. Los controles propios de la tarjeta (⋮, acciones) llevan
 * ABOVE_STRETCHED_CLASS para quedar por encima y seguir funcionando.
 */
export const STRETCHED_CARD_BUTTON_CLASS =
  "cursor-pointer text-left after:absolute after:inset-0 after:rounded-[24px] sm:after:rounded-[28px] after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[var(--color-md-primary)]";

/** Controles dentro de una tarjeta con STRETCHED_CARD_BUTTON_CLASS: por encima del botón estirado. */
export const ABOVE_STRETCHED_CLASS = 'relative z-10';

/**
 * Superficie común de las tarjetas de lista (Horario, Materias, Profesores, Apuntes, Archivos).
 * - Neutra: sigue la paleta y el acabado que elija el estudiante (md-card, ver index.css).
 * - El color de cada materia va en su ícono y sus chips, no en el fondo ni en el borde: así todas
 *   las secciones se ven iguales y el texto se lee igual en cualquier color.
 */
export const CARD_SURFACE_CLASS =
  'md-card relative rounded-[24px] sm:rounded-[28px] border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] text-[var(--color-md-on-surface)] shadow-[0_1px_3px_1px_rgba(0,0,0,0.05),0_1px_2px_0_rgba(0,0,0,0.08)] transition-[transform,box-shadow,border-color] duration-150 ease-out';

/**
 * Ancho máximo del contenido de los apartados y de Ajustes, centrado: hasta la tableta y el portátil
 * pequeño ocupa todo el ancho; desde 1280 px se detiene en 1200 px y desde 1536 px en 1400 px, con el
 * mismo margen a cada lado. Así nada se estira de borde a borde en monitores anchos.
 * La barra de arriba alinea su contenido con este mismo ancho (NAVBAR_CONTENT_MAX_WIDTH_CLASS).
 */
export const CONTENT_MAX_WIDTH_CLASS = 'xl:max-w-[1200px] 2xl:max-w-[1400px]';

/** El mismo ancho para la barra de arriba, cuyo contenedor incluye su margen de 1 rem a cada lado. */
export const NAVBAR_CONTENT_MAX_WIDTH_CLASS = 'xl:max-w-[1232px] 2xl:max-w-[1432px]';

/**
 * Reparto de los apartados con columna lateral (Horario, Agenda, Estudio): en PC el contenido principal
 * a la izquierda y la columna lateral, del mismo ancho en todos, a la derecha. Cada uno añade cómo
 * alinea sus filas (lg:items-start o lg:items-stretch).
 */
export const SECTION_SPLIT_CLASS = 'grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_420px]';

/**
 * Rejilla de tarjetas de los apartados (Materias, Docentes, Archivos, clases del día): el mismo número de
 * columnas y el mismo espacio en todos (1 · 2 · 3 · 4 según el ancho).
 */
export const CARD_GRID_CLASS = 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4';

/** Respuesta al cursor y al toque de una tarjeta que se puede abrir. */
export const CARD_INTERACTIVE_CLASS =
  'hover:-translate-y-0.5 hover:shadow-[0_4px_8px_3px_rgba(0,0,0,0.08),0_1px_3px_0_rgba(0,0,0,0.15)] active:scale-[0.98]';
