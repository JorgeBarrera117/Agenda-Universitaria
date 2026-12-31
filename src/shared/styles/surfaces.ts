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
 * Píldora de filtro (FilterPill de la versión nativa): 44 px de alto; la elegida en el contenedor
 * primario, las demás en el papel de las tarjetas, sin borde. El color de la materia va en su cuadrito,
 * no en el relleno. La usa `ChoiceChip`.
 */
export function filterChipClass(selected: boolean): string {
  return `inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm transition-[background-color,transform] duration-150 ease-out active:scale-[0.98] ${
    selected
      ? // El contorno la separa del papel tapiz: con paletas claras, el tonal solo se perdía (von Restorff)
        'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)] ring-[1.5px] ring-inset ring-[var(--color-md-primary)]'
      : 'bg-[var(--color-md-card-bg)] font-medium text-[var(--color-md-on-surface)] shadow-2xs soft:shadow-[var(--md-elevation-soft)] soft:dark:bg-[var(--folder-fill)] hover:bg-[var(--color-md-surface-container-high)]'
  }`;
}

/**
 * Ficha de opción dentro de una tarjeta o un formulario (días, avisos, repeticiones, plataformas): la
 * misma píldora, sin sombra porque ya está sobre papel. La usa `ChoiceChip` (ADR 053).
 */
export function optionChipClass(selected: boolean): string {
  return `hit-44 inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-full px-3.5 text-13px transition-[background-color,transform] duration-150 ease-out active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${
    selected
      ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)] ring-[1.5px] ring-inset ring-[var(--color-md-primary)]'
      : 'bg-[var(--color-md-on-surface)]/[0.06] font-semibold text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-on-surface)]/[0.1]'
  }`;
}

/**
 * Fila de filtros sobre el papel tapiz, dentro de `ScrollRow`. En el teléfono se desliza hasta los bordes
 * de la pantalla (repite por dentro el margen de 16 px: la primera píldora sigue alineada con las
 * tarjetas); en la tableta se parte en renglones y en la PC, junto al buscador, vuelve a ser una fila.
 */
export const CHIP_ROW_CLASS =
  '-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] select-none sm:-mx-1 sm:flex-wrap sm:overflow-visible sm:px-1 lg:flex-nowrap lg:overflow-x-auto lg:py-1';

/** La misma fila dentro de una hoja o un diálogo, que tiene su propio margen. */
export const CHIP_ROW_INSET_CLASS =
  '-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 pr-8 [scrollbar-width:none] select-none sm:flex-wrap sm:overflow-visible sm:pr-1';

/**
 * El papel del buscador y de los botones que lleva al lado (orden, vista): el mismo alto, esquinas y
 * sombra, para que se lean como una sola fila (ADR 062). Sin borde: solo lo tenía el buscador. En oscuro
 * llevan el tono de las tarjetas, más claro que el fondo; con el de antes se perdían en el papel tapiz.
 * La cabecera de PC los hace un poco más bajos con `--toolbar-h` (ADR 066).
 */
export const TOOLBAR_CONTROL_CLASS =
  'h-12 rounded-2xl border border-transparent bg-[var(--color-md-card-bg)] shadow-2xs soft:shadow-[var(--md-elevation-soft)] soft:dark:bg-[var(--folder-fill)] sm:h-[var(--toolbar-h,52px)]';

/** Botón de texto que acompaña a las fichas («Más opciones», «Otra fecha»). */
export const CHIP_TEXT_BUTTON_CLASS =
  'hit-44 inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-13px font-bold text-[var(--color-md-primary)] transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--color-md-primary)]/[0.08] active:scale-95';

/**
 * Tarjeta de opción (tamaño del texto, formato de hora, fondos): elegida, en el contenedor primario como
 * las fichas; la tinta llena queda para las vistas (SegmentedControl) y la acción principal (ADR 053).
 */
export function optionCardClass(selected: boolean): string {
  return `rounded-2xl border transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] soft:rounded-3xl soft:border-transparent ${
    selected
      ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] ring-[1.5px] ring-inset ring-[var(--color-md-primary)]'
      : 'border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-on-surface)]/[0.06] soft:bg-[var(--color-md-on-surface)]/[0.05] soft:hover:bg-[var(--color-md-on-surface)]/[0.09]'
  }`;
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
  "cursor-pointer text-left after:absolute after:inset-0 after:rounded-[24px] sm:after:rounded-3xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[var(--color-md-primary)]";

/** Controles dentro de una tarjeta con STRETCHED_CARD_BUTTON_CLASS: por encima del botón estirado. */
export const ABOVE_STRETCHED_CLASS = 'relative z-10';

/**
 * Superficie común de las tarjetas de lista (Horario, Materias, Profesores, Apuntes, Archivos).
 * - Neutra: sigue la paleta y el acabado que elija el estudiante (md-card, ver index.css).
 * - El color de cada materia va en su ícono y sus chips, no en el fondo ni en el borde: así todas
 *   las secciones se ven iguales y el texto se lee igual en cualquier color.
 */
export const CARD_SURFACE_CLASS =
  'md-card relative rounded-[24px] sm:rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] text-[var(--color-md-on-surface)] shadow-[0_1px_3px_1px_rgba(0,0,0,0.05),0_1px_2px_0_rgba(0,0,0,0.08)] transition-[transform,box-shadow,border-color] duration-150 ease-out';

/**
 * Ancho máximo del contenido de los apartados y de Ajustes, centrado: ocupa todo el ancho (menos el
 * margen de 1 rem a cada lado) hasta 1792 px de ventana y desde ahí se detiene en 1760 px, con el mismo
 * margen a cada lado. Así aprovecha los monitores comunes (1366, 1440, 1920 px) sin quedar perdido en
 * uno ultraancho. La barra de arriba y las de Ajustes y las fichas alinean su contenido con este ancho.
 */
export const CONTENT_MAX_WIDTH_CLASS = 'max-w-[1760px]';

/** El mismo ancho para la barra de arriba, cuyo contenedor incluye su margen de 1 rem a cada lado. */
export const NAVBAR_CONTENT_MAX_WIDTH_CLASS = 'max-w-[1792px]';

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
