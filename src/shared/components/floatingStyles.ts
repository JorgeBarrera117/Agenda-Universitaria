import type React from 'react';

/** Sombra de los botones flotantes bajo el botón de agregar: marcada para despegarlos de cualquier fondo. */
export const FLOATING_BUTTON_SHADOW = 'shadow-[0_6px_16px_rgba(0,0,0,0.32),0_2px_4px_rgba(0,0,0,0.24)]';

/**
 * Sombra de lo que flota sobre el contenido (menús ⋮ y desplegables), como los menús de Apple: un
 * contorno muy suave alrededor más una sombra difusa. Antes solo había sombra hacia abajo y, sobre una
 * tarjeta blanca, los bordes de arriba y de los lados se perdían (auditoría de diseño, hallazgo 03).
 * Las tarjetas no llevan esta sombra: solo lo que flota.
 */
export const FLOATING_SURFACE_SHADOW =
  'shadow-[0_0_0_1px_rgb(0_0_0/0.05),0_12px_32px_rgb(0_0_0/0.2)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_12px_32px_rgb(0_0_0/0.55)]';

/**
 * Con el acabado Suave (ADR 021): la sombra amplia y difusa de la barra inferior flotante, para
 * que el botón de agregar, su cápsula y la barra se vean de la misma familia.
 */
export const SOFT_FLOATING_SHADOW = 'soft:shadow-[0_1px_2px_rgb(0_0_0/0.06),0_10px_30px_-8px_rgb(0_0_0/0.25)]';

/**
 * Estilo con el color del área en una variable (`--area`), para que el acabado Suave pueda
 * llevarlo al círculo del ícono en lugar del fondo del botón.
 */
export const areaStyle = (color: string): React.CSSProperties => ({ '--area': color }) as React.CSSProperties;

/**
 * Clases de un botón de 48 px dentro de la cápsula (con `areaStyle`). Extendido, crece hacia fuera
 * de la cápsula con su nombre (la sección en la que estás, o la acción que vas a abrir).
 *
 * Con Suave (ADR 021), como la acción principal de la cabecera: en reposo, solo el círculo del
 * color del área sobre el papel de la cápsula; extendido, una píldora de tinta con el círculo en
 * el lado de la cápsula (no salta al extenderse) y el nombre hacia dentro.
 */
export function capsuleButtonClass(onRight: boolean, extended: boolean): string {
  return `absolute top-0 ${onRight ? 'right-0 soft:flex-row-reverse' : 'left-0'} flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--area)] text-sm font-bold text-white transition-[padding,filter,background-color] duration-200 ease-out hover:brightness-110 active:scale-95 [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0 soft:hover:brightness-100 ${
    extended
      ? `px-4 ring-2 ring-inset ring-white/90 ${FLOATING_BUTTON_SHADOW} ${SOFT_FLOATING_SHADOW} soft:bg-[var(--color-md-primary)] soft:text-[var(--color-md-on-primary)] soft:ring-0 ${
          onRight ? 'soft:pl-4 soft:pr-1' : 'soft:pl-1 soft:pr-4'
        }`
      : 'w-12 soft:bg-transparent soft:hover:bg-[var(--color-md-on-surface)]/[0.08]'
  }`;
}

/** Ícono de un botón de la cápsula: con Suave, dentro de un círculo del color del área. */
export const CAPSULE_ICON_CLASS =
  'flex shrink-0 items-center justify-center soft:h-10 soft:w-10 soft:rounded-full soft:bg-[var(--area)] soft:text-white';

/**
 * Color propio de cada área para sus botones flotantes. No dependen del tema que elija el
 * estudiante, así cada área se reconoce siempre y el texto blanco se lee bien sobre ellos.
 */
export const AREA_COLOR = {
  // Variables del perfil de colores (shared/utils/areaTones.ts): el juego elegido las fija en :root.
  // Los valores de index.css son los profundos, por si se pinta antes de aplicar los ajustes.
  subjects: 'var(--area-subjects)',
  professors: 'var(--area-professors)',
  notes: 'var(--area-notes)',
  documents: 'var(--area-documents)',
  schedule: 'var(--area-schedule)',
  agenda: 'var(--area-agenda)',
  study: 'var(--area-study)',
} as const;

/** Áreas con color propio (ADR 016 §7 y ADR 020). */
export type AreaKey = keyof typeof AREA_COLOR;

/**
 * Botones de una tarjeta que llevan a otro apartado («Tomar apunte» → Apuntes, «Archivos» → Archivos):
 * toman el tono de ese apartado del perfil de colores. Se usan con las clases area-filled, area-tonal o
 * area-text de index.css, que leen --area.
 */
export const areaVars = (area: keyof typeof AREA_COLOR): React.CSSProperties => ({ '--area': AREA_COLOR[area] }) as React.CSSProperties;
