import type { Editor } from '@tiptap/react';

/** Tabla de contenido con los títulos del apunte (lista anidada por nivel), donde está el cursor. */
export function insertTableOfContents(editor: Editor, showNotice: (text: string) => void): void {
  const found: { level: number; text: string }[] = [];
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'heading') {
      const text = node.textContent.trim();
      if (text) found.push({ level: Number(node.attrs.level) || 1, text });
      return false;
    }
    return node.isBlock && !node.isTextblock;
  });
  if (found.length === 0) {
    showNotice('Agrega títulos (Título 1, 2 o 3) para crear la tabla de contenido.');
    return;
  }
  type TocItem = { text: string; children: TocItem[] };
  const rootItems: TocItem[] = [];
  const stack: { level: number; list: TocItem[] }[] = [{ level: 0, list: rootItems }];
  found.forEach(({ level, text }) => {
    while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
    const item: TocItem = { text, children: [] };
    stack[stack.length - 1].list.push(item);
    stack.push({ level, list: item.children });
  });
  const toList = (items: TocItem[]): Record<string, unknown> => ({
    type: 'bulletList',
    content: items.map((item) => ({
      type: 'listItem',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: item.text }] }, ...(item.children.length > 0 ? [toList(item.children)] : [])],
    })),
  });
  editor
    .chain()
    .focus()
    .insertContent([{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Contenido' }] }, toList(rootItems)])
    .run();
  showNotice('Tabla de contenido creada con los títulos actuales.');
}
