import { Extension } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    hangingIndent: {
      /** Pone o quita la sangría francesa en los párrafos de la selección (referencias APA). */
      toggleHangingIndent: () => ReturnType;
    };
  }
}

/**
 * Sangría francesa (referencias APA): la primera línea va al margen y las siguientes con 1,27 cm.
 * Es un atributo del párrafo que se guarda como clase «apa-ref» y la pinta el CSS (editor, lector,
 * impresión); en Word se exporta como sangría francesa real.
 */
export const HangingIndent = Extension.create({
  name: 'hangingIndent',

  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          hanging: {
            default: false,
            parseHTML: (element: HTMLElement) => element.classList.contains('apa-ref'),
            renderHTML: (attributes: Record<string, unknown>) => (attributes.hanging ? { class: 'apa-ref' } : {}),
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      toggleHangingIndent:
        () =>
        ({ state, tr, dispatch }) => {
          const { from, to } = state.selection;
          const paragraphs: { pos: number; hanging: boolean }[] = [];
          state.doc.nodesBetween(from, to, (node, pos) => {
            if (node.type.name === 'paragraph') paragraphs.push({ pos, hanging: node.attrs.hanging === true });
          });
          if (paragraphs.length === 0) return false;
          // Si todos la tienen, se quita; si no, se pone en todos
          const next = !paragraphs.every((paragraph) => paragraph.hanging);
          if (dispatch) {
            for (const paragraph of paragraphs) tr.setNodeAttribute(paragraph.pos, 'hanging', next);
          }
          return true;
        },
    };
  },
});
