/** Luminancia relativa (WCAG) de un color «#rrggbb». */
export function hexLuminance(color: string): number {
  const channel = (offset: number) => {
    const v = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Tinta clara de los colores del tema (var(--…)), que ya vienen con contraste para ella. */
const LIGHT_INK = '#F5F5F7';

/**
 * Tinta legible sobre un color de fondo: casi blanca o casi negra, la que más contraste dé. Es la misma
 * cuenta que `inkFor` de la versión nativa. Los colores de materia los elige el estudiante: con el blanco
 * fijo, un amarillo o un verde claro dejaban la letra en 2,5:1 (ADR 053).
 */
export function inkFor(color: string | undefined): string {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return LIGHT_INK;
  const l = hexLuminance(color);
  // Contraste con #F5F5F7 (L≈0.913) frente a #1C1B1F (L≈0.0117)
  return (0.913 + 0.05) / (l + 0.05) >= (l + 0.05) / (0.0117 + 0.05) ? LIGHT_INK : '#1C1B1F';
}

/**
 * Para iniciales pequeñas: si con ninguna tinta el color llega a 4,5:1 (los tonos medios, como un verde o
 * un naranja), lo oscurece lo justo para que la clara sí llegue.
 */
export function fillForSmallText(color: string): { backgroundColor: string; color: string } {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return { backgroundColor: color, color: LIGHT_INK };
  let fill = color;
  for (let step = 0; step < 12; step += 1) {
    const l = hexLuminance(fill);
    if (0.963 / (l + 0.05) >= 4.5) return { backgroundColor: fill, color: LIGHT_INK };
    if (inkFor(fill) !== LIGHT_INK && (l + 0.05) / 0.0617 >= 4.5) return { backgroundColor: fill, color: inkFor(fill) };
    fill = `#${[1, 3, 5].map((at) => Math.round(parseInt(fill.slice(at, at + 2), 16) * 0.95).toString(16).padStart(2, '0')).join('')}`;
  }
  return fillWithInk(fill);
}

/** Fondo de un color y su tinta legible, para `style`. */
export const fillWithInk = (color: string): { backgroundColor: string; color: string } => ({ backgroundColor: color, color: inkFor(color) });
