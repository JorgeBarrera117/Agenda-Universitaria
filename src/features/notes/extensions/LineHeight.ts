import { Extension } from '@tiptap/core';

/**
 * Interlineado de párrafos y títulos (1,0 · 1,15 · 1,5 · 2,0), como el botón de Word.
 *
 * Se guarda en el propio bloque como `style="line-height: 1.5"`, así viaja con el HTML del apunte
 * (respaldos, compartir) y DOMPurify lo conserva igual que la alineación. Sin valor, el bloque usa
 * el interlineado normal del editor.
 */

const LINE_HEIGHT_TYPES = ['paragraph', 'heading'];

/** Valores del menú (null = el normal del editor). */
export const LINE_HEIGHTS = [
  { id: 'default', label: 'Normal', value: null },
  { id: '1', label: '1,0', value: '1' },
  { id: '1.15', label: '1,15', value: '1.15' },
  { id: '1.5', label: '1,5', value: '1.5' },
  { id: '2', label: '2,0', value: '2' },
] as const;

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    blockLineHeight: {
      /** Aplica el interlineado a los párrafos y títulos seleccionados (null = quitarlo). */
      setBlockLineHeight: (value: string | null) => ReturnType;
    };
  }
}

export const LineHeight = Extension.create({
  name: 'blockLineHeight',

  addGlobalAttributes() {
    return [
      {
        types: LINE_HEIGHT_TYPES,
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (element) => {
              const value = element.style.lineHeight;
              return value && /^\d+(\.\d+)?$/.test(value) ? value : null;
            },
            renderHTML: (attributes) => (attributes.lineHeight ? { style: `line-height: ${String(attributes.lineHeight)}` } : {}),
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setBlockLineHeight:
        (value) =>
        ({ commands }) =>
          LINE_HEIGHT_TYPES.map((type) => commands.updateAttributes(type, { lineHeight: value })).some(Boolean),
    };
  },
});
