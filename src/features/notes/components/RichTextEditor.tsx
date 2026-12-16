import React, { useRef, useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import { TextAlign } from '@tiptap/extension-text-align';
import { Subscript as SubscriptMark } from '@tiptap/extension-subscript';
import { Superscript as SuperscriptMark } from '@tiptap/extension-superscript';
import { PageBreak } from '../extensions/PageBreak';
import { Pagination } from '../extensions/Pagination';
import type { Mark as ProseMirrorMark } from '@tiptap/pm/model';
import { SearchReplace, getSearchState } from '../extensions/SearchReplace';
import { LineHeight, LINE_HEIGHTS } from '../extensions/LineHeight';
import { ParagraphFormat, type ParagraphFormatValues } from '../extensions/ParagraphFormat';
import { MARGIN_PRESETS, PAPER_SIZES } from '../utils/pageSetup';
import type { NoteMargins, NotePageSetup, NotePaperSize } from '../types';
import { BlockMath, InlineMath } from '@tiptap/extension-mathematics';
import { FormulaModal, type FormulaKind } from './FormulaModal';
import { HangingIndent } from '../extensions/HangingIndent';
import { CASE_MODES, applyCaseToSelection } from '../utils/textCase';
import { ensureReferencesSection, focusReferences, insertCoverPage, insertReference, sortReferences, type CoverInfo } from '../utils/apaDocument';
import { ReferenceGeneratorModal } from './ReferenceGeneratorModal';
import { TableKit } from '@tiptap/extension-table';
import {
  DEFAULT_HIGHLIGHT,
  HIGHLIGHT_COLORS,
  NoteHighlight,
  isHighlightColor,
  type HighlightColor,
} from '../extensions/NoteHighlight';
import { NodeSelection, Selection, type EditorState } from '@tiptap/pm/state';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { EditorView } from '@tiptap/pm/view';
import { wordAtPosition, type WordRange } from '../utils/wordAtPosition';
import { addWordToDictionary, hasSpellingContextMenu, onTextContextMenu, requestSpellingContextMenu } from '../services/spellingService';

/** La palabra mal escrita del clic derecho, dónde está en el apunte y cómo podría escribirse. */
type Misspelling = WordRange & { suggestions: string[] };

/**
 * Ubica en el apunte la palabra que marcó el corrector: la selección (al hacer clic derecho, Windows
 * selecciona la palabra) o la palabra bajo el puntero. Si no coincide, no se ofrece reemplazarla.
 */
function findMisspelling(state: EditorState, pos: number, word: string, suggestions: string[]): Misspelling | null {
  const { from, to } = state.selection;
  if (from !== to && state.doc.textBetween(from, to) === word) return { word, from, to, suggestions };
  const range = wordAtPosition(state.doc, pos);
  return range && range.word === word ? { ...range, suggestions } : null;
}

/** Una opción del menú del clic derecho del texto (PC). */
interface ContextMenuItem {
  id: string;
  label: string;
  /** Sin icono, el texto se alinea con los demás (sugerencias de ortografía). */
  icon?: React.ComponentType<{ className?: string }>;
  run: () => void;
  disabled?: boolean;
  shortcut?: string;
  /** En negrita: las sugerencias de ortografía, como en Word. */
  emphasis?: boolean;
}
import {
  MAX_IMAGE_WIDTH,
  MIN_IMAGE_WIDTH,
  NoteImage,
  SIDE_IMAGE_DEFAULT_WIDTH,
  clampImageWidth,
  type ImageAlign,
  type NoteImageAttrs,
} from '../extensions/NoteImage';
import { VoiceNoteNode } from '../extensions/VoiceNoteNode';
import { NoteTableCell, NoteTableHeader } from '../extensions/NoteTableCell';
import { toHexColor } from '../utils/colorHex';
import { hasMultiCellSelection, shadeTableCells, type ShadeTarget } from '../utils/tableShading';
import { findNodePos, insertBlockNodeInView, moveBlockNodeInView } from '../utils/editorInsert';
import { ImageEditModal } from './ImageEditModal';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eraser,
  Highlighter,
  ClipboardPaste,
  Copy,
  Scissors,
  Trash2,
  X,
  ChevronUp,
  UnfoldVertical,
  AArrowUp,
  AArrowDown,
  Hash,
  Columns2,
  Paintbrush,
  ListTree,
  FileX2,
  TextSelect,
  Search,
  PanelLeft,
  Replace,
  ReplaceAll,
  ZoomIn,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Camera,
  Plus,
  Image as ImageIcon,
  Mic,
  Loader2,
  Heading1,
  Heading2,
  Heading3,
  Pilcrow,
  SquareCode,
  ChevronDown,
  Code,
  Link as LinkIcon,
  Palette,
  Table as TableIcon,
  BetweenHorizontalEnd,
  BetweenVerticalEnd,
  TableRowsSplit,
  TableColumnsSplit,
  Grid2x2X,
  PaintBucket,
  PanelTop,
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
  Omega,
  SeparatorHorizontal,
  TableCellsMerge,
  TableCellsSplit,
  BetweenHorizontalStart,
  CaseSensitive,
  Radical,
  ScissorsLineDashed,
  ImagePlus,
  CalendarPlus,
  GraduationCap,
  FilePlus2,
  Library,
  BookPlus,
  WrapText,
  ArrowDownAZ,
  Move,
  Scaling,
  Edit2,
  ArrowDownToLine,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  MoreVertical,
  Unlink,
} from 'lucide-react';
import { compressImage } from '../utils/imageCompression';
import { IMAGE_ACCEPT, isImageFile } from '../../../shared/utils/imageFormats';
import { ImageZoomModal } from '../../../shared/components/ImageZoomModal';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/atoms';
import { DatePickerDialog } from '../../../shared/components/pickers/DatePickerField';
import { Capacitor } from '@capacitor/core';
import {
  blobToDataUrl,
  copyImageToSystemClipboard,
  readImageFromSystemClipboard,
  type ImageCopyResult,
} from '../../../shared/utils/imageClipboard';
import { ScrollArrow } from '../../../shared/components/ScrollRow';

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  /** Texto discreto en el pie de la barra (p. ej. contador de palabras). */
  statusSlot?: React.ReactNode;
  onEditorReady?: (editor: Editor) => void;
  onImageError?: (message: string) => void;
  /** Clase de animación de la barra (va en un portal y no hereda la animación del editor). */
  toolbarMotionClass?: string;
  /**
   * PC: hueco bajo la barra de título donde se acopla la cinta, como en Word. Sin él (teléfono),
   * la barra va fija abajo, en la zona del pulgar.
   */
  toolbarHost?: HTMLElement | null;
  /** PC: hueco de la barra de estado inferior donde va el pie (avisos y contador). */
  statusHost?: HTMLElement | null;
  /**
   * Barra de título del documento. PC: va en la fila de pestañas, como en Word. Teléfono: es la
   * segunda fila de la barra de abajo (no hay cabecera arriba). A la izquierda (volver)…
   */
  ribbonLeading?: React.ReactNode;
  /** …en el centro (título y estado del guardado)… */
  ribbonCenter?: React.ReactNode;
  /** …y a la derecha (deshacer y rehacer; en el teléfono, también la vista). */
  ribbonTrailing?: React.ReactNode;
  /** Si existe, la barra muestra el micrófono para grabar una nota de voz. */
  onRecordVoice?: () => void;
  /** Apartado «Vista» de la barra (vista de hoja, modo enfoque…). */
  viewCommands?: EditorCommand[];
  /** Apartado «Archivo» de la barra (compartir, exportar, imprimir…). */
  fileCommands?: EditorCommand[];
  /** PC: «Archivo» abre una pantalla completa (como la de Word) en vez de una fila de la cinta. */
  onOpenBackstage?: () => void;
  /** PC: configuración de página del apunte (pestaña Disposición y número de página en Insertar). */
  pageLayout?: { size: NotePaperSize; margins: NoteMargins; pageNumbers: boolean; apa: boolean };
  onPageLayoutChange?: (change: NotePageSetup) => void;
  /** Normas APA del apunte: si existe, la barra muestra el apartado «APA». */
  apa?: { enabled: boolean; onToggle: () => void; cover: CoverInfo };
}

/** Un botón de la barra: también lo usa NoteEditor para los apartados Vista y Archivo. */
export interface EditorCommand {
  id: string;
  label: string;
  /** PC: texto del botón rotulado (el `label` sigue siendo el nombre accesible y la ayuda). */
  shortLabel?: string;
  /** PC: grupo de la cinta en el que va (Vista: «Vistas», «Mostrar» o «Zoom»). */
  group?: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
  isActive?: boolean;
  disabled?: boolean;
}

interface ToolbarAction {
  id: string;
  label: string;
  /** PC: texto del botón cuando va rotulado (`labeled`). */
  shortLabel?: string;
  /** PC: botón con ícono y texto, como los de Insertar en Word. */
  labeled?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
  isActive?: boolean;
  disabled?: boolean;
  /** Franja de color bajo el ícono (el resaltador muestra el color que aplicará). */
  indicatorColor?: HighlightColor;
  /** Franja de color libre (el color de texto activo). */
  indicatorHex?: string;
  /** Abre un menú de la barra: tocar fuera de él no lo cierra si se toca este botón. */
  menuTrigger?: boolean;
}

interface ImageClip {
  src: string;
  alt?: string;
}

/** Archivos de imagen de un pegado o arrastre (algunos WebView solo los exponen en items). */
function imageFilesFrom(data: DataTransfer | null): File[] {
  if (!data) return [];
  // Los archivos vacíos (0 bytes) se descartan: no hay imagen que insertar
  const files = Array.from(data.files).filter((file) => isImageFile(file) && file.size > 0);
  if (files.length > 0) return files;
  return Array.from(data.items)
    .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null && file.size > 0);
}

/**
 * ¿El pegado trae una imagen del portapapeles de Android? Puede llegar como archivo, como lista
 * de URI o como el texto "content://…" del FileProvider, según la versión del WebView.
 */
function pasteLooksLikeImage(data: DataTransfer | null): boolean {
  if (!data) return false;
  if (Array.from(data.items).some((item) => item.type.startsWith('image/'))) return true;
  if (data.types.includes('text/uri-list')) return true;
  return /^content:\/\/\S+$/i.test(data.getData('text/plain').trim());
}

/** Inserta una foto en la selección (o en `pos`, al soltar un arrastre) con el cursor debajo. */
function insertImageInView(view: EditorView, src: string, alt: string, pos?: number): void {
  const imageType = view.state.schema.nodes.image;
  if (imageType) insertBlockNodeInView(view, imageType.create({ src, alt }), pos);
}

/** Bloques que se seleccionan enteros y tienen su propia barra de acciones. */
type MediaKind = 'image' | 'voiceNote';

function mediaKindOf(node: PMNode): MediaKind | null {
  return node.type.name === 'image' || node.type.name === 'voiceNote' ? node.type.name : null;
}

const MEDIA_LABEL: Record<MediaKind, string> = { image: 'Imagen', voiceNote: 'Nota de voz' };

/** Tamaños rápidos del menú de tamaño (en % del ancho del apunte). */
const IMAGE_SIZE_PRESETS = [
  { label: 'S', width: 33, name: 'Pequeña' },
  { label: 'M', width: 50, name: 'Mediana' },
  { label: 'L', width: 75, name: 'Grande' },
  { label: 'XL', width: 100, name: 'Ancho completo' },
] as const;

/** Aviso tras copiar/cortar: dice dónde quedó la foto y, si falló, por qué. */
function copyNoticeText(verb: string, result: ImageCopyResult): string {
  return result.ok
    ? `Imagen ${verb}. Ya puedes pegarla en WhatsApp u otra app.`
    : `Imagen ${verb} solo en el apunte (${result.error ?? "error desconocido"}). Usa «Pegar imagen».`;
}

type ToolbarButtonProps = Omit<ToolbarAction, 'id' | 'run'> & {
  onClick: () => void;
  /** Botones del grupo fijo (cámara, galería, micrófono): color del contenedor tonal. */
  tonal?: boolean;
  /** Muestra el texto junto al ícono (apartados con pocas opciones: Vista, Archivo). */
  showLabel?: boolean;
  /** PC: botón de 32 px para la cinta de dos filas. */
  compact?: boolean;
};

const ToolbarButton: React.FC<ToolbarButtonProps> = ({ label, shortLabel, labeled = false, icon: Icon, onClick, isActive, disabled, tonal = false, indicatorColor, indicatorHex, menuTrigger, showLabel: showLabelProp = false, compact = false }) => {
  const isToggle = isActive !== undefined;
  const showLabel = showLabelProp || labeled;
  return (
    <button
      type="button"
      // Evita que el botón robe el foco: la selección y el teclado del móvil se mantienen
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={isToggle && !menuTrigger ? isActive : undefined}
      aria-haspopup={menuTrigger ? 'menu' : undefined}
      aria-expanded={menuTrigger ? isActive : undefined}
      data-menu-trigger={menuTrigger ? 'true' : undefined}
      title={label}
      className={`relative flex shrink-0 items-center justify-center transition-all ${compact ? 'h-7 rounded-md' : 'h-[38px] rounded-xl'} ${showLabel ? (compact ? 'w-7 gap-2 text-xs font-bold min-[1100px]:w-auto min-[1100px]:px-3' : 'gap-2 px-3 text-xs font-bold') : compact ? 'w-7' : 'w-[38px]'} duration-150 ease-out active:scale-95 disabled:pointer-events-none disabled:opacity-40 ${
        isActive
          ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
          : tonal
            ? 'text-[var(--color-md-on-secondary-container)] hover:bg-black/5 dark:hover:bg-white/10'
            : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
      }`}
    >
      <Icon className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'} aria-hidden="true" />
      {/* El rótulo corto es para la cinta compacta de la PC; en el teléfono se lee el nombre completo */}
      {showLabel && <span className={`whitespace-nowrap ${compact ? 'hidden min-[1100px]:inline' : ''}`}>{compact && shortLabel ? shortLabel : label}</span>}
      {indicatorColor && (
        <span
          data-color={indicatorColor}
          className="note-hl-swatch absolute bottom-1 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full ring-1 ring-black/10 dark:ring-white/15"
          aria-hidden="true"
        />
      )}
      {indicatorHex && (
        <span
          style={{ backgroundColor: indicatorHex }}
          className="absolute bottom-1 left-1/2 h-[3px] w-5 -translate-x-1/2 rounded-full ring-1 ring-black/10 dark:ring-white/15"
          aria-hidden="true"
        />
      )}
    </button>
  );
};

/** Colores de texto: tonos medios que se leen sobre fondo claro y oscuro. */
const TEXT_COLORS = [
  { id: 'red', label: 'Rojo', value: '#DC2626' },
  { id: 'orange', label: 'Naranja', value: '#EA580C' },
  { id: 'amber', label: 'Ámbar', value: '#CA8A04' },
  { id: 'green', label: 'Verde', value: '#16A34A' },
  { id: 'blue', label: 'Azul', value: '#2563EB' },
  { id: 'purple', label: 'Morado', value: '#9333EA' },
  { id: 'pink', label: 'Rosa', value: '#DB2777' },
  { id: 'gray', label: 'Gris', value: '#6B7280' },
] as const;

type BlockType = 'paragraph' | 'h1' | 'h2' | 'h3' | 'quote' | 'code';

/** Tipos de bloque del menú «Texto ▾» (reemplaza los botones sueltos de H1, H2 y cita). */
const BLOCK_TYPES: { id: BlockType; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'paragraph', label: 'Texto normal', short: 'Texto', icon: Pilcrow },
  { id: 'h1', label: 'Título 1', short: 'Título 1', icon: Heading1 },
  { id: 'h2', label: 'Título 2', short: 'Título 2', icon: Heading2 },
  { id: 'h3', label: 'Título 3', short: 'Título 3', icon: Heading3 },
  { id: 'quote', label: 'Cita destacada', short: 'Cita', icon: Quote },
  { id: 'code', label: 'Bloque de código', short: 'Código', icon: SquareCode },
];

/** PC: vista previa de cada estilo en la galería («Aa» con el aspecto del bloque). */
const STYLE_PREVIEW_CLASS: Record<BlockType, string> = {
  paragraph: 'text-sm',
  h1: 'text-lg font-black',
  h2: 'text-base font-bold',
  h3: 'text-sm font-bold',
  quote: 'border-l-2 border-current pl-1 text-sm italic',
  code: 'font-mono text-xs',
};

/** Fuentes del menú «Fuente» (null = la de la app). */
const FONT_FAMILIES = [
  { id: 'default', label: 'Predeterminada', value: null },
  { id: 'serif', label: 'Con serifa', value: 'Georgia, serif' },
  { id: 'mono', label: 'Monoespaciada', value: 'ui-monospace, Consolas, monospace' },
] as const;

/** Tamaños del menú «Tamaño» (null = el normal del apunte). */
const FONT_SIZES = [
  { id: 'small', label: 'Pequeño', value: '13px', px: 13 },
  { id: 'normal', label: 'Normal', value: null, px: 16 },
  { id: 'large', label: 'Grande', value: '19px', px: 19 },
  { id: 'xlarge', label: 'Muy grande', value: '24px', px: 24 },
  { id: 'huge', label: 'Enorme', value: '30px', px: 30 },
] as const;

/** Símbolos frecuentes en apuntes universitarios (matemática, física, griego, flechas). */
const SYMBOLS = ['±', '×', '÷', '≈', '≠', '≤', '≥', '∞', '√', '∑', '∫', '∂', 'π', 'α', 'β', 'γ', 'δ', 'θ', 'λ', 'μ', 'σ', 'Ω', 'Δ', '∇', '→', '←', '↔', '⇒', '⇔', '∈', '∉', '⊂', '∪', '∩', '∀', '∃', '°', '²', '³', '½'];

/** Apartados de la barra, como las pestañas de Word en el teléfono. «Tabla» solo dentro de una tabla. */
type ToolbarSection = 'inicio' | 'insertar' | 'disposicion' | 'tabla' | 'apa' | 'vista' | 'archivo' | 'formato';
/** PC: el orden de Word (Archivo primero; «APA» se llama Referencias). */
const DOCKED_SECTION_ORDER: ToolbarSection[] = ['archivo', 'inicio', 'insertar', 'disposicion', 'apa', 'vista', 'tabla', 'formato'];
/** PC: grupos de la pestaña Vista, como en Word. */
const VIEW_GROUPS = ['Vistas', 'Mostrar', 'Zoom'];

const TOOLBAR_SECTIONS: { id: ToolbarSection; label: string }[] = [
  { id: 'inicio', label: 'Inicio' },
  { id: 'insertar', label: 'Insertar' },
  { id: 'disposicion', label: 'Disposición' },
  { id: 'tabla', label: 'Tabla' },
  { id: 'vista', label: 'Vista' },
  { id: 'apa', label: 'APA' },
  { id: 'archivo', label: 'Archivo' },
  // Pestaña contextual, como «Formato de imagen» de Word: solo con una foto o nota de voz seleccionada
  { id: 'formato', label: 'Formato de imagen' },
];

/** Menús que salen sobre la barra (uno a la vez). */
type ToolbarMenuId = 'block' | 'highlight' | 'color' | 'shade' | 'font' | 'size' | 'symbol' | 'case' | 'media' | 'spacing' | 'tablegrid' | 'margins' | 'pagesize' | 'section' | 'more' | 'paragraph';

/** Opciones del botón «+» de fotos y voz (teléfono): mismos nombres que en Insertar. */
const MEDIA_MENU_ITEMS: readonly { id: 'camera' | 'gallery' | 'voice'; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'camera', label: 'Foto con la cámara', icon: Camera },
  { id: 'gallery', label: 'Imagen de la galería', icon: ImageIcon },
  { id: 'voice', label: 'Nota de voz', icon: Mic },
];

const TOOLBAR_MENU_CLASS =
  'm3-menu-enter absolute bottom-[calc(100%+10px)] z-10 max-w-[calc(100vw-1rem)] origin-bottom rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]';

/** Una fecha en palabras («sábado, 28 de noviembre de 2026»); con mayúscula si abre un párrafo. */
function dateText(date: Date, capitalize: boolean): string {
  const text = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  return capitalize ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/** Completa lo escrito como enlace: sin esquema se asume https; un correo pasa a mailto. */
function normalizeLinkUrl(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  if (/^(https?:|mailto:|tel:)/i.test(text)) return text;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return `mailto:${text}`;
  return `https://${text}`;
}

/**
 * Márgenes que el cursor debe guardar al desplazarse: arriba la cabecera fija del editor (~80 px)
 * y abajo la barra de formato con su pie (~100 px) más un respiro para leer lo que se escribe.
 */
const CARET_SCROLL_MARGIN = { top: 96, bottom: 185, left: 0, right: 0 };
/** PC: alto de la barra de estado inferior más aire, para que el cursor no quede debajo. */
const DESKTOP_STATUS_BAR_SPACE = 64;

/**
 * Lleva el cursor a la franja visible: debajo del encabezado fijo y encima de la barra de formato
 * (que puede estar sobre el teclado). Usa coordenadas de pantalla, así sirve también con la hoja a
 * escala (zoom CSS), donde el desplazamiento de ProseMirror y el del sistema se pasaban de largo.
 */
function revealCaretInBand(view: EditorView, toolbar: HTMLElement | null): void {
  let caret: { top: number; bottom: number };
  try {
    caret = view.coordsAtPos(view.state.selection.head);
  } catch {
    return;
  }
  const viewport = window.visualViewport;
  const visibleTop = viewport ? viewport.offsetTop : 0;
  const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
  const toolbarRect = toolbar?.getBoundingClientRect();
  // PC: la cinta está arriba (acoplada bajo la barra de título) y abajo queda la barra de estado
  const toolbarOnTop = Boolean(toolbarRect && toolbarRect.bottom < (visibleTop + visibleBottom) / 2);
  const bandTop = toolbarOnTop && toolbarRect ? toolbarRect.bottom + 16 : visibleTop + CARET_SCROLL_MARGIN.top;
  const toolbarTop = toolbarRect ? toolbarRect.top : visibleBottom - CARET_SCROLL_MARGIN.bottom;
  const bandBottom = toolbarOnTop ? visibleBottom - DESKTOP_STATUS_BAR_SPACE : Math.min(visibleBottom, toolbarTop) - 24;
  // Pantalla demasiado baja para una franja útil: no se pelea con el sistema
  if (bandBottom - bandTop < 40) return;
  if (caret.bottom > bandBottom) window.scrollBy({ top: caret.bottom - bandBottom });
  else if (caret.top < bandTop) window.scrollBy({ top: caret.top - bandTop });
}

/** PC: el panel de navegación abierto o cerrado se recuerda en el dispositivo. */
const NAV_OPEN_KEY = 'agenda_note_nav_open';
function readNavOpen(): boolean {
  try {
    return localStorage.getItem(NAV_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

const LAST_HIGHLIGHT_KEY = 'agenda_last_highlight';
/** Etiqueta del botón del resaltador (también sirve para reconocerlo al cerrar la paleta). */
const HIGHLIGHT_BUTTON_LABEL = 'Resaltar (elige el color)';

function readLastHighlight(): HighlightColor {
  try {
    const saved = localStorage.getItem(LAST_HIGHLIGHT_KEY);
    return isHighlightColor(saved) ? saved : DEFAULT_HIGHLIGHT;
  } catch {
    return DEFAULT_HIGHLIGHT;
  }
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  content,
  onChange,
  placeholder = 'Comienza a redactar tu apunte aquí…',
  statusSlot,
  onRecordVoice,
  onEditorReady,
  onImageError,
  toolbarMotionClass = '',
  toolbarHost = null,
  statusHost = null,
  ribbonLeading,
  ribbonCenter,
  ribbonTrailing,
  viewCommands = [],
  fileCommands = [],
  onOpenBackstage,
  pageLayout,
  onPageLayoutChange,
  apa,
}) => {
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<{ src: string; alt?: string } | null>(null);
  const [imageClip, setImageClip] = useState<ImageClip | null>(null);
  // Modo «Mover»: el bloque elegido espera a que se toque su sitio nuevo en el texto
  const [moving, setMoving] = useState<{ node: PMNode; kind: MediaKind } | null>(null);
  // Copia para handleClick de ProseMirror, que se configura una sola vez al crear el editor
  const movingRef = useRef<{ node: PMNode; kind: MediaKind } | null>(null);
  useEffect(() => {
    movingRef.current = moving;
  }, [moving]);
  // Foto abierta en el editor de fotos (la instancia del nodo permite encontrarla al guardar)
  const [editingImage, setEditingImage] = useState<PMNode | null>(null);
  const [isSizeMenuOpen, setIsSizeMenuOpen] = useState(false);
  const sizeMenuRef = useRef<HTMLDivElement>(null);
  // Aviso breve en el pie de la barra; id distinto en cada aviso para reiniciar el temporizador
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  /**
   * Comprime e inserta fotos que llegan como archivo (pegar, arrastrar o el botón "Pegar imagen").
   * TipTap solo sabe pegar imágenes que vienen como HTML; las del portapapeles de Android llegan
   * como archivo y antes se ignoraban.
   */
  const insertImageFiles = async (view: EditorView, files: File[], pos?: number) => {
    setIsProcessingImage(true);
    try {
      for (const [index, file] of files.entries()) {
        try {
          const { blob } = await compressImage(file);
          insertImageInView(view, await blobToDataUrl(blob), file.name || 'Imagen pegada', index === 0 ? pos : undefined);
        } catch (err: unknown) {
          // El tipo y el tamaño de lo recibido permiten diagnosticar el fallo desde una captura
          const reason = err instanceof Error ? err.message : String(err);
          const kb = Math.max(1, Math.round(file.size / 1024));
          onImageError?.(`No se pudo insertar la imagen: ${reason} (${file.type || 'sin tipo'}, ${kb} KB).`);
        }
      }
    } finally {
      setIsProcessingImage(false);
    }
  };

  // La barra de formato (la usa el desplazamiento del cursor para saber dónde empieza)
  const toolbarRef = useRef<HTMLDivElement>(null);
  // Editor de fórmulas: nueva (sin pos) o la que se tocó en el texto (con su posición). Va antes de
  // useEditor porque la extensión de fórmulas abre este editor al tocar una fórmula
  const [formulaEdit, setFormulaEdit] = useState<{ latex: string; kind: FormulaKind; pos?: number } | null>(null);

  const editor = useEditor({
    // Re-render en cada transacción para que los estados activos de la barra sigan al cursor
    shouldRerenderOnTransaction: true,
    extensions: [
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
        onClick: (node, pos) => setFormulaEdit({ latex: String(node.attrs.latex ?? ''), pos, kind: 'inline' }),
      }),
      BlockMath.configure({
        katexOptions: { throwOnError: false, strict: 'ignore', displayMode: true },
        onClick: (node, pos) => setFormulaEdit({ latex: String(node.attrs.latex ?? ''), pos, kind: 'block' }),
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
      // Las celdas son las propias (NoteTableCell/Header): suman el sombreado por nombre de tono
      TableKit.configure({ table: { resizable: false }, tableCell: false, tableHeader: false }),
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
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    editorProps: {
      attributes: {
        // pb-44: espacio al final para que la última línea pueda subir por encima de la barra fija
        class:
          'min-h-full flex-1 w-full py-2 px-0.5 sm:px-1 focus:outline-none text-[var(--color-md-on-surface)] text-15px sm:text-base leading-relaxed max-w-none pb-44',
        'aria-label': 'Contenido del apunte',
      },
      // El cursor se considera "a la vista" solo si no queda bajo la cabecera fija (arriba) ni
      // bajo la barra de formato (abajo); al escribir, el editor desplaza para respetarlo
      // El cursor se mantiene entre el encabezado y la barra de formato con medidas de pantalla:
      // el cálculo propio de ProseMirror se pasaba de largo con la hoja a escala (zoom)
      handleScrollToSelection: (view) => {
        revealCaretInBand(view, toolbarRef.current);
        return true;
      },
      // Sin handleDOMEvents.click: tocar una foto la selecciona para editarla; el zoom es un botón.
      // En modo «Mover», el toque elige el sitio nuevo de la foto o la nota de voz.
      handleClick: (view, pos) => {
        const moving = movingRef.current;
        if (!moving) return false;
        const result = moveBlockNodeInView(view, moving.node, pos);
        // Tocar el propio elemento no lo mueve: se sigue esperando el sitio nuevo
        if (result === 'inside') return true;
        setMoving(null);
        if (result === 'missing') setNotice((prev) => ({ id: (prev?.id ?? 0) + 1, text: 'No se encontró el elemento a mover.' }));
        return true;
      },
      handlePaste: (view, event) => {
        const files = imageFilesFrom(event.clipboardData);
        // En Android el archivo que arma el WebView puede llegar vacío o dañado: se lee la imagen
        // real del portapapeles con el puente nativo y el del evento queda como respaldo
        if (Capacitor.isNativePlatform() && pasteLooksLikeImage(event.clipboardData)) {
          event.preventDefault();
          void (async () => {
            let native: File | null = null;
            try {
              native = await readImageFromSystemClipboard();
            } catch (err) {
              console.warn('Lectura nativa del portapapeles:', err);
            }
            if (native) await insertImageFiles(view, [native]);
            else if (files.length > 0) await insertImageFiles(view, files);
            else onImageError?.('No hay ninguna imagen en el portapapeles.');
          })();
          return true;
        }
        if (files.length === 0) return false;
        event.preventDefault();
        void insertImageFiles(view, files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        // Mover una foto dentro del apunte lo resuelve ProseMirror; aquí solo archivos externos
        if (moved) return false;
        const files = imageFilesFrom(event.dataTransfer);
        if (files.length === 0) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void insertImageFiles(view, files, pos);
        return true;
      },
    },
  });

  useEffect(() => {
    if (editor && onEditorReady) onEditorReady(editor);
  }, [editor, onEditorReady]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  /**
   * Pulsación prolongada (420 ms) sobre una foto: la selecciona y la copia al portapapeles del
   * sistema. Va antes del "return null" porque los hooks deben llamarse siempre en el mismo orden.
   */
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const LONG_PRESS_MS = 420;
    const MOVE_TOLERANCE_PX = 10;

    let longPressTimer: number | undefined;
    let startCoords: { x: number; y: number } | null = null;
    // Momento del último toque sobre una foto: solo se bloquea el menú contextual que provoca un
    // dedo; el clic derecho del ratón en PC conserva su menú habitual
    let lastImageTouchAt = 0;

    const cancelTimer = () => {
      window.clearTimeout(longPressTimer);
      longPressTimer = undefined;
    };

    const copyPressedImage = async (img: HTMLImageElement) => {
      // En Android la vibración la hace el puente nativo; en la web, la Vibration API
      if (!Capacitor.isNativePlatform()) navigator.vibrate?.(50);

      // Selecciona exactamente la foto pulsada (aunque haya copias iguales en el apunte)
      const { state, view } = editor;
      // La foto vive dentro de su vista (div.note-image): la posición es la de ese contenedor
      const pos = view.posAtDOM(img.closest('.note-image') ?? img, 0);
      const imagePos = [pos, pos - 1].find((p) => p >= 0 && state.doc.nodeAt(p)?.type.name === 'image');
      if (imagePos !== undefined) {
        view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, imagePos)));
        view.focus();
      }

      setImageClip({ src: img.src, alt: img.alt || undefined });
      setNotice({ id: Date.now(), text: 'Copiando imagen…' });
      const result = await copyImageToSystemClipboard(img.src);
      setNotice({ id: Date.now(), text: copyNoticeText('copiada', result) });
    };

    const onTouchStart = (e: TouchEvent) => {
      const img = (e.target as HTMLElement | null)?.closest('img');
      if (!img || e.touches.length !== 1) return;
      lastImageTouchAt = Date.now();
      startCoords = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      cancelTimer();
      longPressTimer = window.setTimeout(() => {
        longPressTimer = undefined;
        void copyPressedImage(img);
      }, LONG_PRESS_MS);
    };

    // Si el dedo se desplaza es un scroll, no una pulsación prolongada
    const onTouchMove = (e: TouchEvent) => {
      if (longPressTimer === undefined || !startCoords) return;
      const dx = e.touches[0].clientX - startCoords.x;
      const dy = e.touches[0].clientY - startCoords.y;
      if (Math.hypot(dx, dy) > MOVE_TOLERANCE_PX) cancelTimer();
    };

    const onContextMenu = (e: MouseEvent) => {
      const img = (e.target as HTMLElement | null)?.closest('img');
      if (!img || Date.now() - lastImageTouchAt > 1500) return;
      // Menú nativo del WebView sobre la foto: se sustituye por la copia de la app
      e.preventDefault();
      e.stopPropagation();
      if (longPressTimer !== undefined) {
        cancelTimer();
        void copyPressedImage(img);
      }
    };

    let dom: HTMLElement | null = null;
    const bind = () => {
      if (dom) return;
      try {
        dom = editor.view.dom;
      } catch {
        // Vista aún sin montar (p. ej. al abrir el editor directo con «Tomar apunte», cuando React
        // reconecta el efecto al salir de un Suspense): se engancha al montarse (evento «mount»)
        return;
      }
      dom.addEventListener('touchstart', onTouchStart, { passive: true });
      dom.addEventListener('touchmove', onTouchMove, { passive: true });
      dom.addEventListener('touchend', cancelTimer);
      dom.addEventListener('touchcancel', cancelTimer);
      dom.addEventListener('contextmenu', onContextMenu);
    };
    bind();
    editor.on('mount', bind);
    return () => {
      editor.off('mount', bind);
      cancelTimer();
      if (!dom) return;
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', cancelTimer);
      dom.removeEventListener('touchcancel', cancelTimer);
      dom.removeEventListener('contextmenu', onContextMenu);
    };
  }, [editor]);

  const openCamera = useCallback(() => cameraInputRef.current?.click(), []);
  const openGallery = useCallback(() => galleryInputRef.current?.click(), []);

  // Teclado en el navegador del teléfono (Chrome en Android): la página NO se achica, solo la zona
  // visible (visualViewport), y la barra fija quedaba detrás del teclado. Se mide cuánto tapa el
  // teclado y la barra se sube esa distancia. En la app (Capacitor) la pantalla sí se achica y queda en 0
  // PC: la cinta va acoplada arriba (ver toolbarHost)
  const docked = toolbarHost !== null;
  // PC: Buscar y reemplazar
  const [searchMode, setSearchMode] = useState<'find' | 'replace' | null>(null);
  // Cada apertura (Ctrl+F, Ctrl+H o el botón) suma uno: el efecto toma la selección y enfoca el cuadro
  const [searchOpenCount, setSearchOpenCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  // PC: panel de navegación (títulos del apunte), recordado en el dispositivo
  const [navOpen, setNavOpen] = useState(readNavOpen);
  const [chromeBottom, setChromeBottom] = useState(0);
  // PC: «Copiar formato» (la brocha de Word): marcas copiadas hasta que se elige el texto de destino
  const [painterMarks, setPainterMarks] = useState<readonly ProseMirrorMark[] | null>(null);
  // PC: mostrar las marcas de párrafo (¶), solo a la vista
  const [showMarks, setShowMarks] = useState(false);
  // PC: tamaño elegido en la cuadrícula de «Insertar tabla»
  const [tableGridHover, setTableGridHover] = useState({ rows: 0, cols: 0 });
  // PC: menú del clic derecho en el texto (posición en pantalla; con teclado se enfoca el primero)
  // En la app de Windows lleva también la palabra mal escrita y las sugerencias del corrector
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; fromKeyboard: boolean; spelling: Misspelling | null } | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  // App de Windows: el clic derecho espera las sugerencias del corrector antes de abrir el menú
  const pendingContextMenuRef = useRef<{ x: number; y: number; fromKeyboard: boolean; pos: number } | null>(null);
  useEffect(() => {
    if (!editor) return;
    return onTextContextMenu(({ misspelledWord, suggestions }) => {
      const pending = pendingContextMenuRef.current;
      pendingContextMenuRef.current = null;
      if (!pending) return;
      setContextMenu({
        x: pending.x,
        y: pending.y,
        fromKeyboard: pending.fromKeyboard,
        spelling: misspelledWord ? findMisspelling(editor.state, pending.pos, misspelledWord, suggestions) : null,
      });
    });
  }, [editor]);
  const [keyboardInset, setKeyboardInset] = useState(0);

  // PC: Ctrl+F busca y Ctrl+H reemplaza, como en Word (solo con la cinta acoplada)
  useEffect(() => {
    if (!docked) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'f' && key !== 'h') return;
      event.preventDefault();
      setSearchMode(key === 'f' ? 'find' : 'replace');
      setSearchOpenCount((count) => count + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docked]);

  // PC: al abrir la búsqueda, el texto seleccionado (una línea) se busca directamente, como en Word
  useEffect(() => {
    if (searchOpenCount === 0 || !editor) return;
    const { from, to } = editor.state.selection;
    const selected = from !== to ? editor.state.doc.textBetween(from, to, ' ').trim() : '';
    if (selected && selected.length <= 80 && !selected.includes('\n')) {
      setSearchQuery(selected);
      editor.commands.setSearchQuery(selected);
    }
    const timer = window.setTimeout(() => searchInputRef.current?.select(), 0);
    return () => window.clearTimeout(timer);
    // Solo al pedir abrirla (no en cada cambio del editor)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchOpenCount]);

  // PC: el panel de navegación ocupa 16rem a la izquierda y el lienzo se corre (NoteEditor)
  useEffect(() => {
    const root = document.documentElement;
    if (docked && navOpen) root.style.setProperty('--note-nav-w', '16rem');
    else root.style.removeProperty('--note-nav-w');
    return () => {
      root.style.removeProperty('--note-nav-w');
    };
  }, [docked, navOpen]);

  // PC: el menú del clic derecho se cierra al tocar fuera, con Escape o al desplazarse
  useEffect(() => {
    if (!contextMenu) return;
    const menu = contextMenuRef.current;
    if (contextMenu.fromKeyboard) menu?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const close = () => setContextMenu(null);
    const onPointerDown = (event: PointerEvent) => {
      if (!menu?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        editor?.commands.focus();
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const items = Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? []);
      const index = items.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'ArrowDown' ? (index + 1) % items.length : (index - 1 + items.length) % items.length;
      items[next]?.focus();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [contextMenu, editor]);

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

  // PC: el panel empieza bajo la barra de título y la cinta
  useEffect(() => {
    const host = toolbarHost;
    if (!host) return;
    const measure = () => setChromeBottom(Math.round(host.getBoundingClientRect().bottom));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [toolbarHost]);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let frame = 0;
    const update = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        // Se compara con el alto de la PÁGINA (clientHeight), no con innerHeight: en Chrome para Android
        // innerHeight también se achica con el teclado y la diferencia daba siempre 0
        const inset = Math.max(0, Math.round(document.documentElement.clientHeight - viewport.height - viewport.offsetTop));
        setKeyboardInset((prev) => (Math.abs(prev - inset) < 2 ? prev : inset));
      });
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);

  // Al abrirse el teclado (la pantalla se achica o la barra sube) el cursor debe quedar en la franja
  // visible, entre el encabezado y la barra. Android además desplaza la página por su cuenta un poco
  // después y, con la hoja a escala, lo dejaba bajo el encabezado: durante ~1 s tras abrirse el
  // teclado, si algo saca el cursor de la franja, se devuelve a su sitio
  useEffect(() => {
    if (!editor) return;
    const viewport = window.visualViewport;
    const timers: number[] = [];
    let settleUntil = 0;
    let frame = 0;
    const reveal = () => {
      if (editor.isFocused) revealCaretInBand(editor.view, toolbarRef.current);
    };
    const settle = () => {
      if (!editor.isFocused) return;
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.length = 0;
      settleUntil = performance.now() + 1200;
      for (const delay of [60, 200, 450, 900]) timers.push(window.setTimeout(reveal, delay));
    };
    const onScroll = () => {
      if (performance.now() > settleUntil) return;
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(reveal);
    };
    viewport?.addEventListener('resize', settle);
    window.addEventListener('resize', settle);
    window.addEventListener('scroll', onScroll, { passive: true });
    editor.on('focus', settle);
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize', settle);
      window.removeEventListener('resize', settle);
      window.removeEventListener('scroll', onScroll);
      editor.off('focus', settle);
    };
  }, [editor]);

  // Menús sobre la barra (tipo de bloque, resaltador, color de texto): uno abierto a la vez.
  // Del resaltador se recuerda el último color usado entre apuntes
  const [openMenu, setOpenMenu] = useState<ToolbarMenuId | null>(null);
  // PC: el menú de fuente o tamaño se abre bajo su cuadro (px desde el borde izquierdo de la cinta)
  const [comboAnchor, setComboAnchor] = useState<number | null>(null);
  const toggleMenu = (menu: ToolbarMenuId) => setOpenMenu((current) => (current === menu ? null : menu));
  const [lastHighlight, setLastHighlight] = useState<HighlightColor>(readLastHighlight);
  const menuRef = useRef<HTMLDivElement>(null);
  // Apartado visible de la barra; «Tabla» se abre solo al entrar en una tabla (ver más abajo)
  const [section, setSection] = useState<ToolbarSection>('inicio');
  const [prevInTable, setPrevInTable] = useState(false);
  /** Apartado al que se vuelve al soltar la foto si se había abierto «Formato de imagen». */
  const [sectionBeforeMedia, setSectionBeforeMedia] = useState<ToolbarSection>('inicio');
  const [prevMediaSelected, setPrevMediaSelected] = useState(false);
  // Sombreado de tabla: a qué se aplica (celda, fila o columna)
  const [shadeTarget, setShadeTarget] = useState<ShadeTarget>('cell');
  // Generador de referencias APA
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  // Calendario para insertar una fecha
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  // Enlace en edición: null = cuadro cerrado
  const [linkDraft, setLinkDraft] = useState<{ url: string; text: string; needsText: boolean } | null>(null);
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (menuRef.current?.contains(target) || target?.closest('[data-menu-trigger]')) return;
      setOpenMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpenMenu(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  // Menú de tamaño de la foto: se cierra al tocar fuera o con Escape
  useEffect(() => {
    if (!isSizeMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (sizeMenuRef.current?.contains(target) || target?.closest('[aria-label="Tamaño de la imagen"]')) return;
      setIsSizeMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsSizeMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isSizeMenuOpen]);

  // Escape cancela el modo «Mover»
  useEffect(() => {
    if (!moving) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoving(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [moving]);

  // Zona de formato desplazable: degradados en los bordes cuando hay más botones fuera de la vista
  const [formatScroller, setFormatScroller] = useState<HTMLDivElement | null>(null);
  const [formatOverflow, setFormatOverflow] = useState({ left: false, right: false });
  useEffect(() => {
    if (!formatScroller) return;
    const update = () => {
      const { scrollLeft, scrollWidth, clientWidth } = formatScroller;
      const left = scrollLeft > 4;
      const right = scrollLeft + clientWidth < scrollWidth - 4;
      setFormatOverflow((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    update();
    formatScroller.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(formatScroller);
    return () => {
      formatScroller.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [formatScroller]);
  const scrollFormat = (direction: -1 | 1) => {
    if (!formatScroller) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    formatScroller.scrollBy({ left: direction * Math.max(formatScroller.clientWidth * 0.7, 120), behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  // Teclado en la barra (patrón «toolbar» de WAI-ARIA): una sola parada de Tab para todas las
  // herramientas y las flechas para moverse entre ellas. Los botones vienen de muchos sitios (grupos,
  // menús, fotos y voz), así que el tabindex se reparte sobre el DOM tras cada render: solo la última
  // herramienta enfocada (o la primera) queda en 0. Los menús abiertos no entran en el recorrido.
  const formatToolbarRef = useRef<HTMLDivElement>(null);
  const rovingLabelRef = useRef<string | null>(null);
  const rovingItems = useCallback((): HTMLButtonElement[] => {
    const root = formatToolbarRef.current;
    if (!root) return [];
    return [...root.querySelectorAll<HTMLButtonElement>('button')].filter(
      (button) => !button.disabled && button.offsetParent !== null && !menuRef.current?.contains(button) && !button.closest('[role="menu"]')
    );
  }, []);
  const applyRoving = useCallback(() => {
    const items = rovingItems();
    const current = Math.max(0, items.findIndex((button) => button.getAttribute('aria-label') === rovingLabelRef.current));
    items.forEach((button, index) => {
      button.tabIndex = index === current ? 0 : -1;
    });
  }, [rovingItems]);
  useEffect(() => {
    applyRoving();
  });

  if (!editor) return null;

  /** ←/→ e Inicio/Fin entre las herramientas de la barra. */
  const handleToolbarKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const target = event.target as HTMLElement;
    if (menuRef.current?.contains(target) || target.closest('[role="menu"]')) return;
    const items = rovingItems();
    const index = items.indexOf(target as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const nextIndex =
      event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    const next = items[nextIndex];
    rovingLabelRef.current = next.getAttribute('aria-label');
    applyRoving();
    next.focus();
  };
  const handleToolbarFocus = (event: React.FocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!(target instanceof HTMLButtonElement) || !rovingItems().includes(target)) return;
    rovingLabelRef.current = target.getAttribute('aria-label');
    applyRoving();
  };

  /** Pestañas de la barra: ←/→ e Inicio/Fin cambian de apartado (con una sola parada de Tab). */
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const count = visibleSections.length;
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + count) % count;
    chooseSection(visibleSections[nextIndex].id);
    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
  };

  /**
   * Tras insertar una imagen TipTap la deja seleccionada (NodeSelection): lo siguiente que se escriba
   * o inserte la reemplazaría. Se lleva el cursor al párrafo de debajo (creándolo si no existe).
   */
  const placeCursorAfterImage = () => {
    const { state, view } = editor;
    const sel = state.selection;
    if (!(sel instanceof NodeSelection)) return;
    const tr = state.tr;
    if (!tr.doc.resolve(sel.to).nodeAfter) {
      tr.insert(sel.to, state.schema.nodes.paragraph.create());
    }
    tr.setSelection(Selection.near(tr.doc.resolve(sel.to), 1)).scrollIntoView();
    view.dispatch(tr);
    view.focus();
  };

  // Inserta la imagen comprimida exactamente en la posición del cursor
  const handleImageInsert = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await insertImageFiles(editor.view, [file]);
    } finally {
      if (e.target) e.target.value = '';
    }
  };

  const chain = () => editor.chain().focus();

  const showNotice = (text: string) => setNotice((prev) => ({ id: (prev?.id ?? 0) + 1, text }));

  // Foto o nota de voz seleccionada (NodeSelection) y si tiene bloques vecinos para moverla
  const { selection } = editor.state;
  const selectedMedia = selection instanceof NodeSelection && mediaKindOf(selection.node) ? selection : null;
  const mediaKind = selectedMedia ? mediaKindOf(selectedMedia.node) : null;
  const selectedImage = mediaKind === 'image' ? selectedMedia : null;
  const imageAttrs = selectedImage ? (selectedImage.node.attrs as NoteImageAttrs) : null;
  const mediaIndex = selectedMedia ? editor.state.doc.resolve(selectedMedia.from).index() : 0;
  const mediaParent = selectedMedia ? editor.state.doc.resolve(selectedMedia.from).parent : null;
  const canMoveUp = Boolean(selectedMedia) && mediaIndex > 0;
  const canMoveDown = Boolean(mediaParent) && mediaIndex < (mediaParent?.childCount ?? 0) - 1;

  const currentImageClip = (): ImageClip | null => {
    if (!imageAttrs) return null;
    return { src: imageAttrs.src, alt: imageAttrs.alt ?? undefined };
  };

  /** Intercambia el bloque seleccionado con el anterior (-1) o el siguiente (+1), conservándolo seleccionado. */
  const moveSelectedMedia = (direction: -1 | 1) => {
    const { state, view } = editor;
    const sel = state.selection;
    if (!(sel instanceof NodeSelection)) return;
    const $pos = state.doc.resolve(sel.from);
    const index = $pos.index();
    const sibling = $pos.parent.maybeChild(index + direction);
    if (!sibling) return;

    const tr = state.tr.delete(sel.from, sel.to);
    const insertAt = direction < 0 ? sel.from - sibling.nodeSize : sel.from + sibling.nodeSize;
    tr.insert(insertAt, sel.node);
    tr.setSelection(NodeSelection.create(tr.doc, insertAt)).scrollIntoView();
    view.dispatch(tr);
    view.focus();
  };

  /** Cambia atributos de la foto seleccionada sin perder la selección (sigue su barra de acciones). */
  const updateSelectedImage = (attrs: Partial<NoteImageAttrs>) => {
    const { state, view } = editor;
    const sel = state.selection;
    if (!(sel instanceof NodeSelection) || sel.node.type.name !== 'image') return;
    const tr = state.tr.setNodeMarkup(sel.from, undefined, { ...sel.node.attrs, ...attrs });
    tr.setSelection(NodeSelection.create(tr.doc, sel.from));
    view.dispatch(tr);
  };

  const setImageAlign = (align: ImageAlign) => {
    if (!imageAttrs) return;
    // Al pasar a un lado se reduce (si era grande) para que el texto quepa al lado
    const width =
      align !== 'center' && (imageAttrs.width === null || imageAttrs.width > 70) ? SIDE_IMAGE_DEFAULT_WIDTH : imageAttrs.width;
    updateSelectedImage({ align, width });
  };

  const startMoving = () => {
    if (!selectedMedia || !mediaKind) return;
    setIsSizeMenuOpen(false);
    setMoving({ node: selectedMedia.node, kind: mediaKind });
  };

  /** Guarda la foto editada en el mismo sitio, con su tamaño y posición. */
  const saveEditedImage = (dataUrl: string) => {
    const target = editingImage;
    setEditingImage(null);
    if (!target) return;
    const { state, view } = editor;
    const pos = findNodePos(state.doc, target);
    if (pos < 0) {
      showNotice('La foto ya no está en el apunte.');
      return;
    }
    const tr = state.tr.setNodeMarkup(pos, undefined, { ...target.attrs, src: dataUrl });
    tr.setSelection(NodeSelection.create(tr.doc, pos));
    view.dispatch(tr);
    showNotice('Foto editada.');
  };

  /**
   * Copiar/cortar: la foto va al portapapeles del sistema (WhatsApp, otras apps) y además a un
   * búfer interno para "Pegar imagen" dentro del editor. El aviso dice la verdad sobre dónde quedó.
   */
  const copySelectedImage = async (removeAfter: boolean) => {
    const clip = currentImageClip();
    if (!clip) return;
    setImageClip(clip);
    const verb = removeAfter ? 'cortada' : 'copiada';
    // La copia arranca dentro del toque (en la web lo exige el navegador) y la foto se borra ya:
    // si se borrara tras el await, un toque en otro sitio cambiaría la selección y se borraría
    // otro contenido
    const systemCopy = copyImageToSystemClipboard(clip.src);
    if (removeAfter) chain().deleteSelection().run();
    showNotice('Copiando imagen…');
    showNotice(copyNoticeText(verb, await systemCopy));
  };

  const deselectMedia = () => {
    setIsSizeMenuOpen(false);
    placeCursorAfterImage();
  };

  const pasteImage = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const file = await readImageFromSystemClipboard();
        if (file) {
          await insertImageFiles(editor.view, [file]);
          return;
        }
      } catch (err) {
        console.warn('No se pudo leer el portapapeles del teléfono:', err);
      }
    }
    if (imageClip) {
      insertImageInView(editor.view, imageClip.src, imageClip.alt ?? 'Imagen');
      return;
    }
    showNotice('No hay ninguna imagen en el portapapeles. Copia una foto primero.');
  };

  const moveActions: ToolbarAction[] = [
    { id: 'move', label: 'Mover a otro sitio del texto', icon: Move, run: startMoving },
    { id: 'up', label: 'Subir un bloque', icon: ArrowUp, run: () => moveSelectedMedia(-1), disabled: !canMoveUp },
    { id: 'down', label: 'Bajar un bloque', icon: ArrowDown, run: () => moveSelectedMedia(1), disabled: !canMoveDown },
  ];

  const imageActions: ToolbarAction[] = [
    {
      id: 'edit',
      label: 'Editar foto (recortar, girar, dibujar, texto)',
      icon: Edit2,
      run: () => {
        if (!selectedImage) return;
        setIsSizeMenuOpen(false);
        setEditingImage(selectedImage.node);
      },
    },
    ...moveActions,
    {
      id: 'size',
      label: 'Tamaño de la imagen',
      icon: Scaling,
      run: () => setIsSizeMenuOpen((open) => !open),
      isActive: isSizeMenuOpen,
    },
    {
      id: 'align-left',
      label: 'A la izquierda, con el texto al lado',
      icon: AlignHorizontalJustifyStart,
      run: () => setImageAlign('left'),
      isActive: imageAttrs?.align === 'left',
    },
    {
      id: 'align-center',
      label: 'Centrada, sola en su línea',
      icon: AlignHorizontalJustifyCenter,
      run: () => setImageAlign('center'),
      isActive: imageAttrs?.align === 'center',
    },
    {
      id: 'align-right',
      label: 'A la derecha, con el texto al lado',
      icon: AlignHorizontalJustifyEnd,
      run: () => setImageAlign('right'),
      isActive: imageAttrs?.align === 'right',
    },
    {
      id: 'zoom',
      label: 'Ampliar imagen',
      icon: ZoomIn,
      run: () => {
        const clip = currentImageClip();
        if (clip) setZoomedImage({ src: clip.src, alt: clip.alt || 'Foto del apunte' });
      },
    },
    { id: 'copy', label: 'Copiar imagen', icon: Copy, run: () => void copySelectedImage(false) },
    { id: 'cut', label: 'Cortar imagen', icon: Scissors, run: () => void copySelectedImage(true) },
    {
      id: 'delete',
      label: 'Eliminar imagen',
      icon: Trash2,
      run: () => {
        setIsSizeMenuOpen(false);
        chain().deleteSelection().run();
        showNotice('Imagen eliminada.');
      },
    },
  ];

  const voiceNoteActions: ToolbarAction[] = [
    ...moveActions,
    {
      id: 'remove',
      label: 'Quitar del texto (la grabación queda en «Notas de voz»)',
      icon: ArrowDownToLine,
      run: () => {
        chain().deleteSelection().run();
        showNotice('Nota de voz quitada del texto: sigue en «Notas de voz», encima del apunte.');
      },
    },
  ];

  const mediaActions = mediaKind === 'image' ? imageActions : voiceNoteActions;
  const currentWidth = imageAttrs?.width ?? MAX_IMAGE_WIDTH;

  const activeHighlightAttr: unknown = editor.isActive('highlight') ? editor.getAttributes('highlight').color : null;
  const activeHighlight = isHighlightColor(activeHighlightAttr) ? activeHighlightAttr : null;

  const applyHighlight = (color: HighlightColor) => {
    chain().setHighlight(color).run();
    setLastHighlight(color);
    try {
      localStorage.setItem(LAST_HIGHLIGHT_KEY, color);
    } catch {
      // Sin almacenamiento: solo no se recuerda el color para la próxima vez
    }
    setOpenMenu(null);
  };

  const activeTextColorAttr: unknown = editor.getAttributes('textStyle').color;
  const activeTextColor = typeof activeTextColorAttr === 'string' ? toHexColor(activeTextColorAttr) : null;
  const applyTextColor = (value: string | null) => {
    if (value) chain().setColor(value).run();
    else chain().unsetColor().run();
    setOpenMenu(null);
  };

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
  const setBlockType = (block: BlockType) => {
    setOpenMenu(null);
    if (block === currentBlock) return;
    // Primero a párrafo (sale de la cita o del bloque de código) y luego al tipo elegido
    let next = chain();
    if (editor.isActive('blockquote')) next = next.unsetBlockquote();
    next = next.setParagraph();
    if (block === 'h1' || block === 'h2' || block === 'h3') next = next.setHeading({ level: block === 'h1' ? 1 : block === 'h2' ? 2 : 3 });
    else if (block === 'quote') next = next.setBlockquote();
    else if (block === 'code') next = next.setCodeBlock();
    next.run();
  };

  /** Abre el cuadro del enlace con lo que ya hay (si el cursor está en un enlace, para editarlo). */
  const openLinkDialog = () => {
    setOpenMenu(null);
    const href: unknown = editor.getAttributes('link').href;
    const needsText = editor.state.selection.empty && !editor.isActive('link');
    setLinkDraft({ url: typeof href === 'string' ? href : '', text: '', needsText });
  };
  const applyLink = () => {
    if (!linkDraft) return;
    const href = normalizeLinkUrl(linkDraft.url);
    setLinkDraft(null);
    if (!href) {
      chain().extendMarkRange('link').unsetLink().run();
      return;
    }
    if (linkDraft.needsText) {
      // Sin texto seleccionado: se escribe el texto (o la dirección) ya enlazado
      const text = linkDraft.text.trim() || href.replace(/^(mailto:|tel:)/i, '');
      chain().insertContent({ type: 'text', text, marks: [{ type: 'link', attrs: { href } }] }).run();
    } else {
      chain().extendMarkRange('link').setLink({ href }).run();
    }
  };

  /** Escribe la fecha elegida en el calendario, con mayúscula al inicio de un párrafo. */
  const insertDate = (dateKey: string) => {
    setIsDatePickerOpen(false);
    const [year, month, day] = dateKey.split('-').map(Number);
    const capitalize = editor.state.selection.$from.parentOffset === 0;
    chain().insertContent(`${dateText(new Date(year, month - 1, day), capitalize)} `).run();
  };

  const inTable = editor.isActive('table');
  const multiCell = inTable && hasMultiCellSelection(editor);
  const activeShadeAttr: unknown = editor.getAttributes('tableCell').shade ?? editor.getAttributes('tableHeader').shade;
  const activeShade = isHighlightColor(activeShadeAttr) ? activeShadeAttr : null;
  const applyShade = (shade: HighlightColor | null) => {
    shadeTableCells(editor, shadeTarget, shade);
    setOpenMenu(null);
  };

  const listItemType = editor.isActive('taskItem') ? 'taskItem' : 'listItem';
  const activeFontFamilyAttr: unknown = editor.getAttributes('textStyle').fontFamily;
  const activeFontSizeAttr: unknown = editor.getAttributes('textStyle').fontSize;
  const activeFont = FONT_FAMILIES.find((font) => font.value === activeFontFamilyAttr) ?? FONT_FAMILIES[0];
  const activeSize = FONT_SIZES.find((size) => size.value === activeFontSizeAttr) ?? FONT_SIZES[1];
  const insertSymbol = (symbol: string) => {
    chain().insertContent(symbol).run();
    setOpenMenu(null);
  };

  // La pestaña «Tabla» aparece (y se abre sola) al entrar en una tabla, como en Word; al salir vuelve a Inicio
  if (inTable !== prevInTable) {
    setPrevInTable(inTable);
    if (inTable) setSection('tabla');
    else if (section === 'tabla') setSection('inicio');
  }
  // La pestaña «Formato de imagen» aparece al seleccionar una foto, pero no se abre sola: se resalta para
  // que se note que la imagen tiene opciones. Al soltar la foto se vuelve al apartado de antes.
  const mediaSelected = Boolean(selectedMedia && mediaKind);
  if (mediaSelected !== prevMediaSelected) {
    setPrevMediaSelected(mediaSelected);
    if (!mediaSelected && section === 'formato') setSection(sectionBeforeMedia);
  }
  const orderedSections = DOCKED_SECTION_ORDER.flatMap((id) => TOOLBAR_SECTIONS.filter((item) => item.id === id)).map((item) =>
    item.id === 'apa'
      ? { ...item, label: 'Referencias' }
      : item.id === 'formato' && mediaKind === 'voiceNote'
        ? { ...item, label: 'Formato de nota de voz' }
        : item
  );
  const visibleSections = orderedSections.filter((item) =>
    item.id === 'tabla' ? inTable : item.id === 'disposicion' ? Boolean(pageLayout && onPageLayoutChange) : item.id === 'apa' ? Boolean(apa) : item.id === 'vista' ? viewCommands.length > 0 : item.id === 'archivo' ? docked && fileCommands.length > 0 : item.id === 'formato' ? mediaSelected : true
  );
  const activeSection: ToolbarSection = visibleSections.some((item) => item.id === section) ? section : 'inicio';
  const activeSectionLabel = visibleSections.find((item) => item.id === activeSection)?.label ?? 'Inicio';
  const chooseSection = (next: ToolbarSection) => {
    if (next === 'archivo' && docked && onOpenBackstage) {
      setOpenMenu(null);
      onOpenBackstage();
      return;
    }
    if (next === 'formato' && section !== 'formato') setSectionBeforeMedia(activeSection);
    setSection(next);
    setOpenMenu(null);
    formatScroller?.scrollTo({ left: 0 });
  };

  /** PC: abre el menú bajo el botón cuya etiqueta empieza por `labelPrefix`. */
  const openAnchoredMenu = (menu: ToolbarMenuId, labelPrefix: string) => {
    const toolbar = document.querySelector<HTMLElement>('[role="toolbar"][aria-label^="Herramientas"]');
    const button = toolbar?.querySelector<HTMLElement>(`button[aria-label^="${labelPrefix}"]`);
    setComboAnchor(toolbar && button ? button.getBoundingClientRect().left - toolbar.getBoundingClientRect().left : null);
    toggleMenu(menu);
  };
  // ── PC: Buscar y reemplazar ──────────────────────────────────────────────
  const searchInfo = getSearchState(editor.state);
  const searchTotal = searchInfo?.matches.length ?? 0;
  const searchCurrent = searchInfo && searchInfo.current >= 0 ? searchInfo.current + 1 : 0;
  const openSearch = (mode: 'find' | 'replace') => {
    setSearchMode(mode);
    setSearchOpenCount((count) => count + 1);
  };
  // ── PC: menú del clic derecho ───────────────────────────────────────────
  const hasSelection = !editor.state.selection.empty;
  /** Copiar y cortar usan la selección real del texto: primero se le devuelve el foco. */
  const clipboardCommand = (command: 'copy' | 'cut') => {
    editor.view.focus();
    if (!document.execCommand(command)) showNotice(command === 'copy' ? 'Para copiar, usa Ctrl+C.' : 'Para cortar, usa Ctrl+X.');
  };
  const pastePlainText = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) editor.chain().focus().insertContent(text.replace(/\r\n/g, '\n').split('\n').map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] }))).run();
    } catch {
      showNotice('Para pegar, usa Ctrl+V.');
    }
  };
  const spelling = contextMenu?.spelling ?? null;
  /** Cambia la palabra mal escrita por la sugerencia, conservando su formato (si no cambió entretanto). */
  const replaceMisspelling = (suggestion: string) => {
    if (!spelling) return;
    const { from, to, word } = spelling;
    if (to > editor.state.doc.content.size || editor.state.doc.textBetween(from, to) !== word) return;
    chain()
      .command(({ tr }) => {
        tr.insertText(suggestion, from, to);
        return true;
      })
      .run();
  };
  const spellingSection: ContextMenuItem[] = spelling
    ? [
        ...(spelling.suggestions.length > 0
          ? spelling.suggestions.map((suggestion, index) => ({ id: `spell-${index}`, label: suggestion, emphasis: true, run: () => replaceMisspelling(suggestion) }))
          : [{ id: 'spell-none', label: 'Sin sugerencias', disabled: true, run: () => undefined }]),
        { id: 'spell-add', label: 'Agregar al diccionario', icon: BookPlus, run: () => void addWordToDictionary(spelling.word) },
      ]
    : [];
  const contextMenuSections: ContextMenuItem[][] = [
    ...(spellingSection.length > 0 ? [spellingSection] : []),
    [
      { id: 'cut', label: 'Cortar', icon: Scissors, run: () => clipboardCommand('cut'), disabled: !hasSelection, shortcut: 'Ctrl+X' },
      { id: 'copy', label: 'Copiar', icon: Copy, run: () => clipboardCommand('copy'), disabled: !hasSelection, shortcut: 'Ctrl+C' },
      { id: 'paste', label: 'Pegar como texto', icon: ClipboardPaste, run: () => void pastePlainText(), shortcut: 'Ctrl+V' },
    ],
    [
      { id: 'bold', label: 'Negrita', icon: Bold, run: () => chain().toggleBold().run(), shortcut: 'Ctrl+B' },
      { id: 'italic', label: 'Cursiva', icon: Italic, run: () => chain().toggleItalic().run(), shortcut: 'Ctrl+I' },
      { id: 'underline', label: 'Subrayado', icon: Underline, run: () => chain().toggleUnderline().run(), shortcut: 'Ctrl+U' },
      { id: 'clear', label: 'Borrar formato', icon: RemoveFormatting, run: () => chain().unsetAllMarks().clearNodes().run() },
    ],
    [
      { id: 'search', label: hasSelection ? 'Buscar la selección' : 'Buscar en el apunte', icon: Search, run: () => openSearch('find'), shortcut: 'Ctrl+F' },
      { id: 'select-all', label: 'Seleccionar todo', icon: TextSelect, run: () => chain().selectAll().run(), shortcut: 'Ctrl+A' },
    ],
  ];

  const closeSearch = () => {
    setSearchMode(null);
    editor.commands.setSearchQuery('');
    editor.commands.focus();
  };
  // ── PC: panel de navegación ─────────────────────────────────────────────
  function toggleNav() {
    setNavOpen((open) => {
      const next = !open;
      try {
        localStorage.setItem(NAV_OPEN_KEY, next ? '1' : '0');
      } catch {
        // Sin almacenamiento: dura lo que dure la sesión
      }
      return next;
    });
  }
  const headings: { pos: number; level: number; text: string }[] = [];
  if (docked && navOpen) {
    editor.state.doc.descendants((node, pos) => {
      if (node.type.name === 'heading') {
        headings.push({ pos, level: Number(node.attrs.level) || 1, text: node.textContent.trim() });
        return false;
      }
      return node.isBlock && !node.isTextblock;
    });
  }
  const selectionPos = editor.state.selection.from;
  const activeHeadingPos = headings.reduce<number | null>((found, heading) => (heading.pos <= selectionPos ? heading.pos : found), null);
  const goToHeading = (pos: number) => {
    editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();
  };

  const align = (value: 'left' | 'center' | 'right' | 'justify', label: string, icon: React.ComponentType<{ className?: string }>): ToolbarAction => ({
    id: `align-${value}`,
    label,
    icon,
    run: () => chain().setTextAlign(value).run(),
    isActive: value === 'left' ? !editor.isActive({ textAlign: 'center' }) && !editor.isActive({ textAlign: 'right' }) && !editor.isActive({ textAlign: 'justify' }) : editor.isActive({ textAlign: value }),
  });

  // Cada apartado con sus grupos (separados por una línea fina), de lo más usado a lo menos usado al
  // ── PC: acciones nuevas de la cinta tipo Word ────────────────────────────
  const sizeIndex = FONT_SIZES.findIndex((option) => option.id === activeSize.id);
  const applySizeAt = (index: number) => {
    const option = FONT_SIZES[Math.min(Math.max(index, 0), FONT_SIZES.length - 1)];
    if (option.value) chain().setFontSize(option.value).run();
    else chain().unsetFontSize().run();
  };
  const noSelection = editor.state.selection.empty;
  const actPaste: ToolbarAction = { id: 'paste', label: 'Pegar como texto (Ctrl+V pega con formato)', icon: ClipboardPaste, run: () => void pastePlainText() };
  const actCut: ToolbarAction = { id: 'cut', label: 'Cortar (Ctrl+X)', icon: Scissors, run: () => clipboardCommand('cut'), disabled: noSelection };
  const actCopy: ToolbarAction = { id: 'copy', label: 'Copiar (Ctrl+C)', icon: Copy, run: () => clipboardCommand('copy'), disabled: noSelection };
  const actPainter: ToolbarAction = {
    id: 'painter',
    label: painterMarks ? 'Copiar formato: selecciona el texto al que quieres darle este formato' : 'Copiar formato',
    icon: Paintbrush,
    run: () => setPainterMarks((current) => (current ? null : editor.state.selection.$from.marks().filter((mark) => mark.type.name !== 'link'))),
    isActive: painterMarks !== null,
  };
  const actGrow: ToolbarAction = { id: 'grow', label: 'Agrandar fuente', icon: AArrowUp, run: () => applySizeAt(sizeIndex + 1), disabled: sizeIndex >= FONT_SIZES.length - 1 };
  const actShrink: ToolbarAction = { id: 'shrink', label: 'Achicar fuente', icon: AArrowDown, run: () => applySizeAt(sizeIndex - 1), disabled: sizeIndex <= 0 };
  const actMarks: ToolbarAction = { id: 'marks', label: 'Mostrar marcas de párrafo (¶)', icon: Pilcrow, run: () => setShowMarks((on) => !on), isActive: showMarks };
  const actFind: ToolbarAction = { id: 'find', label: 'Buscar (Ctrl+F)', icon: Search, run: () => openSearch('find') };
  const actReplace: ToolbarAction = { id: 'replace', label: 'Reemplazar (Ctrl+H)', icon: Replace, run: () => openSearch('replace') };
  const actSelectAll: ToolbarAction = { id: 'select-all', label: 'Seleccionar todo (Ctrl+A)', icon: TextSelect, run: () => chain().selectAll().run() };
  /** Tabla de contenido con los títulos del apunte (lista anidada por nivel), donde está el cursor. */
  const insertTableOfContents = () => {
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
    chain()
      .insertContent([{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Contenido' }] }, toList(rootItems)])
      .run();
    showNotice('Tabla de contenido creada con los títulos actuales.');
  };

  // Acciones de Inicio: las mismas en el teléfono (una fila) y en la PC (dos filas, como Word)
  const actBold: ToolbarAction = { id: 'bold', label: 'Negrita (Ctrl+B)', icon: Bold, run: () => chain().toggleBold().run(), isActive: editor.isActive('bold') };
  const actItalic: ToolbarAction = { id: 'italic', label: 'Cursiva (Ctrl+I)', icon: Italic, run: () => chain().toggleItalic().run(), isActive: editor.isActive('italic') };
  const actUnderline: ToolbarAction = { id: 'underline', label: 'Subrayado (Ctrl+U)', icon: Underline, run: () => chain().toggleUnderline().run(), isActive: editor.isActive('underline') };
  const actHighlight: ToolbarAction = {
              id: 'highlight',
              label: HIGHLIGHT_BUTTON_LABEL,
              icon: Highlighter,
              run: () => toggleMenu('highlight'),
              isActive: editor.isActive('highlight') || openMenu === 'highlight',
              indicatorColor: activeHighlight ?? lastHighlight,
              menuTrigger: true,
            };
  const actColor: ToolbarAction = {
              id: 'color',
              label: 'Color del texto',
              icon: Palette,
              run: () => toggleMenu('color'),
              isActive: openMenu === 'color',
              indicatorHex: activeTextColor ?? undefined,
              menuTrigger: true,
            };
  const actBullet: ToolbarAction = { id: 'bullet', label: 'Lista con viñetas', icon: List, run: () => chain().toggleBulletList().run(), isActive: editor.isActive('bulletList') };
  const actOrdered: ToolbarAction = { id: 'ordered', label: 'Lista numerada', icon: ListOrdered, run: () => chain().toggleOrderedList().run(), isActive: editor.isActive('orderedList') };
  const actTasks: ToolbarAction = { id: 'tasks', label: 'Lista de tareas', icon: ListChecks, run: () => chain().toggleTaskList().run(), isActive: editor.isActive('taskList') };
  const actOutdent: ToolbarAction = { id: 'outdent', label: 'Disminuir sangría', icon: IndentDecrease, run: () => chain().liftListItem(listItemType).run(), disabled: !editor.can().liftListItem(listItemType) };
  const actIndent: ToolbarAction = { id: 'indent', label: 'Aumentar sangría', icon: IndentIncrease, run: () => chain().sinkListItem(listItemType).run(), disabled: !editor.can().sinkListItem(listItemType) };
  const actStrike: ToolbarAction = { id: 'strike', label: 'Tachado', icon: Strikethrough, run: () => chain().toggleStrike().run(), isActive: editor.isActive('strike') };
  const actSubscript: ToolbarAction = { id: 'subscript', label: 'Subíndice (H₂O)', icon: Subscript, run: () => chain().toggleSubscript().run(), isActive: editor.isActive('subscript') };
  const actSuperscript: ToolbarAction = { id: 'superscript', label: 'Superíndice (x²)', icon: Superscript, run: () => chain().toggleSuperscript().run(), isActive: editor.isActive('superscript') };
  const actCaseAct: ToolbarAction = { id: 'case', label: 'Mayúsculas y minúsculas (Aa)', icon: CaseSensitive, run: () => toggleMenu('case'), isActive: openMenu === 'case', menuTrigger: true };
  const actCode: ToolbarAction = { id: 'code', label: 'Código en línea', icon: Code, run: () => chain().toggleCode().run(), isActive: editor.isActive('code') };
  const actFont: ToolbarAction = { id: 'font', label: `Fuente: ${activeFont.label}`, icon: Type, run: () => toggleMenu('font'), isActive: openMenu === 'font' || activeFont.value !== null, menuTrigger: true };
  const actSize: ToolbarAction = { id: 'size', label: `Tamaño: ${activeSize.label}`, icon: ALargeSmall, run: () => toggleMenu('size'), isActive: openMenu === 'size' || activeSize.value !== null, menuTrigger: true };
  const actClear: ToolbarAction = { id: 'clear', label: 'Borrar formato', icon: RemoveFormatting, run: () => chain().unsetAllMarks().clearNodes().run() };
  const alignLeft = align('left', 'Alinear a la izquierda', AlignLeft);
  const alignCenter = align('center', 'Centrar', AlignCenter);
  const alignRight = align('right', 'Alinear a la derecha', AlignRight);
  const alignJustify = align('justify', 'Justificar', AlignJustify);
  const currentLineHeight = (editor.getAttributes('paragraph').lineHeight ?? editor.getAttributes('heading').lineHeight ?? null) as string | null;
  const activeLineHeight = LINE_HEIGHTS.find((option) => option.value === currentLineHeight) ?? LINE_HEIGHTS[0];
  const actSpacing: ToolbarAction = {
    id: 'spacing',
    label: `Interlineado: ${activeLineHeight.label}`,
    icon: UnfoldVertical,
    run: () => openAnchoredMenu('spacing', 'Interlineado'),
    isActive: openMenu === 'spacing' || activeLineHeight.value !== null,
    menuTrigger: true,
  };

  // tomar apuntes: lo frecuente queda a la vista sin desplazar la barra
  const sectionGroups: Record<ToolbarSection, { label: string; actions: ToolbarAction[]; rows?: ToolbarAction[][]; gallery?: boolean; paragraphFields?: boolean }[]> = {
    inicio: docked
      ? [
          // PC: como la cinta de Word: Portapapeles, Fuente, Párrafo, Estilos y Edición
          { label: 'Portapapeles', actions: [], rows: [[actPaste, actCut], [actCopy, actPainter]] },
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
              [alignLeft, alignCenter, alignRight, alignJustify, actSpacing],
            ],
          },
          { label: 'Estilos', actions: [], gallery: true },
          { label: 'Edición', actions: [], rows: [[actFind, actReplace], [actSelectAll]] },
        ]
      : [
          { label: 'Estilo de texto', actions: [actBold, actItalic, actUnderline, actHighlight, actColor] },
          { label: 'Listas', actions: [actBullet, actOrdered, actTasks, actOutdent, actIndent] },
          { label: 'Alineación', actions: [alignLeft, alignCenter, alignRight, alignJustify, actSpacing] },
          { label: 'Más formato', actions: [actStrike, actSubscript, actSuperscript, actCaseAct, actCode] },
          { label: 'Fuente', actions: [actFont, actSize, actClear] },
        ],
    insertar: docked
      ? [
          {
            label: 'Páginas',
            actions: [],
            rows: [
              [
                ...(apa ? [{ id: 'cover', label: 'Portada', icon: FilePlus2, labeled: true, run: () => insertCoverPage(editor, apa.cover) }] : []),
                {
                  id: 'blank-page',
                  label: 'Página en blanco',
                  icon: FileX2,
                  labeled: true,
                  run: () => chain().insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }, { type: 'pageBreak' }]).run(),
                },
              ],
              [{ id: 'page-break', label: 'Salto de página (Ctrl+Enter)', shortLabel: 'Salto de página', icon: ScissorsLineDashed, labeled: true, run: () => chain().setPageBreak().run() }],
            ],
          },
          {
            label: 'Tablas',
            actions: [],
            rows: [
              [
                {
                  id: 'table-grid',
                  label: 'Insertar tabla',
                  shortLabel: 'Tabla',
                  icon: TableIcon,
                  labeled: true,
                  run: () => openAnchoredMenu('tablegrid', 'Insertar tabla'),
                  isActive: openMenu === 'tablegrid',
                  menuTrigger: true,
                  disabled: inTable,
                },
              ],
            ],
          },
          {
            label: 'Ilustraciones',
            actions: [],
            rows: [
              [
                { id: 'ins-gallery', label: 'Imagen de la galería', shortLabel: 'Imagen', icon: ImagePlus, labeled: true, run: openGallery, disabled: isProcessingImage },
                { id: 'ins-camera', label: 'Foto con la cámara', shortLabel: 'Foto', icon: Camera, labeled: true, run: openCamera, disabled: isProcessingImage },
              ],
              [
                ...(onRecordVoice ? [{ id: 'ins-voice', label: 'Nota de voz', icon: Mic, labeled: true, run: onRecordVoice }] : []),
                ...(imageClip || Capacitor.isNativePlatform()
                  ? [{ id: 'paste-image', label: 'Pegar imagen', icon: ClipboardPaste, labeled: true, run: () => void pasteImage(), disabled: isProcessingImage }]
                  : []),
              ],
            ],
          },
          {
            label: 'Vínculos',
            actions: [],
            rows: [[{ id: 'link', label: editor.isActive('link') ? 'Editar vínculo' : 'Vínculo', icon: LinkIcon, labeled: true, run: openLinkDialog, isActive: editor.isActive('link') }]],
          },
          {
            label: 'Texto',
            actions: [],
            rows: [
              [{ id: 'date', label: 'Fecha (calendario)', shortLabel: 'Fecha', icon: CalendarPlus, labeled: true, run: () => setIsDatePickerOpen(true) }],
              [{ id: 'divider', label: 'Línea divisoria', shortLabel: 'Línea', icon: SeparatorHorizontal, labeled: true, run: () => chain().setHorizontalRule().run() }],
            ],
          },
          ...(pageLayout && onPageLayoutChange
            ? [
                {
                  label: 'Encabezado y pie',
                  actions: [],
                  rows: [
                    [
                      {
                        id: 'page-numbers',
                        label: pageLayout.pageNumbers ? 'Número de página (activado)' : 'Número de página',
                        shortLabel: 'Número de página',
                        icon: Hash,
                        labeled: true,
                        run: () => onPageLayoutChange({ pageNumbers: !pageLayout.pageNumbers }),
                        isActive: pageLayout.pageNumbers,
                      },
                    ],
                  ],
                },
              ]
            : []),
          {
            label: 'Símbolos',
            actions: [],
            rows: [
              [{ id: 'formula', label: 'Ecuación (fórmula matemática)', shortLabel: 'Ecuación', icon: Radical, labeled: true, run: () => setFormulaEdit({ latex: '', kind: 'inline' }) }],
              [{ id: 'symbol', label: 'Símbolo (π, ±, √…)', shortLabel: 'Símbolo', icon: Omega, labeled: true, run: () => toggleMenu('symbol'), isActive: openMenu === 'symbol', menuTrigger: true }],
            ],
          },
        ]
      : [
      {
        label: 'Fotos y voz',
        actions: [
          { id: 'ins-camera', label: 'Foto con la cámara', icon: Camera, run: openCamera, disabled: isProcessingImage },
          { id: 'ins-gallery', label: 'Imagen de la galería', icon: ImagePlus, run: openGallery, disabled: isProcessingImage },
          ...(onRecordVoice ? [{ id: 'ins-voice', label: 'Nota de voz', icon: Mic, run: onRecordVoice }] : []),
          // En Android siempre visible: lee el portapapeles del teléfono (fotos copiadas aquí o en
          // otra app); en la web, solo cuando hay una foto copiada dentro del editor
          ...(imageClip || Capacitor.isNativePlatform()
            ? [{ id: 'paste-image', label: 'Pegar imagen', icon: ClipboardPaste, run: () => void pasteImage(), disabled: isProcessingImage }]
            : []),
        ],
      },
      {
        label: 'Contenido',
        actions: [
          { id: 'table', label: 'Tabla (3 × 3)', icon: TableIcon, run: () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(), disabled: inTable },
          { id: 'formula', label: 'Fórmula matemática', icon: Radical, run: () => setFormulaEdit({ latex: '', kind: 'inline' }) },
          { id: 'link', label: editor.isActive('link') ? 'Editar enlace' : 'Enlace', icon: LinkIcon, run: openLinkDialog, isActive: editor.isActive('link') },
          { id: 'symbol', label: 'Símbolo (π, ±, √…)', icon: Omega, run: () => toggleMenu('symbol'), isActive: openMenu === 'symbol', menuTrigger: true },
          { id: 'date', label: 'Fecha (calendario)', icon: CalendarPlus, run: () => setIsDatePickerOpen(true) },
        ],
      },
      {
        label: 'Página',
        actions: [
          { id: 'divider', label: 'Línea divisoria', icon: SeparatorHorizontal, run: () => chain().setHorizontalRule().run() },
          { id: 'page-break', label: 'Salto de página (Ctrl+Enter)', icon: ScissorsLineDashed, run: () => chain().setPageBreak().run() },
        ],
      },
    ],
    tabla: [
      {
        label: 'Formato de la tabla',
        actions: [
          {
            id: 'shade',
            label: 'Sombrear celdas, filas o columnas',
            icon: PaintBucket,
            run: () => toggleMenu('shade'),
            isActive: openMenu === 'shade',
            indicatorColor: activeShade ?? undefined,
            menuTrigger: true,
          },
          {
            id: 'header-row',
            label: 'Primera fila como encabezado',
            icon: PanelTop,
            run: () => chain().toggleHeaderRow().run(),
            isActive: editor.isActive('tableHeader'),
          },
          { id: 'merge', label: 'Combinar celdas seleccionadas', icon: TableCellsMerge, run: () => chain().mergeCells().run(), disabled: !editor.can().mergeCells() },
          { id: 'split', label: 'Dividir celda', icon: TableCellsSplit, run: () => chain().splitCell().run(), disabled: !editor.can().splitCell() },
        ],
      },
      {
        label: 'Filas y columnas',
        actions: [
          { id: 'row-before', label: 'Agregar fila arriba', icon: BetweenHorizontalStart, run: () => chain().addRowBefore().run() },
          { id: 'row-add', label: 'Agregar fila debajo', icon: BetweenHorizontalEnd, run: () => chain().addRowAfter().run() },
          { id: 'col-add', label: 'Agregar columna a la derecha', icon: BetweenVerticalEnd, run: () => chain().addColumnAfter().run() },
          { id: 'row-del', label: 'Quitar esta fila', icon: TableRowsSplit, run: () => chain().deleteRow().run() },
          { id: 'col-del', label: 'Quitar esta columna', icon: TableColumnsSplit, run: () => chain().deleteColumn().run() },
          { id: 'table-del', label: 'Eliminar la tabla', icon: Grid2x2X, run: () => chain().deleteTable().run() },
        ],
      },
    ],
    apa: apa && docked
      ? [
          {
            label: 'Tabla de contenido',
            actions: [],
            rows: [[{ id: 'toc', label: 'Insertar tabla de contenido (con los títulos actuales)', shortLabel: 'Tabla de contenido', icon: ListTree, labeled: true, run: insertTableOfContents }]],
          },
          {
            label: 'Citas y bibliografía',
            actions: [],
            rows: [
              [
                { id: 'apa-format', label: apa.enabled ? 'Formato APA activado' : 'Formato APA', shortLabel: 'Formato APA', icon: GraduationCap, labeled: true, run: apa.onToggle, isActive: apa.enabled },
                { id: 'apa-new-ref', label: 'Nueva referencia', icon: BookPlus, labeled: true, run: () => setIsReferenceOpen(true) },
                {
                  id: 'apa-references',
                  label: 'Ir a las referencias',
                  shortLabel: 'Referencias',
                  icon: Library,
                  labeled: true,
                  run: () => {
                    ensureReferencesSection(editor);
                    focusReferences(editor);
                  },
                },
              ],
              [
                {
                  id: 'apa-sort',
                  label: 'Ordenar las referencias A–Z',
                  shortLabel: 'Ordenar A–Z',
                  icon: ArrowDownAZ,
                  labeled: true,
                  run: () => {
                    const count = sortReferences(editor);
                    showNotice(count > 1 ? `Referencias ordenadas (${count}).` : 'No hay referencias para ordenar.');
                  },
                },
                { id: 'apa-hanging', label: 'Sangría francesa', icon: WrapText, labeled: true, run: () => chain().toggleHangingIndent().run(), isActive: editor.isActive('paragraph', { hanging: true }) },
              ],
            ],
          },
        ]
      : apa
      ? [
          {
            label: 'Tabla de contenido',
            actions: [{ id: 'toc', label: 'Tabla de contenido', icon: ListTree, run: insertTableOfContents }],
          },
          {
            label: 'Normas APA',
            actions: [
              { id: 'apa-format', label: apa.enabled ? 'Formato APA activado' : 'Formato APA', icon: GraduationCap, run: apa.onToggle, isActive: apa.enabled },
              { id: 'apa-cover', label: 'Portada', icon: FilePlus2, run: () => insertCoverPage(editor, apa.cover) },
              {
                id: 'apa-references',
                label: 'Referencias',
                icon: Library,
                run: () => {
                  ensureReferencesSection(editor);
                  focusReferences(editor);
                },
              },
              { id: 'apa-new-ref', label: 'Nueva referencia', icon: BookPlus, run: () => setIsReferenceOpen(true) },
              { id: 'apa-hanging', label: 'Sangría francesa', icon: WrapText, run: () => chain().toggleHangingIndent().run(), isActive: editor.isActive('paragraph', { hanging: true }) },
              {
                id: 'apa-sort',
                label: 'Ordenar A–Z',
                icon: ArrowDownAZ,
                run: () => {
                  const count = sortReferences(editor);
                  showNotice(count > 1 ? `Referencias ordenadas (${count}).` : 'No hay referencias para ordenar.');
                },
              },
            ],
          },
        ]
      : [],
    disposicion:
      docked && pageLayout && onPageLayoutChange
        ? [
            {
              label: 'Configurar página',
              actions: [],
              rows: [
                [
                  {
                    id: 'margins',
                    label: pageLayout.apa ? 'Márgenes (APA: 2,54 cm)' : `Márgenes: ${MARGIN_PRESETS[pageLayout.margins].label}`,
                    shortLabel: 'Márgenes',
                    icon: Scaling,
                    labeled: true,
                    run: () => openAnchoredMenu('margins', 'Márgenes'),
                    isActive: openMenu === 'margins',
                    menuTrigger: true,
                  },
                  {
                    id: 'pagesize',
                    label: `Tamaño de la hoja: ${PAPER_SIZES[pageLayout.size].label}`,
                    shortLabel: 'Tamaño',
                    icon: Columns2,
                    labeled: true,
                    run: () => openAnchoredMenu('pagesize', 'Tamaño de la hoja'),
                    isActive: openMenu === 'pagesize',
                    menuTrigger: true,
                  },
                ],
              ],
            },
            { label: 'Párrafo', actions: [], paragraphFields: true },
          ]
        : pageLayout && onPageLayoutChange
        ? [
            {
              label: 'Configurar página',
              actions: [
                {
                  id: 'margins',
                  label: pageLayout.apa ? 'Márgenes: APA' : `Márgenes: ${MARGIN_PRESETS[pageLayout.margins].label}`,
                  icon: Scaling,
                  run: () => toggleMenu('margins'),
                  isActive: openMenu === 'margins',
                  menuTrigger: true,
                },
                {
                  id: 'pagesize',
                  label: `Tamaño: ${PAPER_SIZES[pageLayout.size].label}`,
                  icon: Columns2,
                  run: () => toggleMenu('pagesize'),
                  isActive: openMenu === 'pagesize',
                  menuTrigger: true,
                },
                {
                  id: 'page-numbers',
                  label: 'Número de página',
                  icon: Hash,
                  run: () => onPageLayoutChange({ pageNumbers: !pageLayout.pageNumbers }),
                  isActive: pageLayout.pageNumbers,
                },
              ],
            },
            {
              label: 'Párrafo',
              actions: [
                { id: 'paragraph', label: 'Sangría y espaciado', icon: IndentIncrease, run: () => toggleMenu('paragraph'), isActive: openMenu === 'paragraph', menuTrigger: true },
              ],
            },
          ]
        : [],
    vista: docked
      ? VIEW_GROUPS.map((groupName) => {
          const actions: ToolbarAction[] = [
            ...viewCommands.filter((command) => (command.group ?? 'Vistas') === groupName).map((command) => ({ ...command, labeled: true })),
            ...(groupName === 'Mostrar' ? [{ id: 'nav-panel', label: 'Panel de navegación', icon: PanelLeft, labeled: true, run: toggleNav, isActive: navOpen }] : []),
          ];
          const half = Math.ceil(actions.length / 2);
          return { label: groupName, actions: [], rows: [actions.slice(0, half), actions.slice(half)].filter((row) => row.length > 0) };
        })
      : [{ label: 'Vista', actions: viewCommands }],
    archivo: [{ label: 'Archivo', actions: fileCommands }],
    // «Formato de imagen» tiene su propia barra (mediaActions), dibujada aparte
    formato: [],
  };
  const toolbarGroups = sectionGroups[activeSection];
  const labeledSection = activeSection === 'vista' || activeSection === 'archivo' || activeSection === 'apa' || (!docked && activeSection === 'disposicion');
  // PC: los menús de la cinta se abren hacia abajo
  const toolbarMenuClass = docked
    ? TOOLBAR_MENU_CLASS.replace('bottom-[calc(100%+10px)]', 'top-[calc(100%+10px)]').replace('origin-bottom', 'origin-top')
    : TOOLBAR_MENU_CLASS;
  /** PC: la fuente y el tamaño se ven como cuadros desplegables con el valor actual. */
  const renderCombo = (id: 'font' | 'size', run: () => void) => {
    const open = openMenu === id;
    return (
      <button
        key={id}
        type="button"
        data-menu-trigger="true"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(event) => {
          const toolbar = formatToolbarRef.current?.getBoundingClientRect();
          setComboAnchor(toolbar ? event.currentTarget.getBoundingClientRect().left - toolbar.left : null);
          run();
        }}
        aria-label={id === 'font' ? `Fuente: ${activeFont.label}` : `Tamaño de letra: ${activeSize.label} (${activeSize.px})`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={id === 'font' ? 'Fuente' : 'Tamaño de letra'}
        className={`hit-44 flex h-7 shrink-0 items-center justify-between gap-1 rounded-md border px-2 text-xs transition-colors duration-150 ${
          id === 'font' ? 'w-24 min-[1100px]:w-36' : 'w-14'
        } ${
          open
            ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
        }`}
      >
        <span className="truncate" style={id === 'font' ? { fontFamily: activeFont.value ?? undefined } : undefined}>
          {id === 'font' ? activeFont.label : activeSize.px}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
    );
  };
  /** PC: nombre del grupo bajo sus botones, como en la cinta de Word. */
  const groupCaption = (label: string) =>
    docked ? (
      <span className="mt-0.5 whitespace-nowrap text-11px leading-none text-[var(--color-md-on-surface-variant)]" aria-hidden="true">
        {label}
      </span>
    ) : null;
  // PC: «Buscar» al final de la fila de pestañas
  const searchButton = docked ? (
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (searchMode ? closeSearch() : openSearch('find'))}
        aria-expanded={searchMode !== null}
        title="Buscar y reemplazar (Ctrl+F / Ctrl+H)"
        aria-label="Buscar y reemplazar"
        className={`hit-44 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-bold transition-colors min-[1100px]:px-3 ${
          searchMode
            ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
        }`}
      >
        <Search className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden min-[1100px]:inline">Buscar</span>
      </button>
  ) : null;
  // PC: Disposición › Párrafo: sangría (cm) y espaciado (pt) del bloque donde está el cursor
  const blockFormat = (editor.isActive('heading') ? editor.getAttributes('heading') : editor.getAttributes('paragraph')) as Partial<ParagraphFormatValues>;
  const paragraphField = (key: keyof ParagraphFormatValues, label: string, unit: 'cm' | 'pt', step: number, max: number) => {
    const value = blockFormat[key];
    return (
      <label className="flex items-center gap-1.5 text-11px text-[var(--color-md-on-surface-variant)]">
        <span className="w-16 shrink-0">{label}</span>
        <input
          type="number"
          min={0}
          max={max}
          step={step}
          value={typeof value === 'number' ? value : ''}
          placeholder={unit === 'pt' ? 'Auto' : '0'}
          onChange={(event) => {
            const raw = event.target.value;
            const next = raw === '' ? null : Math.min(max, Math.max(0, Number(raw)));
            editor.commands.setParagraphFormat({ [key]: next });
          }}
          aria-label={`${label} (${unit})`}
          className="h-7 w-16 rounded-md border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] px-1.5 text-xs tabular-nums text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)] focus:ring-0"
        />
        <span className="w-4">{unit}</span>
      </label>
    );
  };
  const paragraphFields = (
    <div className="flex items-start gap-4">
      <div className="flex flex-col gap-0.5">
        <span className="text-11px font-bold text-[var(--color-md-on-surface)]">Aplicar sangría</span>
        {paragraphField('indentLeft', 'Izquierda', 'cm', 0.5, 10)}
        {paragraphField('indentRight', 'Derecha', 'cm', 0.5, 10)}
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="text-11px font-bold text-[var(--color-md-on-surface)]">Espaciado</span>
        {paragraphField('spaceBefore', 'Antes', 'pt', 6, 72)}
        {paragraphField('spaceAfter', 'Después', 'pt', 6, 72)}
      </div>
    </div>
  );
  // PC: galería de Estilos (grupo de Inicio, entre Párrafo y Edición)
  const stylesGallery = (
    <>
    {/* Tableta vertical: el estilo actual y su menú */}
    <button
      type="button"
      data-menu-trigger="true"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => openAnchoredMenu('block', 'Tipo de bloque')}
      aria-label={`Tipo de bloque: ${currentBlockInfo.label}`}
      aria-haspopup="menu"
      aria-expanded={openMenu === 'block'}
      className={`flex h-[58px] w-20 flex-col items-center justify-center gap-0.5 rounded-md border px-1 min-[1100px]:hidden ${
        openMenu === 'block'
          ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
          : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
      }`}
    >
      <span className={`leading-none ${STYLE_PREVIEW_CLASS[currentBlock]}`} aria-hidden="true">
        Aa
      </span>
      <span className="flex items-center gap-0.5 text-11px leading-none">
        {currentBlockInfo.short}
        <ChevronDown className="h-3 w-3" aria-hidden="true" />
      </span>
    </button>
    <div className="hidden items-stretch gap-1 min-[1100px]:flex">
      {BLOCK_TYPES.map((block) => {
        const isCurrent = block.id === currentBlock;
        return (
          <button
            key={block.id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setBlockType(block.id)}
            aria-pressed={isCurrent}
            title={block.label}
            className={`flex h-[58px] w-14 flex-col items-center justify-center gap-0.5 rounded-md border px-1 transition-colors duration-150 ${
              isCurrent
                ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
            }`}
          >
            <span className={`leading-none ${STYLE_PREVIEW_CLASS[block.id]}`} aria-hidden="true">
              Aa
            </span>
            <span className="w-full truncate text-center text-11px leading-none">{block.short}</span>
          </button>
        );
      })}
    </div>
    </>
  );
  const liveNotices = (
    <>
      {notice && (
        <span className="mr-auto line-clamp-2 text-[var(--color-md-on-surface)]" role="status">
          {notice.text}
        </span>
      )}
      {isProcessingImage && (
        <span className="inline-flex items-center gap-1" role="status">
          <Loader2 className="h-3 w-3 animate-spin text-[var(--color-md-primary)]" aria-hidden="true" />
          Procesando imagen…
        </span>
      )}
    </>
  );
  const statusRow = (
    <>
      {liveNotices}
      {statusSlot}
    </>
  );

  // Pestañas de la cinta (PC) y selector de apartado (teléfono): se usan en la barra normal y en la de la foto
  const dockedTabsRow = docked ? (
          <div className="flex items-center gap-2 pb-1">
            {ribbonLeading}
            <div role="tablist" aria-label="Apartados de herramientas" className="flex shrink-0 items-center gap-0.5">
              {visibleSections.map((item, index) => {
                const selected = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => chooseSection(item.id)}
                    className={`hit-44 h-7 shrink-0 rounded-full px-3 text-xs font-bold transition-colors duration-150 ${
                      selected
                        ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                        : item.id === 'formato'
                          ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] ring-1 ring-[var(--color-md-primary)]/40 hover:brightness-95'
                          : item.id === 'tabla'
                          ? 'text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]'
                          : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <div className="min-w-0 flex-1 px-3">{ribbonCenter}</div>
            {ribbonTrailing}
            {searchButton}
          </div>
  ) : null;
  const phoneSectionPicker = (
    <>
          {/* Teléfono: el apartado (Inicio, Insertar, APA, Tabla) en un selector en vez de una fila de pestañas */}
          {!docked && (
            <button
              type="button"
              data-menu-trigger="true"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu('section')}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'section'}
              aria-label={`Apartado: ${activeSectionLabel}. Cambiar de apartado`}
              title="Cambiar de apartado"
              className="flex h-[38px] shrink-0 items-center gap-0.5 rounded-full bg-[var(--color-md-primary)] pl-3 pr-2 text-xs font-bold text-[var(--color-md-on-primary)] transition-transform duration-150 active:scale-95"
            >
              {activeSectionLabel}
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${openMenu === 'section' ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
          )}
          {/* Teléfono: con una foto seleccionada, un atajo resaltado a «Formato de imagen» (no se abre solo) */}
          {!docked && mediaSelected && activeSection !== 'formato' && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => chooseSection('formato')}
              className="flex h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-primary-container)] px-3 text-xs font-bold text-[var(--color-md-on-primary-container)] ring-1 ring-[var(--color-md-primary)]/40 transition-transform duration-150 active:scale-95"
            >
              {mediaKind === 'voiceNote' ? <Mic className="h-3.5 w-3.5" aria-hidden="true" /> : <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />}
              {mediaKind === 'voiceNote' ? 'Nota de voz' : 'Imagen'}
            </button>
          )}
          {openMenu === 'section' && (
            <div ref={menuRef} role="menu" aria-label="Apartados de herramientas" className={`${toolbarMenuClass} left-0 w-52 p-1.5`}>
              {visibleSections.map((item) => {
                const selected = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => chooseSection(item.id)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-sm transition-colors ${
                      selected
                        ? 'bg-[var(--color-md-secondary-container)] font-bold text-[var(--color-md-on-secondary-container)]'
                        : item.id === 'formato'
                          ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                          : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                    }`}
                  >
                    {item.label}
                    {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
    </>
  );

  return (
    <div className="relative flex w-full flex-1 flex-col">
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleImageInsert} className="hidden" />
      <input ref={galleryInputRef} type="file" accept={IMAGE_ACCEPT} onChange={handleImageInsert} className="hidden" />

      <div
        onClick={(event) => {
          // Los controles de una nota de voz no deben llevar el cursor (ni el scroll) a otra parte
          if (event.target instanceof Element && event.target.closest('button, input, [data-node-view-wrapper]')) return;
          if (!editor.isFocused) editor.chain().focus().run();
        }}
        onContextMenu={(event) => {
          // Teléfono: menú del sistema. Fotos y notas de voz conservan su propio comportamiento
          if (!docked) return;
          if (event.target instanceof Element && event.target.closest('img, [data-node-view-wrapper], input, button')) return;
          // Web: Mayús + clic derecho abre el menú del navegador, que es el que trae las sugerencias de ortografía
          if (event.shiftKey && !hasSpellingContextMenu()) return;
          const fromKeyboard = event.clientX === 0 && event.clientY === 0;
          let x = event.clientX;
          let y = event.clientY;
          if (fromKeyboard) {
            // Desde el teclado: junto al cursor del texto
            try {
              const caret = editor.view.coordsAtPos(editor.state.selection.head);
              x = caret.left;
              y = caret.bottom;
            } catch {
              // Sin coordenadas: el menú se coloca arriba a la izquierda del área visible
            }
          }
          if (hasSpellingContextMenu()) {
            // App de Windows: el evento sigue para que el corrector calcule las sugerencias de la palabra
            // bajo el puntero; el menú se abre cuando llegan (efecto de onTextContextMenu)
            const pos = fromKeyboard ? editor.state.selection.head : (editor.view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? editor.state.selection.head);
            pendingContextMenuRef.current = { x, y, fromKeyboard, pos };
            requestSpellingContextMenu();
            return;
          }
          event.preventDefault();
          setContextMenu({ x, y, fromKeyboard, spelling: null });
        }}
        className={`flex w-full flex-1 cursor-text flex-col ${apa?.enabled ? 'note-apa' : ''} ${showMarks ? 'note-show-marks' : ''} ${painterMarks ? 'note-painter' : ''}`}
      >
        <EditorContent
          editor={editor}
          className="flex w-full flex-1 flex-col [&>.ProseMirror]:w-full [&>.ProseMirror]:flex-1"
        />
      </div>

      {/* Barra de formato inferior, en la zona del pulgar. Va en un portal a <body>: si un ancestro
          anima transform, un position:fixed dentro de él dejaría de anclarse a la pantalla. */}
      {createPortal(
      <div
        ref={toolbarRef}
        style={
          docked
            ? undefined
            : {
                paddingLeft: 'max(0.5rem, env(safe-area-inset-left, 0px))',
                paddingRight: 'max(0.5rem, env(safe-area-inset-right, 0px))',
                // Encima del teclado en el navegador del teléfono (ver keyboardInset)
                bottom: keyboardInset,
              }
        }
        className={
          docked
            ? 'relative border-b border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-4 pb-1 pt-1'
            : // Suave (ADR 021): cápsula flotante como la barra de navegación (con margen, porque
              // `bottom` va en línea para subir sobre el teclado)
              `fixed bottom-0 left-0 right-0 z-30 ${toolbarMotionClass} border-t border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)]/95 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur-xl sm:px-6 soft:mx-2 soft:mb-[max(0.5rem,env(safe-area-inset-bottom))] soft:rounded-3xl soft:border-t-0 soft:bg-[var(--color-md-card-bg)]/95 soft:pb-1.5 soft:pt-1.5 soft:shadow-[0_1px_2px_rgb(0_0_0/0.06),0_10px_30px_-8px_rgb(0_0_0/0.25)]`
        }
      >
        {moving ? (
          /* Modo «Mover»: el siguiente toque en el texto elige el sitio nuevo */
          <div role="status" className="m3-menu-enter mx-auto flex max-w-3xl items-center gap-2 py-0.5 lg:max-w-[1280px]">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
              <Move className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <p className="min-w-0 flex-1 text-xs font-semibold leading-snug text-[var(--color-md-on-surface)]">
              Toca en el texto dónde quieres poner {moving.kind === 'image' ? 'la imagen' : 'la nota de voz'}.
            </p>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setMoving(null)}
              className="hit-44 min-h-[38px] shrink-0 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]"
            >
              Cancelar
            </button>
          </div>
        ) : selectedMedia && mediaKind && activeSection === 'formato' ? (
          /* Apartado «Formato de imagen»: las acciones de la foto o nota de voz seleccionada */
          <>
          {dockedTabsRow}
          <div className={docked ? 'relative' : 'relative mx-auto max-w-3xl lg:max-w-[1280px]'}>
            {isSizeMenuOpen && imageAttrs && (
              <div
                ref={sizeMenuRef}
                role="group"
                aria-label="Tamaño de la imagen"
                className={`m3-menu-enter absolute ${docked ? 'top-[calc(100%+10px)] origin-top' : 'bottom-[calc(100%+10px)] origin-bottom'} left-1/2 z-10 w-[min(20rem,calc(100vw-1rem))] -translate-x-1/2 rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]`}
              >
                <div className="mb-2 flex items-center justify-between px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">
                  <span>Tamaño</span>
                  <span className="tabular-nums text-[var(--color-md-on-surface)]">{currentWidth} %</span>
                </div>
                <input
                  type="range"
                  min={MIN_IMAGE_WIDTH}
                  max={MAX_IMAGE_WIDTH}
                  step={1}
                  value={currentWidth}
                  onChange={(event) => updateSelectedImage({ width: clampImageWidth(Number(event.target.value)) })}
                  aria-label="Ancho de la imagen"
                  aria-valuetext={`${currentWidth} % del ancho del apunte`}
                  data-no-swipe="true"
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--color-md-primary)] [&::-webkit-slider-thumb]:shadow-md"
                  style={{
                    background: `linear-gradient(to right, var(--color-md-primary) ${((currentWidth - MIN_IMAGE_WIDTH) / (MAX_IMAGE_WIDTH - MIN_IMAGE_WIDTH)) * 100}%, var(--color-md-outline-variant) ${((currentWidth - MIN_IMAGE_WIDTH) / (MAX_IMAGE_WIDTH - MIN_IMAGE_WIDTH)) * 100}%)`,
                  }}
                />
                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {IMAGE_SIZE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => updateSelectedImage({ width: preset.width })}
                      aria-label={`${preset.name} (${preset.width} %)`}
                      aria-pressed={currentWidth === preset.width}
                      className={`hit-44 min-h-[36px] rounded-full text-xs font-bold transition-colors ${
                        currentWidth === preset.width
                          ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                          : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-highest)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 px-1 text-11px text-[var(--color-md-on-surface-variant)]">
                  También puedes arrastrar la esquina de la foto.
                </p>
              </div>
            )}
            <div
              role="toolbar"
              aria-label={mediaKind === 'image' ? 'Acciones de la imagen' : 'Acciones de la nota de voz'}
              className="m3-menu-enter flex items-center gap-1.5 overflow-x-auto py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {phoneSectionPicker}
              {!docked && <span className="mx-0.5 h-6 w-px shrink-0 bg-[var(--color-md-outline-variant)]" aria-hidden="true" />}
              {mediaActions.map(({ id, run, ...action }) => (
                <ToolbarButton key={id} {...action} onClick={run} />
              ))}
              <span className="mx-0.5 h-6 w-px shrink-0 bg-[var(--color-md-outline-variant)]" aria-hidden="true" />
              <ToolbarButton label={`Terminar edición: ${MEDIA_LABEL[mediaKind].toLowerCase()}`} icon={X} onClick={deselectMedia} />
            </div>
          </div>
          </>
        ) : (
        <>
        {/* Apartados, como las pestañas de Word en el teléfono */}
        {searchMode && (
          <div
            role="search"
            aria-label="Buscar y reemplazar en el apunte"
            className={`m3-menu-enter absolute z-20 rounded-2xl ${docked ? 'right-6 top-[calc(100%+8px)] w-[22rem] origin-top-right' : 'inset-x-2 bottom-[calc(100%+8px)] origin-bottom'} border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]`}
          >
            <div className="flex items-center gap-1.5">
              <label htmlFor="note-search-input" className="sr-only">
                Buscar en el apunte
              </label>
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] px-2.5 focus-within:border-[var(--color-md-primary)]">
                <Search className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                <input
                  id="note-search-input"
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    editor.commands.setSearchQuery(event.target.value);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      editor.commands.goToMatch(event.shiftKey ? -1 : 1);
                    } else if (event.key === 'Escape') {
                      event.preventDefault();
                      closeSearch();
                    }
                  }}
                  placeholder="Buscar en el apunte"
                  autoComplete="off"
                  className="h-8 min-w-0 flex-1 border-none bg-transparent p-0 text-sm text-[var(--color-md-on-surface)] outline-none placeholder:text-[var(--color-md-on-surface-variant)] focus:ring-0"
                />
                <span className="shrink-0 text-11px tabular-nums text-[var(--color-md-on-surface-variant)]" aria-live="polite">
                  {searchQuery ? (searchTotal === 0 ? 'Sin resultados' : `${searchCurrent} de ${searchTotal}`) : ''}
                </span>
              </div>
              <ToolbarButton label="Anterior (Mayús+Intro)" icon={ChevronUp} onClick={() => editor.commands.goToMatch(-1)} disabled={searchTotal === 0} />
              <ToolbarButton label="Siguiente (Intro)" icon={ChevronDown} onClick={() => editor.commands.goToMatch(1)} disabled={searchTotal === 0} />
              <ToolbarButton label="Cerrar la búsqueda (Esc)" icon={X} onClick={closeSearch} />
            </div>
            {searchMode === 'find' ? (
              <button
                type="button"
                onClick={() => setSearchMode('replace')}
                className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container)]"
              >
                <Replace className="h-3.5 w-3.5" aria-hidden="true" />
                Reemplazar…
              </button>
            ) : (
              <div className="mt-2 flex items-center gap-1.5">
                <label htmlFor="note-replace-input" className="sr-only">
                  Reemplazar por
                </label>
                <input
                  id="note-replace-input"
                  type="text"
                  value={replaceText}
                  onChange={(event) => setReplaceText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      editor.commands.replaceCurrentMatch(replaceText);
                    } else if (event.key === 'Escape') {
                      event.preventDefault();
                      closeSearch();
                    }
                  }}
                  placeholder="Reemplazar por"
                  autoComplete="off"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] px-2.5 text-sm text-[var(--color-md-on-surface)] outline-none placeholder:text-[var(--color-md-on-surface-variant)] focus:border-[var(--color-md-primary)] focus:ring-0"
                />
                <button
                  type="button"
                  onClick={() => editor.commands.replaceCurrentMatch(replaceText)}
                  disabled={searchCurrent === 0}
                  className="hit-44 inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
                >
                  <Replace className="h-3.5 w-3.5" aria-hidden="true" />
                  Reemplazar
                </button>
                <button
                  type="button"
                  onClick={() => editor.commands.replaceAllMatches(replaceText)}
                  disabled={searchTotal === 0}
                  title="Reemplazar todas (se deshace con Ctrl+Z)"
                  className="hit-44 inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
                >
                  <ReplaceAll className="h-3.5 w-3.5" aria-hidden="true" />
                  Todas
                </button>
              </div>
            )}
          </div>
        )}
        {dockedTabsRow}
        <div
          ref={formatToolbarRef}
          role="toolbar"
          aria-orientation="horizontal"
          onKeyDown={handleToolbarKeyDown}
          onFocus={handleToolbarFocus}
          aria-label={`Herramientas: ${visibleSections.find((item) => item.id === activeSection)?.label ?? ''}`} className={docked ? 'relative flex items-center gap-2 py-0.5' : 'relative mx-auto flex max-w-3xl items-center gap-2 py-0.5 lg:max-w-[1280px]'}>
          {/* Tipo de bloque: texto normal, títulos 1 a 3, cita y bloque de código */}
          {openMenu === 'block' && (
            <div ref={menuRef} role="menu" aria-label="Tipo de bloque" className={`${toolbarMenuClass} left-0 w-56 p-1.5`} style={docked && comboAnchor !== null ? { left: comboAnchor } : undefined}>
              {BLOCK_TYPES.map((block) => {
                const BlockIcon = block.icon;
                const isCurrent = block.id === currentBlock;
                return (
                  <button
                    key={block.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isCurrent}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setBlockType(block.id)}
                    className={`flex min-h-[42px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm transition-colors ${
                      isCurrent
                        ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                        : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                    }`}
                  >
                    <BlockIcon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    <span className="flex-1">{block.label}</span>
                    {isCurrent && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
          {/* Fuente y tamaño: listas con vista previa */}
          {(openMenu === 'font' || openMenu === 'size') && (
            <div
              ref={menuRef}
              role="menu"
              aria-label={openMenu === 'font' ? 'Fuente' : 'Tamaño de letra'}
              className={`${toolbarMenuClass} left-0 w-56 p-1.5`}
              style={docked && comboAnchor !== null ? { left: comboAnchor } : undefined}
            >
              {(openMenu === 'font' ? FONT_FAMILIES : FONT_SIZES).map((option) => {
                const isCurrent = openMenu === 'font' ? option.id === activeFont.id : option.id === activeSize.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isCurrent}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (openMenu === 'font') {
                        if (option.value) chain().setFontFamily(option.value).run();
                        else chain().unsetFontFamily().run();
                      } else if (option.value) chain().setFontSize(option.value).run();
                      else chain().unsetFontSize().run();
                      setOpenMenu(null);
                    }}
                    style={openMenu === 'font' ? { fontFamily: option.value ?? undefined } : { fontSize: option.value ?? undefined }}
                    className={`flex min-h-[42px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm transition-colors ${
                      isCurrent
                        ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                        : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                    }`}
                  >
                    <span className="flex-1">{option.label}</span>
                    {'px' in option && <span className="text-xs tabular-nums text-[var(--color-md-on-surface-variant)]">{option.px}</span>}
                    {isCurrent && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
          {/* Insertar tabla con cuadrícula (PC): se elige filas × columnas como en Word */}
          {openMenu === 'tablegrid' && (
            <div
              ref={menuRef}
              role="group"
              aria-label="Insertar tabla"
              className={`${toolbarMenuClass} left-0 w-max p-3`}
              style={docked && comboAnchor !== null ? { left: comboAnchor } : undefined}
            >
              <p className="mb-2 text-xs font-bold text-[var(--color-md-on-surface)]" aria-live="polite">
                {tableGridHover.rows > 0 ? `Tabla de ${tableGridHover.rows} × ${tableGridHover.cols}` : 'Elige filas y columnas'}
              </p>
              <div className="grid grid-cols-8 gap-1" onMouseLeave={() => setTableGridHover({ rows: 0, cols: 0 })}>
                {Array.from({ length: 48 }, (_, index) => {
                  const rows = Math.floor(index / 8) + 1;
                  const cols = (index % 8) + 1;
                  const on = rows <= tableGridHover.rows && cols <= tableGridHover.cols;
                  return (
                    <button
                      key={index}
                      type="button"
                      aria-label={`Tabla de ${rows} filas y ${cols} columnas`}
                      onMouseEnter={() => setTableGridHover({ rows, cols })}
                      onFocus={() => setTableGridHover({ rows, cols })}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        chain().insertTable({ rows, cols, withHeaderRow: true }).run();
                        setOpenMenu(null);
                        setTableGridHover({ rows: 0, cols: 0 });
                      }}
                      className={`h-4 w-4 rounded-[3px] border transition-colors ${
                        on
                          ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)]'
                          : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}
          {/* Teléfono: Disposición › Sangría y espaciado */}
          {openMenu === 'paragraph' && (
            <div ref={menuRef} role="group" aria-label="Sangría y espaciado del párrafo" className={`${toolbarMenuClass} left-0 w-max p-3`}>
              {paragraphFields}
            </div>
          )}
          {/* Disposición: márgenes y tamaño de la hoja */}
          {(openMenu === 'margins' || openMenu === 'pagesize') && pageLayout && onPageLayoutChange && (
            <div
              ref={menuRef}
              role="menu"
              aria-label={openMenu === 'margins' ? 'Márgenes' : 'Tamaño de la hoja'}
              className={`${toolbarMenuClass} left-0 w-60 p-1.5`}
              style={docked && comboAnchor !== null ? { left: comboAnchor } : undefined}
            >
              {openMenu === 'margins' && pageLayout.apa && (
                <p className="px-3 pb-1.5 pt-1 text-11px text-[var(--color-md-on-surface-variant)]">Con las normas APA los márgenes son de 2,54 cm.</p>
              )}
              {(openMenu === 'margins'
                ? (Object.keys(MARGIN_PRESETS) as NoteMargins[]).map((id) => ({ id, label: MARGIN_PRESETS[id].label, detail: `${String(MARGIN_PRESETS[id].cm).replace('.', ',')} cm`, current: pageLayout.margins === id }))
                : (Object.keys(PAPER_SIZES) as NotePaperSize[]).map((id) => ({ id, label: PAPER_SIZES[id].label, detail: PAPER_SIZES[id].detail, current: pageLayout.size === id }))
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={option.current}
                  disabled={openMenu === 'margins' && pageLayout.apa}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onPageLayoutChange(openMenu === 'margins' ? { margins: option.id as NoteMargins } : { size: option.id as NotePaperSize });
                    setOpenMenu(null);
                  }}
                  className={`hit-44 flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition-colors disabled:opacity-40 ${
                    option.current
                      ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                      : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                  }`}
                >
                  <span className="flex-1">{option.label}</span>
                  <span className="text-xs tabular-nums text-[var(--color-md-on-surface-variant)]">{option.detail}</span>
                  {option.current && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
          {/* Interlineado (PC) */}
          {openMenu === 'spacing' && (
            <div
              ref={menuRef}
              role="menu"
              aria-label="Interlineado"
              className={`${toolbarMenuClass} left-0 w-44 p-1.5`}
              style={docked && comboAnchor !== null ? { left: comboAnchor } : undefined}
            >
              {LINE_HEIGHTS.map((option) => {
                const isCurrent = option.id === activeLineHeight.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isCurrent}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      chain().setBlockLineHeight(option.value).run();
                      setOpenMenu(null);
                    }}
                    className={`hit-44 flex min-h-[38px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm tabular-nums transition-colors ${
                      isCurrent
                        ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                        : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                    }`}
                  >
                    <span className="flex-1">{option.label}</span>
                    {isCurrent && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
          {/* Teléfono: el botón «+» de fotos y voz */}
          {openMenu === 'media' && (
            <div ref={menuRef} role="menu" aria-label="Añadir foto o nota de voz" className={`${toolbarMenuClass} right-0 w-60 p-1.5`}>
              {MEDIA_MENU_ITEMS.filter((item) => item.id !== 'voice' || onRecordVoice).map(({ id, label, icon: ItemIcon }) => (
                <button
                  key={id}
                  type="button"
                  role="menuitem"
                  disabled={id !== 'voice' && isProcessingImage}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setOpenMenu(null);
                    if (id === 'camera') openCamera();
                    else if (id === 'gallery') openGallery();
                    else onRecordVoice?.();
                  }}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
                >
                  <ItemIcon className="h-[18px] w-[18px] shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          )}
          {/* Cambiar mayúsculas y minúsculas (selección o palabra del cursor) */}
          {openMenu === 'case' && (
            <div ref={menuRef} role="menu" aria-label="Mayúsculas y minúsculas" className={`${toolbarMenuClass} left-0 w-64 p-1.5`}>
              {CASE_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="menuitem"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    applyCaseToSelection(editor, mode.id);
                    setOpenMenu(null);
                  }}
                  className="flex min-h-[42px] w-full items-center rounded-2xl px-3 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)]"
                >
                  {mode.label}
                </button>
              ))}
              <p className="px-3 pb-1 pt-1.5 text-11px text-[var(--color-md-on-surface-variant)]">Se aplica a lo seleccionado o a la palabra del cursor.</p>
            </div>
          )}
          {/* Símbolos frecuentes */}
          {openMenu === 'symbol' && (
            <div ref={menuRef} role="group" aria-label="Símbolos" className={`${toolbarMenuClass} left-1/2 w-max -translate-x-1/2`}>
              <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Símbolos</p>
              <div className="grid grid-cols-8 gap-1">
                {SYMBOLS.map((symbol) => (
                  <button
                    key={symbol}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertSymbol(symbol)}
                    aria-label={`Insertar ${symbol}`}
                    className="hit-44 flex h-9 w-9 items-center justify-center rounded-xl text-base text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)] active:scale-95"
                  >
                    {symbol}
                  </button>
                ))}
              </div>
            </div>
          )}
          {/* Sombreado de tabla: a qué se aplica y el tono (los del resaltador) */}
          {openMenu === 'shade' && (
            <div ref={menuRef} role="group" aria-label="Sombreado de la tabla" className={`${toolbarMenuClass} left-0 w-max`}>
              <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Sombrear</p>
              <div role="radiogroup" aria-label="Aplicar a" className="mb-3 flex gap-1 rounded-full bg-[var(--color-md-surface-container)] p-1">
                {(
                  [
                    { id: 'cell', label: multiCell ? 'Celdas' : 'Celda' },
                    { id: 'row', label: 'Fila' },
                    { id: 'column', label: 'Columna' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={shadeTarget === option.id}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShadeTarget(option.id)}
                    className={`min-h-[34px] flex-1 rounded-full px-3 text-xs font-bold transition-colors ${
                      shadeTarget === option.id
                        ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                        : 'text-[var(--color-md-on-surface-variant)] hover:text-[var(--color-md-on-surface)]'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                {HIGHLIGHT_COLORS.map((color) => (
                  <button
                    key={color.id}
                    type="button"
                    data-color={color.id}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyShade(color.id)}
                    aria-label={`Sombrear en ${color.label.toLowerCase()}`}
                    title={color.label}
                    className={`hit-44 note-hl-swatch flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${
                      activeShade === color.id
                        ? 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--color-md-surface-container-high)]'
                        : 'ring-1 ring-black/10 dark:ring-white/15'
                    }`}
                  >
                    {activeShade === color.id && <Check className="h-4 w-4 text-[var(--color-md-on-surface)]" aria-hidden="true" />}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyShade(null)}
                className="hit-44 mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-surface-container)]"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Sin sombreado
              </button>
            </div>
          )}
          {/* Color del texto: 8 tonos y quitar color */}
          {openMenu === 'color' && (
            <div ref={menuRef} role="group" aria-label="Colores del texto" className={`${toolbarMenuClass} left-1/2 w-max -translate-x-1/2`}>
              <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Color del texto</p>
              <div className="grid grid-cols-4 gap-2 min-[400px]:grid-cols-8">
                {TEXT_COLORS.map((color) => {
                  const isCurrent = activeTextColor === color.value;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyTextColor(color.value)}
                      aria-label={`Texto en ${color.label.toLowerCase()}`}
                      aria-pressed={isCurrent}
                      title={color.label}
                      style={{ backgroundColor: color.value }}
                      className={`hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${
                        isCurrent ? 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--color-md-surface-container-high)]' : 'ring-1 ring-black/10 dark:ring-white/15'
                      }`}
                    >
                      {isCurrent && <Check className="h-4 w-4 text-white" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyTextColor(null)}
                disabled={!activeTextColor}
                className="hit-44 mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Color normal
              </button>
            </div>
          )}
          {/* Paleta del resaltador (menú M3 sobre la barra): 7 colores y quitar resaltado */}
          {openMenu === 'highlight' && (
            <div
              ref={menuRef}
              role="group"
              aria-label="Colores del resaltador"
              className={`${toolbarMenuClass} left-1/2 w-max -translate-x-1/2`}
            >
              <p className="mb-2 px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Resaltador</p>
              <div className="flex items-center gap-2">
                {HIGHLIGHT_COLORS.map((color) => {
                  const isCurrent = activeHighlight === color.id;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      data-color={color.id}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyHighlight(color.id)}
                      aria-label={`Resaltar en ${color.label.toLowerCase()}`}
                      aria-pressed={isCurrent}
                      title={color.label}
                      className={`hit-44 note-hl-swatch flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${
                        isCurrent
                          ? 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--color-md-surface-container-high)]'
                          : color.id === lastHighlight
                            ? 'ring-2 ring-[var(--color-md-outline)]'
                            : 'ring-1 ring-black/10 dark:ring-white/15'
                      }`}
                    >
                      {isCurrent && <Check className="h-4 w-4 text-[var(--color-md-on-surface)]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  chain().unsetHighlight().run();
                  setOpenMenu(null);
                }}
                disabled={!activeHighlight}
                className="hit-44 mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Quitar resaltado
              </button>
            </div>
          )}
          {phoneSectionPicker}
          {/* Formato: se desplaza de lado si no cabe; los degradados avisan que hay más botones */}
          <div className="relative min-w-0 flex-1">
            <div
              ref={setFormatScroller}
              className={`flex items-center overflow-x-auto ${docked ? 'gap-0.5 min-[1100px]:gap-1' : 'gap-1.5'} [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
            >
              {/* Tipo de bloque (solo en Inicio): muestra el actual (Texto, Título 1…) y abre el menú */}
              {!docked && activeSection === 'inicio' && (
              <>
              <div className={docked ? 'flex shrink-0 flex-col items-center' : 'contents'}>
              <button
                type="button"
                data-menu-trigger="true"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleMenu('block')}
                aria-label={`Tipo de bloque: ${currentBlockInfo.label}`}
                aria-haspopup="menu"
                aria-expanded={openMenu === 'block'}
                title="Tipo de bloque"
                className={`flex h-[38px] shrink-0 items-center gap-1 rounded-xl pl-2 pr-1.5 text-xs font-bold transition-all duration-150 ease-out active:scale-95 ${
                  openMenu === 'block'
                    ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                    : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)]'
                }`}
              >
                <currentBlockInfo.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">{currentBlockInfo.short}</span>
                <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${openMenu === 'block' ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {groupCaption('Estilos')}
              </div>
              <span className={`mx-0.5 w-px shrink-0 bg-[var(--color-md-outline-variant)] ${docked ? 'h-10' : 'h-6'}`} aria-hidden="true" />
              </>
              )}
              {toolbarGroups.map((group, index) => (
                <React.Fragment key={group.label}>
                  {index > 0 && <span className={`mx-0.5 w-px shrink-0 bg-[var(--color-md-outline-variant)] ${docked ? (group.rows || group.gallery || group.paragraphFields ? 'h-[72px]' : 'h-10') : 'h-6'}`} aria-hidden="true" />}
                  <div role="group" aria-label={group.label} className={docked ? 'flex shrink-0 flex-col items-center' : 'flex shrink-0 items-center gap-1.5'}>
                    {group.gallery ? (
                      stylesGallery
                    ) : group.paragraphFields ? (
                      paragraphFields
                    ) : group.rows ? (
                      <div className="flex flex-col gap-0.5">
                        {group.rows.map((row, rowIndex) => (
                          <div key={rowIndex} className="flex items-center gap-0.5">
                            {row.map(({ id, run, ...action }) =>
                              id === 'font' || id === 'size' ? renderCombo(id, run) : <ToolbarButton key={id} {...action} onClick={run} compact />
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                    <div className={docked ? 'flex items-center gap-0.5' : 'contents'}>
                      {group.actions.map(({ id, run, ...action }) =>
                        docked && (id === 'font' || id === 'size') ? (
                          renderCombo(id, run)
                        ) : (
                          <ToolbarButton key={id} {...action} onClick={run} showLabel={labeledSection} />
                        )
                      )}
                    </div>
                    )}
                    {(docked || !labeledSection) && groupCaption(group.label)}
                  </div>
                </React.Fragment>
              ))}
            </div>
            {formatOverflow.left && (
              <span
                className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-[var(--color-md-surface-container)] to-transparent"
                aria-hidden="true"
              />
            )}
            {formatOverflow.right && (
              <span
                className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--color-md-surface-container)] to-transparent"
                aria-hidden="true"
              />
            )}
            {/* Flechas para recorrer la barra con el ratón (como las filas que se deslizan de lado) */}
            {formatOverflow.left && <ScrollArrow direction="left" onClick={() => scrollFormat(-1)} />}
            {formatOverflow.right && <ScrollArrow direction="right" onClick={() => scrollFormat(1)} />}
          </div>

          {/* Fotos y voz: a la vista en un contenedor tonal M3. En Insertar no se repiten (ya están ahí,
              con los mismos nombres). En el teléfono solo en Inicio y como un único botón «+», para que
              la fila de formato tenga sitio (los tres botones ocupaban un tercio del ancho) */}
          {activeSection !== 'insertar' && !docked && (
            <>
              {activeSection === 'inicio' && (
                <div className="shrink-0 rounded-2xl bg-[var(--color-md-secondary-container)] p-0.5 sm:hidden">
                  <ToolbarButton tonal menuTrigger isActive={openMenu === 'media'} label="Añadir foto o nota de voz" icon={Plus} onClick={() => toggleMenu('media')} />
                </div>
              )}
              <div className={docked ? 'flex shrink-0 flex-col items-center' : 'contents'}>
              <div role="group" aria-label="Fotos y voz" className="hidden shrink-0 items-center gap-0.5 rounded-2xl bg-[var(--color-md-secondary-container)] p-0.5 sm:flex">
                <ToolbarButton tonal label="Foto con la cámara" icon={Camera} onClick={openCamera} disabled={isProcessingImage} />
                <ToolbarButton tonal label="Imagen de la galería" icon={ImageIcon} onClick={openGallery} disabled={isProcessingImage} />
                {onRecordVoice && <ToolbarButton tonal label="Nota de voz" icon={Mic} onClick={onRecordVoice} />}
              </div>
              {groupCaption('Fotos y voz')}
              </div>
            </>
          )}
        </div>
        </>
        )}

        {/* Teléfono: avisos sobre la fila del documento (en la PC van en la barra de estado) */}
        {!statusHost && (notice || isProcessingImage) && (
          <div className="mx-auto flex max-w-3xl items-center justify-end gap-2 px-1 pt-0.5 text-11px font-medium text-[var(--color-md-on-surface-variant)]">
            {liveNotices}
          </div>
        )}
        {/* Teléfono: la fila del documento (sin cabecera arriba, todo el alto queda para escribir) */}
        {!docked && (
          <div className="relative mx-auto flex max-w-3xl items-center gap-0.5 pt-0.5">
            {ribbonLeading}
            <div className="min-w-0 flex-1">{ribbonCenter}</div>
            {ribbonTrailing}
            <button
              type="button"
              data-menu-trigger="true"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu('more')}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'more'}
              aria-label="Más opciones: buscar, compartir y exportar"
              title="Más opciones"
              className={`hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors active:scale-95 ${
                openMenu === 'more'
                  ? 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]'
                  : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]'
              }`}
            >
              <MoreVertical className="h-5 w-5" aria-hidden="true" />
            </button>
            {openMenu === 'more' && (
              <div ref={menuRef} role="menu" aria-label="Más opciones del apunte" className={`${toolbarMenuClass} right-0 max-h-[70dvh] w-64 overflow-y-auto p-1.5`}>
                {statusSlot && (
                  <p className="px-3 pb-1.5 pt-1 text-11px font-medium text-[var(--color-md-on-surface-variant)]">{statusSlot}</p>
                )}
                {(
                  [
                    { id: 'search', label: 'Buscar y reemplazar', icon: Search, run: () => openSearch('find'), isActive: searchMode !== null },
                    ...fileCommands,
                  ] as EditorCommand[]
                ).map((command, index) => {
                  const CommandIcon = command.icon;
                  const isFirstFile = index > 0 && command.id === fileCommands[0]?.id;
                  return (
                    <React.Fragment key={command.id}>
                      {isFirstFile && <div className="my-1 h-px bg-[var(--color-md-outline-variant)]" role="separator" />}
                      <button
                        type="button"
                        role={command.isActive === undefined ? 'menuitem' : 'menuitemcheckbox'}
                        aria-checked={command.isActive === undefined ? undefined : command.isActive}
                        disabled={command.disabled}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setOpenMenu(null);
                          command.run();
                        }}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
                      >
                        <CommandIcon className="h-[18px] w-[18px] shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                        <span className="flex-1">{fileCommands.some((item) => item.id === command.id) && command.id !== 'share' && command.id !== 'print' ? `Exportar a ${command.label}` : command.label}</span>
                        {command.isActive && <Check className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>,
      toolbarHost ?? document.body
      )}
      {docked &&
        navOpen &&
        createPortal(
          <nav
            aria-label="Panel de navegación: títulos del apunte"
            className="fixed bottom-9 left-0 z-20 flex w-64 flex-col border-r border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)]"
            style={{ top: chromeBottom }}
          >
            <div className="flex items-center justify-between px-4 pb-1 pt-3">
              <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Navegación</p>
              <ToolbarButton label="Cerrar el panel de navegación" icon={X} onClick={toggleNav} />
            </div>
            {headings.length === 0 ? (
              <p className="px-4 py-2 text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">
                Los títulos del apunte (Título 1, 2 y 3) aparecen aquí para saltar entre secciones.
              </p>
            ) : (
              <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {headings.map((heading) => (
                  <li key={heading.pos}>
                    <button
                      type="button"
                      onClick={() => goToHeading(heading.pos)}
                      aria-current={heading.pos === activeHeadingPos ? 'location' : undefined}
                      style={{ paddingLeft: `${0.5 + (heading.level - 1) * 0.875}rem` }}
                      className={`block w-full truncate rounded-lg py-1.5 pr-2 text-left text-xs transition-colors ${
                        heading.pos === activeHeadingPos
                          ? 'bg-[var(--color-md-secondary-container)] font-bold text-[var(--color-md-on-secondary-container)]'
                          : `text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)] ${heading.level === 1 ? 'font-bold' : ''}`
                      }`}
                    >
                      {heading.text || 'Título sin texto'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </nav>,
          document.body
        )}
      {docked &&
        contextMenu &&
        createPortal(
          <div
            ref={contextMenuRef}
            role="menu"
            aria-label="Opciones del texto"
            className="m3-menu-enter fixed z-50 w-60 rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]"
            // Alto aproximado: 360 px, más cada fila de ortografía (34 px) y su divisor
            style={{
              left: Math.max(8, Math.min(contextMenu.x, window.innerWidth - 248)),
              top: Math.max(8, Math.min(contextMenu.y, window.innerHeight - 360 - (spellingSection.length > 0 ? spellingSection.length * 34 + 9 : 0))),
            }}
          >
            {contextMenuSections.map((section, sectionIndex) => (
              <React.Fragment key={sectionIndex}>
                {sectionIndex > 0 && <div className="my-1 h-px bg-[var(--color-md-outline-variant)]" role="separator" />}
                {section.map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setContextMenu(null);
                        item.run();
                      }}
                      className="flex min-h-[34px] w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)] focus-visible:bg-[var(--color-md-surface-container)] disabled:opacity-40"
                    >
                      {ItemIcon ? (
                        <ItemIcon className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                      ) : (
                        <span className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span className={`flex-1 ${item.emphasis ? 'font-bold' : ''}`}>{item.label}</span>
                      {item.shortcut && <span className="text-11px text-[var(--color-md-on-surface-variant)]">{item.shortcut}</span>}
                    </button>
                  );
                })}
              </React.Fragment>
            ))}
          </div>,
          document.body
        )}
      {statusHost && createPortal(<div className="flex min-w-0 flex-1 items-center gap-3">{statusRow}</div>, statusHost)}

      {/* Editor de fórmulas: insertar una nueva o cambiar / quitar la que se tocó */}
      {formulaEdit && (
        <FormulaModal
          initialLatex={formulaEdit.latex}
          initialKind={formulaEdit.kind}
          onClose={() => setFormulaEdit(null)}
          onDelete={
            formulaEdit.pos === undefined
              ? undefined
              : () => {
                  const { pos, kind } = formulaEdit;
                  setFormulaEdit(null);
                  if (kind === 'inline') chain().deleteInlineMath({ pos }).run();
                  else chain().deleteBlockMath({ pos }).run();
                }
          }
          onSave={(latex, kind) => {
            const editing = formulaEdit;
            setFormulaEdit(null);
            if (editing.pos === undefined) {
              if (kind === 'inline') chain().insertInlineMath({ latex }).run();
              else chain().insertBlockMath({ latex }).run();
            } else if (kind === editing.kind) {
              if (kind === 'inline') chain().updateInlineMath({ latex, pos: editing.pos }).run();
              else chain().updateBlockMath({ latex, pos: editing.pos }).run();
            } else {
              // Cambió de «en la línea» a «centrada aparte» (o al revés): se reemplaza en el mismo sitio
              let next = chain();
              next = editing.kind === 'inline' ? next.deleteInlineMath({ pos: editing.pos }) : next.deleteBlockMath({ pos: editing.pos });
              next = kind === 'inline' ? next.insertInlineMath({ latex, pos: editing.pos }) : next.insertBlockMath({ latex, pos: editing.pos });
              next.run();
            }
          }}
        />
      )}

      {/* Generador de referencias APA: la cita va al cursor y la referencia a «Referencias» */}
      {isReferenceOpen && (
        <ReferenceGeneratorModal
          onClose={() => setIsReferenceOpen(false)}
          onInsert={(reference, citation) => {
            setIsReferenceOpen(false);
            if (citation) chain().insertContent(`${citation} `).run();
            insertReference(editor, reference);
            showNotice('Referencia agregada en orden alfabético.');
          }}
        />
      )}

      {/* Calendario: se elige el día y se escribe en el cursor */}
      {isDatePickerOpen && (
        <DatePickerDialog
          initial=""
          allowClear={false}
          title="Insertar fecha"
          confirmLabel="Insertar"
          onCancel={() => setIsDatePickerOpen(false)}
          onConfirm={insertDate}
        />
      )}

      {/* Enlace: dirección (y el texto, si no había nada seleccionado). Vaciar la dirección lo quita */}
      <Modal isOpen={linkDraft !== null} onClose={() => setLinkDraft(null)} title={editor.isActive('link') ? 'Editar enlace' : 'Agregar enlace'} maxWidth="sm">
        {linkDraft && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyLink();
            }}
            noValidate
            className="space-y-3"
          >
            <label className="block text-xs font-bold text-[var(--color-md-on-surface-variant)]">
              Dirección
              <input
                type="text"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoFocus
                value={linkDraft.url}
                onChange={(event) => setLinkDraft({ ...linkDraft, url: event.target.value })}
                placeholder="ejemplo.com o https://…"
                className="mt-1 h-11 w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-3 text-sm font-medium text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
              />
            </label>
            {linkDraft.needsText && (
              <label className="block text-xs font-bold text-[var(--color-md-on-surface-variant)]">
                Texto que se verá (opcional)
                <input
                  type="text"
                  value={linkDraft.text}
                  onChange={(event) => setLinkDraft({ ...linkDraft, text: event.target.value })}
                  placeholder="Si lo dejas vacío, se verá la dirección"
                  className="mt-1 h-11 w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-3 text-sm font-medium text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
                />
              </label>
            )}
            <ModalActions>
              {editor.isActive('link') && (
                <Button icon={<Unlink className="h-4 w-4" aria-hidden="true" />}
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLinkDraft(null);
                    chain().extendMarkRange('link').unsetLink().run();
                  }}
                >
                  Quitar enlace
                </Button>
              )}
              <Button icon={<X className="h-4 w-4" aria-hidden="true" />} type="button" variant="outline" size="sm" onClick={() => setLinkDraft(null)}>
                Cancelar
              </Button>
              <Button icon={<Check className="h-4 w-4" aria-hidden="true" />} type="submit" variant="primary" size="sm">
                Listo
              </Button>
            </ModalActions>
          </form>
        )}
      </Modal>

      {/* También en un portal: así queda por encima de la barra inferior (que vive en <body>) */}
      {editingImage &&
        typeof (editingImage.attrs as NoteImageAttrs).src === 'string' && (
          <ImageEditModal
            src={(editingImage.attrs as NoteImageAttrs).src}
            onCancel={() => setEditingImage(null)}
            onSave={saveEditedImage}
          />
        )}

      {zoomedImage &&
        createPortal(
          <ImageZoomModal src={zoomedImage.src} alt={zoomedImage.alt} onClose={() => setZoomedImage(null)} />,
          document.body
        )}
    </div>
  );
};
