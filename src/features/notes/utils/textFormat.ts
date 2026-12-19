import type { Editor } from '@tiptap/react';
import { LINE_HEIGHTS } from '../extensions/LineHeight';
import { isHighlightColor } from '../extensions/NoteHighlight';
import type { BlockType } from '../types/editorToolbar';
import { toHexColor } from './colorHex';
import { BLOCK_TYPES, FONT_FAMILIES, FONT_SIZES } from './editorToolbarOptions';
import { hasMultiCellSelection } from './tableShading';

/** El formato del texto donde está el cursor: lo que la barra y sus menús muestran como activo. */
export function readTextFormat(editor: Editor) {
  const activeHighlightAttr: unknown = editor.isActive('highlight') ? editor.getAttributes('highlight').color : null;
  const activeHighlight = isHighlightColor(activeHighlightAttr) ? activeHighlightAttr : null;


  const activeTextColorAttr: unknown = editor.getAttributes('textStyle').color;
  const activeTextColor = typeof activeTextColorAttr === 'string' ? toHexColor(activeTextColorAttr) : null;

  const currentBlock: BlockType = editor.isActive('codeBlock')
    ? 'code'
    : editor.isActive('heading', { level: 1 })
      ? 'h1'
      : editor.isActive('heading', { level: 2 })
        ? 'h2'
        : editor.isActive('heading', { level: 3 })
          ? 'h3'
          : editor.isActive('blockquote')
            ? 'quote'
            : 'paragraph';
  const currentBlockInfo = BLOCK_TYPES.find((block) => block.id === currentBlock) ?? BLOCK_TYPES[0];

  const inTable = editor.isActive('table');
  const multiCell = inTable && hasMultiCellSelection(editor);
  const activeShadeAttr: unknown = editor.getAttributes('tableCell').shade ?? editor.getAttributes('tableHeader').shade;
  const activeShade = isHighlightColor(activeShadeAttr) ? activeShadeAttr : null;

  const listItemType = editor.isActive('taskItem') ? 'taskItem' : 'listItem';
  const activeFontFamilyAttr: unknown = editor.getAttributes('textStyle').fontFamily;
  const activeFontSizeAttr: unknown = editor.getAttributes('textStyle').fontSize;
  const activeFont = FONT_FAMILIES.find((font) => font.value === activeFontFamilyAttr) ?? FONT_FAMILIES[0];
  const activeSize = FONT_SIZES.find((size) => size.value === activeFontSizeAttr) ?? FONT_SIZES[1];

  const currentLineHeight = (editor.getAttributes('paragraph').lineHeight ?? editor.getAttributes('heading').lineHeight ?? null) as string | null;
  const activeLineHeight = LINE_HEIGHTS.find((option) => option.value === currentLineHeight) ?? LINE_HEIGHTS[0];

  return {
    activeHighlight,
    activeTextColor,
    currentBlock,
    currentBlockInfo,
    inTable,
    multiCell,
    activeShade,
    listItemType,
    activeFont,
    activeSize,
    activeLineHeight,
  };
}

export type TextFormat = ReturnType<typeof readTextFormat>;

/** Cambia el tipo de bloque (párrafo, título, cita o código) donde está el cursor. */
export function setBlockType(editor: Editor, current: BlockType, block: BlockType): void {
  if (block === current) return;
  // Primero a párrafo (sale de la cita o del bloque de código) y luego al tipo elegido
  let next = editor.chain().focus();
  if (editor.isActive('blockquote')) next = next.unsetBlockquote();
  next = next.setParagraph();
  if (block === 'h1' || block === 'h2' || block === 'h3') next = next.setHeading({ level: block === 'h1' ? 1 : block === 'h2' ? 2 : 3 });
  else if (block === 'quote') next = next.setBlockquote();
  else if (block === 'code') next = next.setCodeBlock();
  next.run();
}
