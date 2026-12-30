import type React from 'react';
import { Camera, Eye, FileText, GraduationCap, Heading1, Heading2, Heading3, Image as ImageIcon, Mic, PanelTop, Pilcrow, Plus, Quote, Shapes, Workflow, SquareCode, Table, Type } from 'lucide-react';
import type { BlockType, ToolbarSection } from '../types/editorToolbar';

/** Opciones fijas de la barra del editor: colores, estilos, fuentes, tamaños, símbolos y apartados. */

/** Colores de texto: tonos medios que se leen sobre fondo claro y oscuro. */
export const TEXT_COLORS = [
  { id: 'red', label: 'Rojo', value: '#DC2626' },
  { id: 'orange', label: 'Naranja', value: '#EA580C' },
  { id: 'amber', label: 'Ámbar', value: '#CA8A04' },
  { id: 'green', label: 'Verde', value: '#16A34A' },
  { id: 'blue', label: 'Azul', value: '#2563EB' },
  { id: 'purple', label: 'Morado', value: '#9333EA' },
  { id: 'pink', label: 'Rosa', value: '#DB2777' },
  { id: 'gray', label: 'Gris', value: '#6B7280' },
] as const;

/** Tipos de bloque del menú «Texto ▾» (reemplaza los botones sueltos de H1, H2 y cita). */
export const BLOCK_TYPES: { id: BlockType; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'paragraph', label: 'Texto normal', short: 'Texto', icon: Pilcrow },
  { id: 'h1', label: 'Título 1', short: 'Título 1', icon: Heading1 },
  { id: 'h2', label: 'Título 2', short: 'Título 2', icon: Heading2 },
  { id: 'h3', label: 'Título 3', short: 'Título 3', icon: Heading3 },
  { id: 'quote', label: 'Cita destacada', short: 'Cita', icon: Quote },
  { id: 'code', label: 'Bloque de código', short: 'Código', icon: SquareCode },
];

/** PC: vista previa de cada estilo en la galería («Aa» con el aspecto del bloque). */
export const STYLE_PREVIEW_CLASS: Record<BlockType, string> = {
  paragraph: 'text-sm',
  h1: 'text-lg font-black',
  h2: 'text-base font-bold',
  h3: 'text-sm font-bold',
  quote: 'border-l-2 border-current pl-1 text-sm italic',
  code: 'font-mono text-xs',
};

/** Fuentes del menú «Fuente» (null = la de la app). */
export const FONT_FAMILIES = [
  { id: 'default', label: 'Predeterminada', value: null },
  { id: 'serif', label: 'Con serifa', value: 'Georgia, serif' },
  { id: 'mono', label: 'Monoespaciada', value: 'ui-monospace, Consolas, monospace' },
] as const;

/** Tamaños del menú «Tamaño» (null = el normal del apunte). */
export const FONT_SIZES = [
  { id: 'small', label: 'Pequeño', value: '13px', px: 13 },
  { id: 'normal', label: 'Normal', value: null, px: 16 },
  { id: 'large', label: 'Grande', value: '19px', px: 19 },
  { id: 'xlarge', label: 'Muy grande', value: '24px', px: 24 },
  { id: 'huge', label: 'Enorme', value: '30px', px: 30 },
] as const;

/** Símbolos frecuentes en apuntes universitarios (matemática, física, griego, flechas). */
export const SYMBOLS = ['±', '×', '÷', '≈', '≠', '≤', '≥', '∞', '√', '∑', '∫', '∂', 'π', 'α', 'β', 'γ', 'δ', 'θ', 'λ', 'μ', 'σ', 'Ω', 'Δ', '∇', '→', '←', '↔', '⇒', '⇔', '∈', '∉', '⊂', '∪', '∩', '∀', '∃', '°', '²', '³', '½'];

/** PC: el orden de Word (Archivo primero; «APA» se llama Referencias). */
export const DOCKED_SECTION_ORDER: ToolbarSection[] = ['archivo', 'inicio', 'insertar', 'disposicion', 'apa', 'vista', 'tabla', 'formato'];
/** PC: grupos de la pestaña Vista, como en Word. */
export const VIEW_GROUPS = ['Vistas', 'Mostrar', 'Zoom'];

export const TOOLBAR_SECTIONS: { id: ToolbarSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'inicio', label: 'Inicio', icon: Type },
  { id: 'insertar', label: 'Insertar', icon: Plus },
  { id: 'disposicion', label: 'Disposición', icon: PanelTop },
  { id: 'tabla', label: 'Tabla', icon: Table },
  { id: 'vista', label: 'Vista', icon: Eye },
  { id: 'apa', label: 'APA', icon: GraduationCap },
  { id: 'archivo', label: 'Archivo', icon: FileText },
  // Pestaña contextual, como «Formato de imagen» de Word: solo con una foto o nota de voz seleccionada
  { id: 'formato', label: 'Formato de imagen', icon: ImageIcon },
];

/** Opciones del botón «+» de fotos y voz (teléfono): mismos nombres que en Insertar. */
export const MEDIA_MENU_ITEMS: readonly { id: 'camera' | 'gallery' | 'shape' | 'diagram' | 'voice'; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'camera', label: 'Foto con la cámara', icon: Camera },
  { id: 'gallery', label: 'Imagen de la galería', icon: ImageIcon },
  { id: 'shape', label: 'Formas', icon: Shapes },
  { id: 'diagram', label: 'Diagrama con flechas', icon: Workflow },
  { id: 'voice', label: 'Nota de voz', icon: Mic },
];

export const TOOLBAR_MENU_CLASS =
  'm3-menu-enter absolute bottom-[calc(100%+10px)] z-10 max-w-[calc(100vw-1rem)] origin-bottom rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]';

/** Tamaños rápidos del menú de tamaño (en % del ancho del apunte). */
export const IMAGE_SIZE_PRESETS = [
  { label: 'Pequeña', width: 33, name: 'Pequeña' },
  { label: 'Mediana', width: 50, name: 'Mediana' },
  { label: 'Grande', width: 75, name: 'Grande' },
  { label: 'Completa', width: 100, name: 'Ancho completo' },
] as const;

/** Etiqueta del botón del resaltador (también sirve para reconocerlo al cerrar la paleta). */
export const HIGHLIGHT_BUTTON_LABEL = 'Resaltar (elige el color)';
