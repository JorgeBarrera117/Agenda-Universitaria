import type { Editor } from '@tiptap/react';

/** Copiar y cortar usan la selección real del texto: primero se le devuelve el foco. */
export function clipboardCommand(editor: Editor, command: 'copy' | 'cut', showNotice: (text: string) => void): void {
  editor.view.focus();
  if (!document.execCommand(command)) showNotice(command === 'copy' ? 'Para copiar, usa Ctrl+C.' : 'Para cortar, usa Ctrl+X.');
}

/** Pega solo el texto del portapapeles, un párrafo por línea. */
export async function pastePlainText(editor: Editor, showNotice: (text: string) => void): Promise<void> {
  try {
    const text = await navigator.clipboard.readText();
    if (text) editor.chain().focus().insertContent(text.replace(/\r\n/g, '\n').split('\n').map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] }))).run();
  } catch {
    showNotice('Para pegar, usa Ctrl+V.');
  }
}
