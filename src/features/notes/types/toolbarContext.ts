import type { Editor } from '@tiptap/react';
import type { HighlightColor } from '../extensions/NoteHighlight';
import type { ToolbarMenus } from '../hooks/useToolbarMenus';
import type { TextFormat } from '../utils/textFormat';
import type { EditorApa, EditorCommand, EditorPageLayout, PageLayoutChange } from './editorToolbar';

/** Lo que necesitan los botones de la barra: el editor, lo que está activo y lo que abre cada uno. */
export interface ToolbarContext {
  editor: Editor;
  /** PC: la cinta va acoplada arriba, en dos filas como Word. */
  docked: boolean;
  format: TextFormat;
  menus: ToolbarMenus;
  showNotice: (text: string) => void;
  lastHighlight: HighlightColor;
  painterActive: boolean;
  togglePainter: () => void;
  showMarks: boolean;
  toggleMarks: () => void;
  openSearch: (mode: 'find' | 'replace') => void;
  isProcessingImage: boolean;
  openCamera: () => void;
  openGallery: () => void;
  openShapes: () => void;
  openDiagram: () => void;
  onRecordVoice?: () => void;
  canPasteImage: boolean;
  pasteImage: () => Promise<void>;
  openLinkDialog: () => void;
  openDatePicker: () => void;
  openFormula: () => void;
  openReference: () => void;
  apa?: EditorApa;
  pageLayout?: EditorPageLayout;
  onPageLayoutChange?: PageLayoutChange;
  viewCommands: EditorCommand[];
  fileCommands: EditorCommand[];
  navOpen: boolean;
  toggleNav: () => void;
}
