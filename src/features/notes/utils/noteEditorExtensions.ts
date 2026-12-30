import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { TextAlign } from '@tiptap/extension-text-align';
import { Subscript as SubscriptMark } from '@tiptap/extension-subscript';
import { Superscript as SuperscriptMark } from '@tiptap/extension-superscript';
import { BlockMath, InlineMath } from '@tiptap/extension-mathematics';
import { HangingIndent } from '../extensions/HangingIndent';
import { LineHeight } from '../extensions/LineHeight';
import { NoteHighlight } from '../extensions/NoteHighlight';
import { NoteImage } from '../extensions/NoteImage';
import { NoteTable, NoteTableRow } from '../extensions/NoteTable';
import { NoteTableCell, NoteTableHeader } from '../extensions/NoteTableCell';
import { PageBreak } from '../extensions/PageBreak';
import { Pagination } from '../extensions/Pagination';
import { ParagraphFormat } from '../extensions/ParagraphFormat';
import { SearchReplace } from '../extensions/SearchReplace';
import { VoiceNoteNode } from '../extensions/VoiceNoteNode';
import type { FormulaEdit } from '../types/editorToolbar';

interface NoteEditorExtensionsOptions {
  /** Lector (app de Android): las fórmulas no se abren para editarlas. */
  readOnly?: boolean;
  placeholder: string;
  /** Tocar una fórmula del texto la abre para editarla. */
  onEditFormula: (formula: FormulaEdit) => void;
}

/** Todo lo que sabe hacer el editor de apuntes: texto, listas, tablas, fórmulas, fotos, voz y páginas. */
export function noteEditorExtensions({ placeholder, onEditFormula, readOnly = false }: NoteEditorExtensionsOptions) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      // Enlaces: se editan con el botón de la barra (tocar uno no lo abre mientras se escribe)
      link: { openOnClick: false, autolink: true, defaultProtocol: 'https', HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' } },
    }),
    // Color, fuente y tamaño de texto (span con style), desde la barra
    TextStyle,
    Color,
    FontFamily,
    FontSize,
    // Alineación de párrafos y títulos (style="text-align")
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    SubscriptMark,
    SuperscriptMark,
    PageBreak,
    // Fórmulas en notación matemática (LaTeX dibujado con KaTeX), en la línea o centradas aparte
    // (la centrada va en modo «display»: límites de integrales y sumatorias arriba y abajo, más grande)
    InlineMath.configure({
      katexOptions: { throwOnError: false, strict: 'ignore' },
      onClick: (node, pos) => !readOnly && onEditFormula({ latex: String(node.attrs.latex ?? ''), pos, kind: 'inline' }),
    }),
    BlockMath.configure({
      katexOptions: { throwOnError: false, strict: 'ignore', displayMode: true },
      onClick: (node, pos) => !readOnly && onEditFormula({ latex: String(node.attrs.latex ?? ''), pos, kind: 'block' }),
    }),
    // Sangría francesa de las referencias APA (clase «apa-ref» en el párrafo)
    HangingIndent,
    // Paginación A4 real en la vista de hoja (no hace nada fuera de ella)
    Pagination,
    // Buscar y reemplazar (Ctrl+F / Ctrl+H en la PC)
    SearchReplace,
    // Interlineado de párrafos y títulos
    LineHeight,
    // Sangría y espaciado del párrafo (Disposición en la PC)
    ParagraphFormat,
    // Tablas con fila de encabezado; en el teléfono se desplazan de lado si no caben
    // Son las propias: bordes que se arrastran (NoteTable, NoteTableRow) y sombreado por nombre de tono
    // (NoteTableCell/Header). El cambio de tamaño de TipTap solo funciona con el mouse
    NoteTable.configure({ resizable: false }),
    NoteTableRow,
    NoteTableCell,
    NoteTableHeader,
    NoteImage.configure({
      inline: false,
      allowBase64: true,
      // TipTap 3 ya declara la imagen como arrastrable (draggable: true en el nodo)
      HTMLAttributes: {
        class: 'rounded-2xl max-w-full my-3 block mx-auto cursor-pointer select-none transition-shadow duration-150',
      },
    }),
    VoiceNoteNode,
    Placeholder.configure({ placeholder }),
    NoteHighlight,
    // Lista de tareas: cada casilla es un elemento; nested permite subtareas y varias líneas por tarea
    TaskList,
    TaskItem.configure({
      nested: true,
      a11y: {
        checkboxLabel: (node, checked) => `${checked ? 'Hecha' : 'Pendiente'}: ${node.textContent.trim() || 'tarea sin texto'}`,
      },
    }),
  ];
}
