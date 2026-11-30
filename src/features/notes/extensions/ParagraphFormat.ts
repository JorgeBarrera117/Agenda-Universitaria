import { Extension } from '@tiptap/core';

/**
 * Sangría izquierda/derecha (cm) y espaciado antes/después (pt) de párrafos y títulos, como en
 * Disposición › Párrafo de Word. Se guardan en el bloque como estilo en línea (margin-*), así viajan
 * con el HTML del apunte; sin valor, el bloque usa el espaciado normal del editor.
 */

const PARAGRAPH_TYPES = ['paragraph', 'heading'];

export interface ParagraphFormatValues {
  indentLeft: number | null;
  indentRight: number | null;
  spaceBefore: number | null;
  spaceAfter: number | null;
}

/** Atributo → propiedad CSS y unidad. */
const FIELDS: Record<keyof ParagraphFormatValues, { css: string; unit: 'cm' | 'pt' }> = {
  indentLeft: { css: 'margin-left', unit: 'cm' },
  indentRight: { css: 'margin-right', unit: 'cm' },
  spaceBefore: { css: 'margin-top', unit: 'pt' },
  spaceAfter: { css: 'margin-bottom', unit: 'pt' },
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    paragraphFormat: {
      /** Cambia la sangría o el espaciado de los párrafos y títulos seleccionados (null = quitarlo). */
      setParagraphFormat: (values: Partial<ParagraphFormatValues>) => ReturnType;
    };
  }
}

export const ParagraphFormat = Extension.create({
  name: 'paragraphFormat',

  addGlobalAttributes() {
    return [
      {
        types: PARAGRAPH_TYPES,
        attributes: Object.fromEntries(
          (Object.keys(FIELDS) as (keyof ParagraphFormatValues)[]).map((key) => {
            const { css, unit } = FIELDS[key];
            return [
              key,
              {
                default: null,
                parseHTML: (element: HTMLElement) => {
                  const raw = element.style.getPropertyValue(css);
                  if (!raw.endsWith(unit)) return null;
                  const value = Number.parseFloat(raw);
                  return Number.isFinite(value) ? value : null;
                },
                renderHTML: (attributes: Record<string, unknown>) => {
                  const value = attributes[key];
                  return typeof value === 'number' ? { style: `${css}: ${value}${unit}` } : {};
                },
              },
            ];
          })
        ),
      },
    ];
  },

  addCommands() {
    return {
      setParagraphFormat:
        (values) =>
        ({ commands }) =>
          PARAGRAPH_TYPES.map((type) => commands.updateAttributes(type, values)).some(Boolean),
    };
  },
});
