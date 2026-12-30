import type React from 'react';
import type { FormulaKind } from '../components/FormulaModal';
import type { HighlightColor } from '../extensions/NoteHighlight';
import type { NoteMargins, NotePageSetup, NotePaperSize } from '../types';
import type { CoverInfo } from '../utils/apaDocument';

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
  /** Por qué está apagado: lo dicen la ayuda (PC) y un aviso al tocarlo. */
  offReason?: string;
}

export interface ToolbarAction {
  id: string;
  label: string;
  /** Nombre corto: el de los botones rotulados y el del panel de opciones. */
  shortLabel?: string;
  /** PC: botón con ícono y texto, como los de Insertar en Word. `wide` y `widest`: el texto solo si la ventana es ancha. */
  labeled?: boolean | 'wide' | 'widest';
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
  isActive?: boolean;
  disabled?: boolean;
  /** Por qué está apagado: lo dicen la ayuda (PC) y un aviso al tocarlo. */
  offReason?: string;
  /** Borra algo entero: va en rojo. */
  danger?: boolean;
  /** Franja de color bajo el ícono (el resaltador muestra el color que aplicará). */
  indicatorColor?: HighlightColor;
  /** Franja de color libre (el color de texto activo). */
  indicatorHex?: string;
  /** Abre un menú de la barra: tocar fuera de él no lo cierra si se toca este botón. */
  menuTrigger?: boolean;
  /** Las opciones de su menú. En el panel «Todas las opciones» salen sueltas, con su nombre. */
  menuActions?: ToolbarAction[];
  /** El botón solo abre su menú: en el panel no hace falta. */
  menuOnly?: boolean;
}

export type BlockType = 'paragraph' | 'h1' | 'h2' | 'h3' | 'quote' | 'code';

/** Apartados de la barra, como las pestañas de Word en el teléfono. «Tabla» solo dentro de una tabla. */
export type ToolbarSection = 'inicio' | 'insertar' | 'disposicion' | 'tabla' | 'apa' | 'vista' | 'archivo' | 'formato';
/** Menús que salen sobre la barra (uno a la vez). */
export type ToolbarMenuId = 'block' | 'highlight' | 'color' | 'shade' | 'font' | 'size' | 'symbol' | 'case' | 'media' | 'spacing' | 'tablegrid' | 'tablesize' | 'tablecells' | 'tableplace' | 'tablemerge' | 'margins' | 'pagesize' | 'section' | 'more' | 'paragraph';

/** Fórmula abierta en su editor: nueva (sin `pos`) o la que se tocó en el texto (con su posición). */
export interface FormulaEdit {
  latex: string;
  kind: FormulaKind;
  pos?: number;
}

/** Configuración de página del apunte (pestaña Disposición y número de página en Insertar). */
export interface EditorPageLayout {
  size: NotePaperSize;
  margins: NoteMargins;
  pageNumbers: boolean;
  apa: boolean;
}
export type PageLayoutChange = (change: NotePageSetup) => void;

/** Normas APA del apunte (apartado «APA» o «Referencias»). */
export interface EditorApa {
  enabled: boolean;
  onToggle: () => void;
  cover: CoverInfo;
}

/** Grupo de herramientas de un apartado (separados por una línea fina). */
export interface ToolbarGroup {
  label: string;
  actions: ToolbarAction[];
  /** PC: los botones en dos filas, como la cinta de Word. */
  rows?: ToolbarAction[][];
  /** PC: galería de Estilos. */
  gallery?: boolean;
  /** PC: campos de sangría y espaciado. */
  paragraphFields?: boolean;
}
