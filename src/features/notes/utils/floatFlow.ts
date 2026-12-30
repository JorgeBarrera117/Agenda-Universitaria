/**
 * Dónde cae de verdad una foto cuando ya hay otras flotando a los lados del texto. La vista de hoja lo
 * calcula para paginar: el navegador baja una foto que no cabe junto a otra, y al empujarla a la hoja
 * siguiente esa bajada desaparece. Solo cuentas, sin DOM; las medidas incluyen los márgenes.
 */
export interface FloatingBox {
  bottom: number;
  width: number;
}

/**
 * Altura a la que queda un bloque que tocaría en `y`. Con `width` (foto con texto al lado) baja hasta que
 * cabe junto a las demás; sin él (foto sola) baja hasta pasarlas todas.
 */
export function settleTop(floats: readonly FloatingBox[], y: number, contentWidth: number, width: number | null): number {
  let top = y;
  for (;;) {
    const active = floats.filter((box) => box.bottom > top + 0.5);
    if (active.length === 0) return top;
    if (width === null) return Math.max(...active.map((box) => box.bottom));
    const taken = active.reduce((sum, box) => sum + box.width, 0);
    if (taken + width <= contentWidth + 0.5) return top;
    top = Math.min(...active.map((box) => box.bottom));
  }
}
