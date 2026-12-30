import type { Editor } from '@tiptap/react';
import { LINE_HEIGHTS } from '../extensions/LineHeight';
import { isHighlightColor } from '../extensions/NoteHighlight';
import type { BlockType } from '../types/editorToolbar';
import { toHexColor } from './colorHex';
import { BLOCK_TYPES, FONT_FAMILIES } from './editorToolbarOptions';
import { blockFontPx, fontSizeOptions, parseFontPx } from './fontSizes';
import { hasMultiCellSelection } from './tableShading';

/** Los tamaños distintos que hay en lo seleccionado, en el orden del texto. */
function selectedFontSizes(editor: Editor, apa: boolean): number[] {
  const { doc, selection } = editor.state;
  const sizes = new Set<number>();
  selection.ranges.forEach(({ $from, $to }) =>
    doc.nodesBetween($from.pos, $to.pos, (node, _pos, parent) => {
      if (!node.isText || !parent) return;
      const own = parseFontPx(node.marks.find((mark) => mark.type.name === 'textStyle')?.attrs.fontSize);
      const block: BlockType = parent.type.name === 'codeBlock' ? 'code' : parent.type.name === 'heading' ? (`h${parent.attrs.level}` as BlockType) : 'paragraph';
      sizes.add(own ?? blockFontPx(block, apa));
    })
  );
  return [...sizes];
}

/** El formato del texto donde está el cursor: lo que la barra y sus menús muestran como activo. */
export function readTextFormat(editor: Editor, apa = false) {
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
  const activeFont = FONT_FAMILIES.find((font) => font.value === activeFontFamilyAttr) ?? FONT_FAMILIES[0];
  // El tamaño que se ve: el elegido o, si no hay, el del título o párrafo donde está el cursor
  const blockPx = blockFontPx(currentBlock, apa);
  const sizeOptions = fontSizeOptions(blockPx);
  const selectedSizes = editor.state.selection.empty ? [] : selectedFontSizes(editor, apa);
  const sizePx = selectedSizes[0] ?? parseFontPx(editor.getAttributes('textStyle').fontSize) ?? blockPx;
  const activeSize = {
    px: sizePx,
    /** Lo seleccionado tiene letra de varios tamaños. */
    mixed: selectedSizes.length > 1,
    /** Distinto del propio del bloque. */
    custom: sizePx !== blockPx,
    label: selectedSizes.length > 1 ? 'varios' : String(sizePx),
  };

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
    sizeOptions,
    blockPx,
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
