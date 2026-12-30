import type React from 'react';
import {
  Highlighter,
  Link as LinkIcon,
  ClipboardPaste,
  Copy,
  Scissors,
  UnfoldVertical,
  AArrowUp,
  AArrowDown,
  Paintbrush,
  TextSelect,
  Search,
  Replace,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  ListChecks,
  Pilcrow,
  Code,
  Palette,
  Type,
  ALargeSmall,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  IndentIncrease,
  IndentDecrease,
  Subscript,
  Superscript,
  RemoveFormatting,
  CaseSensitive,
} from 'lucide-react';
import type { ToolbarAction, ToolbarGroup } from '../types/editorToolbar';
import type { ToolbarContext } from '../types/toolbarContext';
import { clipboardCommand, pastePlainText } from './editorClipboard';
import { HIGHLIGHT_BUTTON_LABEL } from './editorToolbarOptions';
import { nextFontSize, type FontSizeOption } from './fontSizes';
import { offWhen } from './optionHelp';

/** El mismo tope que los campos de Disposición. */
const MAX_INDENT_CM = 10;
/** Ancho de los cuadros de colores. */
const COLOR_MENU_PX = 380;

/** Apartado «Inicio»: las mismas acciones en el teléfono (una fila) y en la PC (dos filas, como Word). */
export function buildHomeGroups(context: ToolbarContext): ToolbarGroup[] {
  const { editor, docked, format, menus, showNotice, lastHighlight, painterActive, togglePainter, showMarks, toggleMarks, openSearch, openLinkDialog } = context;
  const { activeHighlight, activeTextColor, listItemType, activeFont, activeSize, blockPx, activeLineHeight } = format;
  const { openMenu, toggleMenu, openAnchoredMenu } = menus;
  const chain = () => editor.chain().focus();

  const align = (value: 'left' | 'center' | 'right' | 'justify', label: string, icon: React.ComponentType<{ className?: string }>): ToolbarAction => ({
    id: `align-${value}`,
    label,
    icon,
    run: () => chain().setTextAlign(value).run(),
    isActive: value === 'left' ? !editor.isActive({ textAlign: 'center' }) && !editor.isActive({ textAlign: 'right' }) && !editor.isActive({ textAlign: 'justify' }) : editor.isActive({ textAlign: value }),
  });

  // ── PC: acciones nuevas de la cinta tipo Word ────────────────────────────
  const larger = nextFontSize(activeSize.px, blockPx, 1);
  const smaller = nextFontSize(activeSize.px, blockPx, -1);
  const applySize = (option: FontSizeOption | null) => {
    if (option?.value) chain().setFontSize(option.value).run();
    else if (option) chain().unsetFontSize().run();
  };
  const noSelection = editor.state.selection.empty;
  const actPaste: ToolbarAction = { id: 'paste', label: 'Pegar como texto (Ctrl+V pega con formato)', icon: ClipboardPaste, run: () => void pastePlainText(editor, showNotice) };
  const actCut: ToolbarAction = { id: 'cut', label: 'Cortar (Ctrl+X)', icon: Scissors, run: () => clipboardCommand(editor, 'cut', showNotice), ...offWhen(noSelection, 'Primero elige el texto que quieres cortar.') };
  const actCopy: ToolbarAction = { id: 'copy', label: 'Copiar (Ctrl+C)', icon: Copy, run: () => clipboardCommand(editor, 'copy', showNotice), ...offWhen(noSelection, 'Primero elige el texto que quieres copiar.') };
  const actPainter: ToolbarAction = {
    id: 'painter',
    shortLabel: 'Copiar formato',
    label: painterActive ? 'Copiar formato: selecciona el texto al que quieres darle este formato' : 'Copiar formato',
    icon: Paintbrush,
    run: togglePainter,
    isActive: painterActive,
  };
  const actGrow: ToolbarAction = { id: 'grow', label: 'Agrandar fuente', icon: AArrowUp, run: () => applySize(larger), ...offWhen(larger === null, 'Ya es el tamaño más grande.') };
  const actShrink: ToolbarAction = { id: 'shrink', label: 'Achicar fuente', icon: AArrowDown, run: () => applySize(smaller), ...offWhen(smaller === null, 'Ya es el tamaño más pequeño.') };
  const actMarks: ToolbarAction = { id: 'marks', label: 'Mostrar marcas de párrafo (¶)', icon: Pilcrow, run: toggleMarks, isActive: showMarks };
  const actFind: ToolbarAction = { id: 'find', label: 'Buscar (Ctrl+F)', icon: Search, run: () => openSearch('find') };
  const actReplace: ToolbarAction = { id: 'replace', label: 'Reemplazar (Ctrl+H)', icon: Replace, run: () => openSearch('replace') };
  const actSelectAll: ToolbarAction = { id: 'select-all', label: 'Seleccionar todo (Ctrl+A)', icon: TextSelect, run: () => chain().selectAll().run() };
  // Acciones de Inicio: las mismas en el teléfono (una fila) y en la PC (dos filas, como Word)
  const actBold: ToolbarAction = { id: 'bold', label: 'Negrita (Ctrl+B)', icon: Bold, run: () => chain().toggleBold().run(), isActive: editor.isActive('bold') };
  const actItalic: ToolbarAction = { id: 'italic', label: 'Cursiva (Ctrl+I)', icon: Italic, run: () => chain().toggleItalic().run(), isActive: editor.isActive('italic') };
  const actUnderline: ToolbarAction = { id: 'underline', label: 'Subrayado (Ctrl+U)', icon: Underline, run: () => chain().toggleUnderline().run(), isActive: editor.isActive('underline') };
  const actHighlight: ToolbarAction = {
    id: 'highlight',
    label: HIGHLIGHT_BUTTON_LABEL,
    icon: Highlighter,
    run: () => openAnchoredMenu('highlight', HIGHLIGHT_BUTTON_LABEL, COLOR_MENU_PX),
    isActive: editor.isActive('highlight') || openMenu === 'highlight',
    indicatorColor: activeHighlight ?? lastHighlight,
    menuTrigger: true,
  };
  const actColor: ToolbarAction = {
    id: 'color',
    label: 'Color del texto',
    icon: Palette,
    run: () => openAnchoredMenu('color', 'Color del texto', COLOR_MENU_PX),
    isActive: openMenu === 'color',
    indicatorHex: activeTextColor ?? undefined,
    menuTrigger: true,
  };
  const actBullet: ToolbarAction = { id: 'bullet', label: 'Lista con viñetas', icon: List, run: () => chain().toggleBulletList().run(), isActive: editor.isActive('bulletList') };
  const actOrdered: ToolbarAction = { id: 'ordered', label: 'Lista numerada', icon: ListOrdered, run: () => chain().toggleOrderedList().run(), isActive: editor.isActive('orderedList') };
  const actTasks: ToolbarAction = { id: 'tasks', label: 'Lista de tareas', icon: ListChecks, run: () => chain().toggleTaskList().run(), isActive: editor.isActive('taskList') };
  // En una lista cambia el nivel; en un párrafo o un título, lo corre un centímetro (como Word)
  const inList = editor.isActive('listItem') || editor.isActive('taskItem');
  const block = editor.isActive('heading') ? 'heading' : 'paragraph';
  const indentLeft = Number(editor.getAttributes(block).indentLeft ?? 0);
  const indentBy = (step: 1 | -1) => {
    const next = Math.min(MAX_INDENT_CM, Math.max(0, indentLeft + step));
    chain().setParagraphFormat({ indentLeft: next || null }).run();
  };
  const actOutdent: ToolbarAction = {
    id: 'outdent',
    label: 'Disminuir sangría',
    icon: IndentDecrease,
    run: () => (inList ? chain().liftListItem(listItemType).run() : indentBy(-1)),
    ...(inList ? offWhen(!editor.can().liftListItem(listItemType), 'Este punto ya está en el primer nivel.') : offWhen(indentLeft <= 0, 'El párrafo ya está pegado al margen.')),
  };
  const actIndent: ToolbarAction = {
    id: 'indent',
    label: 'Aumentar sangría',
    icon: IndentIncrease,
    run: () => (inList ? chain().sinkListItem(listItemType).run() : indentBy(1)),
    ...(inList
      ? offWhen(!editor.can().sinkListItem(listItemType), 'El primer punto de la lista no puede bajar de nivel. Prueba con el siguiente.')
      : editor.isActive('codeBlock')
        ? offWhen(true, 'El bloque de código no lleva sangría.')
        : offWhen(indentLeft >= MAX_INDENT_CM, `La sangría ya llegó al máximo: ${MAX_INDENT_CM} cm.`)),
  };
  const actStrike: ToolbarAction = { id: 'strike', label: 'Tachado', icon: Strikethrough, run: () => chain().toggleStrike().run(), isActive: editor.isActive('strike') };
  const actSubscript: ToolbarAction = { id: 'subscript', label: 'Subíndice (H₂O)', icon: Subscript, run: () => chain().toggleSubscript().run(), isActive: editor.isActive('subscript') };
  const actSuperscript: ToolbarAction = { id: 'superscript', label: 'Superíndice (x²)', icon: Superscript, run: () => chain().toggleSuperscript().run(), isActive: editor.isActive('superscript') };
  const actCaseAct: ToolbarAction = { id: 'case', label: 'Mayúsculas y minúsculas (Aa)', icon: CaseSensitive, run: () => toggleMenu('case'), isActive: openMenu === 'case', menuTrigger: true };
  const actCode: ToolbarAction = { id: 'code', label: 'Código en línea', icon: Code, run: () => chain().toggleCode().run(), isActive: editor.isActive('code') };
  const actFont: ToolbarAction = { id: 'font', label: `Fuente: ${activeFont.label}`, icon: Type, run: () => toggleMenu('font'), isActive: openMenu === 'font' || activeFont.value !== null, menuTrigger: true };
  const actSize: ToolbarAction = { id: 'size', label: `Tamaño: ${activeSize.label}`, icon: ALargeSmall, run: () => toggleMenu('size'), isActive: openMenu === 'size' || activeSize.custom, menuTrigger: true };
  const actClear: ToolbarAction = { id: 'clear', label: 'Borrar formato', icon: RemoveFormatting, run: () => chain().unsetAllMarks().clearNodes().run() };
  const actLink: ToolbarAction = { id: 'link', label: editor.isActive('link') ? 'Editar enlace' : 'Enlace', icon: LinkIcon, run: openLinkDialog, isActive: editor.isActive('link') };
  const alignLeft = align('left', 'Alinear a la izquierda', AlignLeft);
  const alignCenter = align('center', 'Centrar', AlignCenter);
  const alignRight = align('right', 'Alinear a la derecha', AlignRight);
  const alignJustify = align('justify', 'Justificar', AlignJustify);
  const actSpacing: ToolbarAction = {
    id: 'spacing',
    label: `Interlineado: ${activeLineHeight.label}`,
    icon: UnfoldVertical,
    run: () => openAnchoredMenu('spacing', 'Interlineado'),
    isActive: openMenu === 'spacing' || activeLineHeight.value !== null,
    menuTrigger: true,
  };

  /** PC: con la ventana ancha, los menos conocidos llevan su nombre al lado del dibujo. */
  const named = (action: ToolbarAction, shortLabel: string, labeled: 'wide' | 'widest' = 'wide'): ToolbarAction => ({ ...action, shortLabel, labeled });

  // De lo más usado a lo menos usado al tomar apuntes: lo frecuente queda a la vista sin desplazar la barra
  return docked
    ? [
        // PC: como la cinta de Word: Portapapeles, Fuente, Párrafo, Estilos y Edición
        { label: 'Portapapeles', actions: [], rows: [[actPaste, actCut], [actCopy, named(actPainter, 'Copiar formato')]] },
        {
          label: 'Fuente',
          actions: [],
          rows: [
            [actFont, actSize, actGrow, actShrink, actClear],
            [actBold, actItalic, actUnderline, actStrike, actSubscript, actSuperscript, actCaseAct, actCode, actHighlight, actColor],
          ],
        },
        {
          label: 'Párrafo',
          actions: [],
          rows: [
            [actBullet, actOrdered, actTasks, actOutdent, actIndent, actMarks],
            [alignLeft, alignCenter, alignRight, alignJustify, named(actSpacing, 'Interlineado')],
          ],
        },
        { label: 'Estilos', actions: [], gallery: true },
        { label: 'Edición', actions: [], rows: [[named(actFind, 'Buscar', 'widest'), named(actReplace, 'Reemplazar', 'widest')], [named(actSelectAll, 'Seleccionar todo', 'widest')]] },
      ]
    : [
        // Con texto elegido, también «Enlace»: es lo otro que se hace con una selección
        { label: 'Estilo de texto', actions: [actBold, actItalic, actUnderline, actHighlight, actColor, ...(noSelection ? [] : [actLink])] },
        { label: 'Listas', actions: [actBullet, actOrdered, actTasks, actOutdent, actIndent] },
        { label: 'Alineación', actions: [alignLeft, alignCenter, alignRight, alignJustify, actSpacing] },
        { label: 'Más formato', actions: [actStrike, actSubscript, actSuperscript, actCaseAct, actCode] },
        { label: 'Fuente', actions: [actFont, actSize, actClear] },
      ];
}
