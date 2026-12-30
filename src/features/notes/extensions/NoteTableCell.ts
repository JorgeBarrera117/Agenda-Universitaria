import { TableCell, TableHeader } from '@tiptap/extension-table';
import { isHighlightColor, type HighlightColor } from './NoteHighlight';

/**
 * Celdas de tabla con sombreado. Como el resaltador, se guarda el NOMBRE del tono
 * (data-shade="amarillo") y el CSS lo pinta: pastel en modo claro y translúcido en modo oscuro, así
 * el texto de la celda se lee bien en ambos. Los tonos son los del resaltador (HIGHLIGHT_COLORS).
 */
const cellAttributes = {
  // Ancho de sus columnas (utils/tableSizing.ts). El `colwidth` de TipTap lo quita el saneado: se guarda en
  // `data-colwidth`. De una tabla pegada de Word o Excel se toma el ancho que traiga cada celda
  colwidth: {
    default: null as number[] | null,
    parseHTML: (element: HTMLElement): number[] | null => {
      const listed = element.getAttribute('data-colwidth') ?? element.getAttribute('colwidth');
      if (listed !== null) {
        const widths = listed.split(',').map(Number);
        return widths.every((width) => Number.isInteger(width) && width >= 0) ? widths : null;
      }
      const width = Math.round(Number.parseFloat(element.getAttribute('width') ?? element.style.width));
      return width > 0 && (element.getAttribute('colspan') ?? '1') === '1' ? [width] : null;
    },
    renderHTML: (attributes: Record<string, unknown>): Record<string, string> =>
      Array.isArray(attributes.colwidth) ? { 'data-colwidth': attributes.colwidth.join(',') } : {},
  },
  shade: {
    default: null as HighlightColor | null,
    parseHTML: (element: HTMLElement): HighlightColor | null => {
      const value = element.getAttribute('data-shade');
      return isHighlightColor(value) ? value : null;
    },
    renderHTML: (attributes: Record<string, unknown>): Record<string, string> =>
      isHighlightColor(attributes.shade) ? { 'data-shade': attributes.shade } : {},
  },
};

export const NoteTableCell = TableCell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...cellAttributes };
  },
});

export const NoteTableHeader = TableHeader.extend({
  addAttributes() {
    return { ...this.parent?.(), ...cellAttributes };
  },
});
