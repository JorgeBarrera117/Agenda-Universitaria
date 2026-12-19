import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import type { Mark as ProseMirrorMark } from '@tiptap/pm/model';

/** PC: «Copiar formato» (la brocha de Word): marcas copiadas hasta que se elige el texto de destino. */
export function useFormatPainter(editor: Editor | null) {
  const [painterMarks, setPainterMarks] = useState<readonly ProseMirrorMark[] | null>(null);

  // PC: «Copiar formato» se aplica al soltar el ratón sobre el texto elegido (y se desactiva)
  useEffect(() => {
    if (!editor || !painterMarks) return;
    const dom = editor.view.dom;
    const apply = () => {
      window.setTimeout(() => {
        const { from, to, empty } = editor.state.selection;
        if (empty) return;
        const tr = editor.state.tr;
        // Se cambia el formato, no los enlaces
        Object.values(editor.schema.marks).forEach((type) => {
          if (type.name !== 'link') tr.removeMark(from, to, type);
        });
        painterMarks.forEach((mark) => tr.addMark(from, to, mark));
        editor.view.dispatch(tr);
        setPainterMarks(null);
      }, 0);
    };
    dom.addEventListener('mouseup', apply);
    return () => dom.removeEventListener('mouseup', apply);
  }, [editor, painterMarks]);

  const togglePainter = () => {
    if (!editor) return;
    setPainterMarks((current) => (current ? null : editor.state.selection.$from.marks().filter((mark) => mark.type.name !== 'link')));
  };

  return { painterMarks, togglePainter };
}
