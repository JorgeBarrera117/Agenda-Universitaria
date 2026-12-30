import type { JSONContent } from '@tiptap/core';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  HeadingLevel,
  HeightRule,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Header,
  LevelFormat,
  Math as DocxMath,
  MathRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  RelativeHorizontalPosition,
  Table,
  TableAnchorType,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  TextWrappingSide,
  TextWrappingType,
  VerticalPositionRelativeFrom,
  WidthType,
  type IRunOptions,
  type ParagraphChild,
} from 'docx';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import { sanitizeNoteHtml } from '../../../shared/utils/sanitizeHtml';
import { deliverSharedBlob, shareFileBaseName, type SharedFileResult } from '../../../shared/utils/sharePackage';
import { isHighlightColor } from '../extensions/NoteHighlight';
import { HIGHLIGHT_PAPER_HEX, toHexColor } from '../utils/colorHex';
import { hasTextBesideTable, parsePlace, tableLeft, type TablePlacement } from '../utils/tablePlacement';
import { columnShares, storedWidths } from '../utils/tableSizing';
import { VOICE_NOTE_ATTR } from '../utils/voiceNoteEmbeds';

/**
 * Exportar un apunte a Word (.docx) y Markdown (.md), y prepararlo para imprimir.
 * - Word: se arma un .docx real (librería `docx`) recorriendo el documento de Tiptap (JSON), así
 *   títulos, listas, tablas con sombreado, colores, resaltado, enlaces y fotos llegan con su formato.
 * - Markdown: Turndown + GFM sobre el HTML saneado (tablas, tachado y listas de tareas).
 * - Impresión: un documento HTML aparte, siempre en claro y en A4, independiente del tema de la app.
 * Este módulo se carga a demanda (import dinámico): sus librerías no pesan en el arranque.
 */

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MARKDOWN_MIME = 'text/markdown';

// ── Markdown ───────────────────────────────────────────────────────────────────────────────────

/** Un bloque vacío con significado propio: salto de página o nota de voz (o null si no lo es). */
function specialBlockMarkdown(node: HTMLElement): string | null {
  if (node.getAttribute?.('data-page-break')) return '\n\n<div style="page-break-after: always;"></div>\n\n';
  // Notas de voz: el audio no viaja en Markdown; queda una línea que dice que existía
  const latex = node.getAttribute?.('data-latex');
  if (latex !== null && latex !== undefined) return node.getAttribute('data-type') === 'block-math' ? `\n\n$$\n${latex}\n$$\n\n` : `$${latex}$`;
  if (node.hasAttribute?.(VOICE_NOTE_ATTR)) return `\n\n> Nota de voz: ${node.getAttribute('data-name') || 'grabación'} (no incluida)\n\n`;
  return null;
}

function createTurndown(): TurndownService {
  const service = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
    // Turndown descarta los elementos vacíos antes de mirar las reglas, y el salto de página y la
    // nota de voz son divs vacíos: se atienden aquí
    blankReplacement: (_content, node) =>
      specialBlockMarkdown(node as HTMLElement) ?? ((node as HTMLElement & { isBlock?: boolean }).isBlock ? '\n\n' : ''),
  });
  service.use(gfm);
  service.addRule('noteMath', {
    filter: (node) => (node as HTMLElement).hasAttribute?.('data-latex') === true,
    replacement: (_content, node) => {
      const element = node as HTMLElement;
      const latex = element.getAttribute('data-latex') ?? '';
      return element.getAttribute('data-type') === 'block-math' ? `\n\n$$\n${latex}\n$$\n\n` : `$${latex}$`;
    },
  });
  // Tareas de Tiptap: <li data-checked><label><input></label><div>…</div></li> → «- [x] …»
  service.addRule('noteTaskItem', {
    filter: (node) => node.nodeName === 'LI' && (node.parentNode as HTMLElement | null)?.getAttribute?.('data-type') === 'taskList',
    replacement: (content, node) => {
      const checked = (node as HTMLElement).getAttribute('data-checked') === 'true';
      return `- [${checked ? 'x' : ' '}] ${content.trim().replace(/\n+/g, ' ')}\n`;
    },
  });
  return service;
}

/**
 * Prepara las tablas para GFM: sin <colgroup> (Tiptap lo pone antes del cuerpo y el plugin entonces
 * no ve la fila de encabezado) y con la primera fila como encabezado (Markdown lo exige).
 */
function tablesForMarkdown(html: string): string {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  parsed.querySelectorAll('colgroup').forEach((element) => element.remove());
  // Fórmulas: se les pone su LaTeX como texto para que Turndown no las trate como vacías (y respete
  // los espacios de alrededor); la regla «noteMath» las escribe como $…$ y $$…$$
  parsed.querySelectorAll('[data-latex]').forEach((element) => {
    element.textContent = element.getAttribute('data-latex') ?? '';
  });
  // Una celda de Markdown es una sola línea: sus párrafos se unen con un espacio
  parsed.querySelectorAll('td p, th p').forEach((paragraph) => {
    const fragment = parsed.createDocumentFragment();
    fragment.append(...Array.from(paragraph.childNodes));
    if (paragraph.nextElementSibling) fragment.append(' ');
    paragraph.replaceWith(fragment);
  });
  parsed.querySelectorAll('table').forEach((table) => {
    const firstRow = table.querySelector('tr');
    firstRow?.querySelectorAll(':scope > td').forEach((cell) => {
      const header = parsed.createElement('th');
      header.innerHTML = cell.innerHTML;
      cell.replaceWith(header);
    });
  });
  return parsed.body.innerHTML;
}

export function noteToMarkdown(title: string, html: string): string {
  const body = createTurndown().turndown(tablesForMarkdown(sanitizeNoteHtml(html)));
  return `# ${title.trim() || 'Apunte'}\n\n${body}\n`;
}

export async function exportNoteMarkdown(title: string, html: string): Promise<SharedFileResult> {
  const fileName = `${shareFileBaseName(title, 'Apunte')}.md`;
  return deliverSharedBlob(new Blob([noteToMarkdown(title, html)], { type: MARKDOWN_MIME }), fileName, MARKDOWN_MIME);
}

// ── Word (.docx) ───────────────────────────────────────────────────────────────────────────────

interface PreparedImage {
  data: Uint8Array;
  type: 'png' | 'jpg' | 'gif' | 'bmp';
  width: number;
  height: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo leer una foto del apunte.'));
    img.src = src;
  });
}

function dataUrlBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Bytes, tipo y tamaño de cada foto; las que Word no admite (WebP…) se pasan a PNG. */
async function prepareImage(src: string, widthPercent: number | null, contentWidthPx: number): Promise<PreparedImage | null> {
  if (!src.startsWith('data:image/')) return null;
  try {
    const img = await loadImage(src);
    const mime = src.slice(5, src.indexOf(';'));
    let type: PreparedImage['type'] | null = mime === 'image/png' ? 'png' : mime === 'image/jpeg' ? 'jpg' : mime === 'image/gif' ? 'gif' : mime === 'image/bmp' ? 'bmp' : null;
    let data: Uint8Array;
    if (type) {
      data = dataUrlBytes(src);
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d')?.drawImage(img, 0, 0);
      data = dataUrlBytes(canvas.toDataURL('image/png'));
      type = 'png';
    }
    // Con un tamaño elegido, ese; sin él, el de la foto hasta el ancho de la hoja (igual que en el editor)
    const width = widthPercent ? (contentWidthPx * widthPercent) / 100 : Math.min(img.naturalWidth || contentWidthPx, contentWidthPx);
    const height = img.naturalWidth ? (width * img.naturalHeight) / img.naturalWidth : width * 0.75;
    return { data, type, width: Math.round(width), height: Math.round(height) };
  } catch {
    return null;
  }
}

function collectImages(node: JSONContent, out: JSONContent[]): void {
  if (node.type === 'image') out.push(node);
  node.content?.forEach((child) => collectImages(child, out));
}

const str = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const hexNoHash = (value: string) => toHexColor(value).replace('#', '');

interface DocxContext {
  images: Map<JSONContent, PreparedImage | null>;
  /** Contador para reiniciar la numeración de cada lista numerada. */
  listInstance: number;
  /** Normas APA: sangría de 1,27 cm en la primera línea de los párrafos. */
  apa: boolean;
  /** Ancho del texto en la hoja, en px. */
  contentWidthPx: number;
}

interface BlockStyle {
  indentLeft?: number;
  italics?: boolean;
  /** Dentro de una celda de tabla: sin sangría de primera línea. */
  inCell?: boolean;
}

export interface DocxOptions {
  apa?: boolean;
  /** Hoja del apunte (Disposición): tamaño y márgenes en cm; sin valor, A4 con 2 cm. */
  pageWidthCm?: number;
  pageHeightCm?: number;
  marginCm?: number;
  /** Número de página abajo al centro (con APA ya va arriba a la derecha). */
  pageNumbers?: boolean;
}

/** Píxeles (a 96 por pulgada) a twips. */
const PX_TO_TWIPS = 15;
/** Centímetros a twips (la unidad de Word: 1/20 de punto). */
const cmToTwips = (cm: number) => Math.round(cm * 566.929);

interface ParagraphLayout {
  left?: number;
  right?: number;
  before?: number;
  after?: number;
  line?: number;
}

/**
 * Sangría (cm), espaciado (pt) e interlineado del bloque (extensiones ParagraphFormat y LineHeight)
 * en las unidades de Word: twips, y el interlineado en 240 por línea.
 */
function paragraphLayout(attrs: Record<string, unknown>): ParagraphLayout {
  const layout: ParagraphLayout = {};
  const indentLeft = num(attrs.indentLeft);
  const indentRight = num(attrs.indentRight);
  const spaceBefore = num(attrs.spaceBefore);
  const spaceAfter = num(attrs.spaceAfter);
  // El interlineado se guarda como texto ('1.5', ver extensions/LineHeight.ts)
  const lineHeight = typeof attrs.lineHeight === 'string' ? Number.parseFloat(attrs.lineHeight) || null : num(attrs.lineHeight);
  if (indentLeft) layout.left = cmToTwips(indentLeft);
  if (indentRight) layout.right = cmToTwips(indentRight);
  if (spaceBefore !== null) layout.before = Math.round(spaceBefore * 20);
  if (spaceAfter !== null) layout.after = Math.round(spaceAfter * 20);
  if (lineHeight) layout.line = Math.round(lineHeight * 240);
  return layout;
}

/** Suma la sangría del bloque a la que ya traía (citas, listas, APA, sangría francesa). */
function withLayoutIndent<T extends { left?: number; right?: number }>(indent: T | undefined, layout: ParagraphLayout): T | undefined {
  if (layout.left === undefined && layout.right === undefined) return indent;
  return {
    ...(indent ?? ({} as T)),
    ...(layout.left !== undefined ? { left: (indent?.left ?? 0) + layout.left } : {}),
    ...(layout.right !== undefined ? { right: layout.right } : {}),
  };
}

/** Espaciado del bloque sobre el de fábrica (el de fábrica queda si el bloque no trae el suyo). */
function withLayoutSpacing(base: { before?: number; after?: number; line?: number } | undefined, layout: ParagraphLayout) {
  const spacing = { ...base };
  if (layout.before !== undefined) spacing.before = layout.before;
  if (layout.after !== undefined) spacing.after = layout.after;
  if (layout.line !== undefined) spacing.line = layout.line;
  return Object.keys(spacing).length > 0 ? spacing : undefined;
}

/** 1,27 cm (media pulgada) en twips: sangría APA de primera línea y de la sangría francesa. */
const HALF_INCH = 720;

/** La fuente del apunte en Word: con serifa → Georgia; monoespaciada → Consolas. */
function docxFont(fontFamily: string | null): string | null {
  if (!fontFamily) return null;
  if (/monospace/i.test(fontFamily)) return 'Consolas';
  if (/(^|,\s*)serif/i.test(fontFamily) || /georgia/i.test(fontFamily)) return 'Georgia';
  return fontFamily.split(',')[0].replace(/["']/g, '').trim() || null;
}

/** Alineación de un párrafo o título (TextAlign) en Word. */
function docxAlignment(value: unknown) {
  if (value === 'center') return AlignmentType.CENTER;
  if (value === 'right') return AlignmentType.RIGHT;
  if (value === 'justify') return AlignmentType.JUSTIFIED;
  return undefined;
}

function textRuns(nodes: JSONContent[] | undefined, base: Partial<IRunOptions> = {}): ParagraphChild[] {
  const runs: ParagraphChild[] = [];
  for (const node of nodes ?? []) {
    if (node.type === 'hardBreak') {
      runs.push(new TextRun({ ...base, text: '', break: 1 }));
      continue;
    }
    if (node.type === 'inlineMath') {
      // Fórmula en la línea: una ecuación de Word con el LaTeX (en Word: Ecuación → Profesional)
      runs.push(new DocxMath({ children: [new MathRun(str(node.attrs?.latex) ?? '')] }));
      continue;
    }
    if (node.type !== 'text' || !node.text) continue;
    const options: Record<string, unknown> = { ...base, text: node.text };
    let href: string | null = null;
    for (const mark of node.marks ?? []) {
      const attrs = mark.attrs ?? {};
      if (mark.type === 'bold') options.bold = true;
      else if (mark.type === 'italic') options.italics = true;
      else if (mark.type === 'underline') options.underline = {};
      else if (mark.type === 'strike') options.strike = true;
      else if (mark.type === 'code') options.font = 'Consolas';
      else if (mark.type === 'link') href = str(attrs.href);
      else if (mark.type === 'highlight') {
        const color = isHighlightColor(attrs.color) ? attrs.color : 'amarillo';
        options.shading = { type: ShadingType.CLEAR, color: 'auto', fill: hexNoHash(HIGHLIGHT_PAPER_HEX[color]) };
      } else if (mark.type === 'subscript') options.subScript = true;
      else if (mark.type === 'superscript') options.superScript = true;
      else if (mark.type === 'textStyle') {
        const color = str(attrs.color);
        if (color) options.color = hexNoHash(color);
        const font = docxFont(str(attrs.fontFamily));
        if (font) options.font = font;
        const sizePx = Number.parseFloat(str(attrs.fontSize) ?? '');
        // Word mide en medios puntos: 1 px = 0,75 pt
        if (Number.isFinite(sizePx) && sizePx > 0) options.size = Math.round(sizePx * 0.75 * 2);
      }
    }
    if (href && /^(https?:|mailto:|tel:)/i.test(href)) {
      runs.push(new ExternalHyperlink({ link: href, children: [new TextRun({ ...(options as IRunOptions), style: 'Hyperlink' })] }));
    } else {
      runs.push(new TextRun(options as IRunOptions));
    }
  }
  return runs;
}

function blocksToDocx(nodes: JSONContent[] | undefined, ctx: DocxContext, style: BlockStyle = {}, listLevel = 0): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  const indent = style.indentLeft ? { left: style.indentLeft } : undefined;
  const runBase: Partial<IRunOptions> = style.italics ? { italics: true } : {};
  // Fotos con el texto al lado: en Word van dentro del párrafo que las acompaña, el siguiente
  let besideNext: ParagraphChild[] = [];
  const takeBeside = () => {
    const runs = besideNext;
    besideNext = [];
    return runs;
  };
  const flushBeside = () => {
    if (besideNext.length > 0) out.push(new Paragraph({ children: takeBeside(), spacing: { after: 0 } }));
  };

  for (const node of nodes ?? []) {
    const attrs = node.attrs ?? {};
    if (node.type !== 'paragraph' && node.type !== 'heading' && node.type !== 'image') flushBeside();
    switch (node.type) {
      case 'paragraph': {
        const alignment = docxAlignment(attrs.textAlign);
        // Sangría francesa (referencias) o, con APA, sangría de primera línea en párrafos normales
        const paragraphIndent =
          attrs.hanging === true
            ? { left: (style.indentLeft ?? 0) + HALF_INCH, hanging: HALF_INCH }
            : ctx.apa && !style.inCell && !style.indentLeft && alignment === undefined
              ? { firstLine: HALF_INCH }
              : indent;
        const layout = paragraphLayout(attrs);
        out.push(
          new Paragraph({
            children: [...takeBeside(), ...textRuns(node.content, runBase)],
            indent: withLayoutIndent(paragraphIndent, layout),
            alignment,
            spacing: withLayoutSpacing(ctx.apa ? undefined : { after: 120 }, layout),
          })
        );
        break;
      }
      case 'heading': {
        const level = num(attrs.level) ?? 1;
        const heading = level === 1 ? HeadingLevel.HEADING_1 : level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
        const headingLayout = paragraphLayout(attrs);
        out.push(
          new Paragraph({
            heading,
            children: [...takeBeside(), ...textRuns(node.content)],
            indent: withLayoutIndent(indent, headingLayout),
            alignment: docxAlignment(attrs.textAlign),
            spacing: withLayoutSpacing(undefined, headingLayout),
          })
        );
        break;
      }
      case 'bulletList':
      case 'orderedList': {
        const reference = node.type === 'bulletList' ? 'bullets' : 'numbers';
        const instance = ++ctx.listInstance;
        for (const item of node.content ?? []) {
          for (const [index, child] of (item.content ?? []).entries()) {
            if (child.type === 'paragraph' && index === 0) {
              out.push(new Paragraph({ children: textRuns(child.content, runBase), numbering: { reference, level: Math.min(listLevel, 8), instance } }));
            } else {
              out.push(...blocksToDocx([child], ctx, style, listLevel + 1));
            }
          }
        }
        break;
      }
      case 'taskList':
        for (const item of node.content ?? []) {
          const checked = item.attrs?.checked === true;
          for (const [index, child] of (item.content ?? []).entries()) {
            if (child.type === 'paragraph' && index === 0) {
              out.push(
                new Paragraph({
                  children: [new TextRun({ text: checked ? '☑ ' : '☐ ' }), ...textRuns(child.content, checked ? { ...runBase, strike: true } : runBase)],
                  indent: { left: (style.indentLeft ?? 0) + 360 * (listLevel + 1) },
                })
              );
            } else {
              out.push(...blocksToDocx([child], ctx, style, listLevel + 1));
            }
          }
        }
        break;
      case 'blockquote':
        out.push(...blocksToDocx(node.content, ctx, { indentLeft: (style.indentLeft ?? 0) + 567, italics: true }, listLevel));
        break;
      case 'codeBlock': {
        const code = (node.content ?? []).map((child) => child.text ?? '').join('');
        for (const line of code.split('\n')) {
          out.push(
            new Paragraph({
              children: [new TextRun({ text: line || ' ', font: 'Consolas', size: 20 })],
              shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F1F3F4' },
              indent,
              spacing: { after: 0 },
            })
          );
        }
        out.push(new Paragraph({ children: [] }));
        break;
      }
      case 'blockMath':
        out.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new DocxMath({ children: [new MathRun(str(attrs.latex) ?? '')] })] }));
        break;
      case 'pageBreak':
        out.push(new Paragraph({ children: [new PageBreak()] }));
        break;
      case 'horizontalRule':
        out.push(new Paragraph({ children: [], border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'BDBDBD', space: 1 } } }));
        break;
      case 'image': {
        const prepared = ctx.images.get(node);
        if (prepared) {
          const align = str(attrs.align);
          const transformation = { width: prepared.width, height: prepared.height };
          if ((align === 'left' || align === 'right') && attrs.wrap !== false && !style.inCell) {
            besideNext.push(
              new ImageRun({
                type: prepared.type,
                data: prepared.data,
                transformation,
                floating: {
                  horizontalPosition: { relative: HorizontalPositionRelativeFrom.COLUMN, align: align === 'left' ? HorizontalPositionAlign.LEFT : HorizontalPositionAlign.RIGHT },
                  verticalPosition: { relative: VerticalPositionRelativeFrom.PARAGRAPH, offset: 0 },
                  wrap: { type: TextWrappingType.SQUARE, side: TextWrappingSide.BOTH_SIDES },
                  // Aire entre la foto y el texto: 0,4 cm (en EMU)
                  margins: { left: align === 'right' ? 144000 : 0, right: align === 'left' ? 144000 : 0, top: 0, bottom: 72000 },
                },
              })
            );
            break;
          }
          flushBeside();
          out.push(
            new Paragraph({
              alignment: align === 'left' ? AlignmentType.LEFT : align === 'right' ? AlignmentType.RIGHT : AlignmentType.CENTER,
              children: [new ImageRun({ type: prepared.type, data: prepared.data, transformation })],
            })
          );
        }
        break;
      }
      case 'voiceNote':
        out.push(new Paragraph({ children: [new TextRun({ text: `Nota de voz: ${str(attrs.name) ?? 'grabación'} (no incluida)`, italics: true, color: '666666' })] }));
        break;
      case 'table': {
        // Medidas del apunte: parte de cada columna, ancho de la tabla (% del texto) y alto de las filas
        const shares = columnShares(storedWidths((node.content?.[0]?.content ?? []).map((cell) => cell.attrs ?? {})));
        const tablePercent = num(node.attrs?.width) ?? 100;
        const tableTwips = (ctx.contentWidthPx * PX_TO_TWIPS * tablePercent) / 100;
        const rows = (node.content ?? []).map(
          (row) =>
            new TableRow({
              height: num(row.attrs?.height) ? { value: Math.round((num(row.attrs?.height) ?? 0) * PX_TO_TWIPS), rule: HeightRule.ATLEAST } : undefined,
              children: (row.content ?? []).map((cell) => {
                const cellAttrs = cell.attrs ?? {};
                const isHeader = cell.type === 'tableHeader';
                const shade = isHighlightColor(cellAttrs.shade) ? hexNoHash(HIGHLIGHT_PAPER_HEX[cellAttrs.shade]) : isHeader ? 'EEEEEE' : null;
                const children = blocksToDocx(cell.content, ctx, { inCell: true }).filter((child): child is Paragraph => child instanceof Paragraph);
                return new TableCell({
                  children: children.length > 0 ? children : [new Paragraph({ children: [] })],
                  columnSpan: num(cellAttrs.colspan) ?? undefined,
                  rowSpan: num(cellAttrs.rowspan) ?? undefined,
                  shading: shade ? { type: ShadingType.CLEAR, color: 'auto', fill: shade } : undefined,
                });
              }),
            })
        );
        if (rows.length > 0) {
          const placement: TablePlacement = {
            width: num(node.attrs?.width),
            place: parsePlace(node.attrs?.place == null ? null : String(node.attrs.place)),
            beside: node.attrs?.beside === true,
          };
          const { place } = placement;
          const beside = hasTextBesideTable(placement) && !style.inCell;
          flushBeside();
          out.push(
            new Table({
              rows,
              width: { size: tablePercent, type: WidthType.PERCENTAGE },
              columnWidths: shares.map((share) => Math.round(share * tableTwips)),
              layout: TableLayoutType.FIXED,
              ...(beside
                ? {
                    // Con el texto al lado, a la altura del párrafo que sigue
                    float: {
                      horizontalAnchor: TableAnchorType.TEXT,
                      relativeHorizontalPosition: place === 'right' ? RelativeHorizontalPosition.RIGHT : RelativeHorizontalPosition.LEFT,
                      verticalAnchor: TableAnchorType.TEXT,
                      absoluteVerticalPosition: 1,
                      leftFromText: place === 'right' ? 227 : 0,
                      rightFromText: place === 'right' ? 0 : 227,
                      bottomFromText: 113,
                    },
                  }
                : place === 'center' || place === 'right'
                  ? { alignment: place === 'center' ? AlignmentType.CENTER : AlignmentType.RIGHT }
                  : place !== null
                    ? { indent: { size: Math.round((ctx.contentWidthPx * PX_TO_TWIPS * tableLeft(placement)) / 100), type: WidthType.DXA } }
                    : {}),
            })
          );
          // Word une dos tablas seguidas; con el texto al lado, un renglón vacío lo alejaría de ella
          if (!beside) out.push(new Paragraph({ children: [] }));
        }
        break;
      }
      default:
        // Nodo desconocido: se intenta conservar su texto
        if (node.content) out.push(...blocksToDocx(node.content, ctx, style, listLevel));
    }
  }
  flushBeside();
  return out;
}

const listLevels = (format: (typeof LevelFormat)[keyof typeof LevelFormat], text: (level: number) => string) =>
  Array.from({ length: 9 }, (_, level) => ({
    level,
    format,
    text: text(level),
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
  }));

/**
 * Estilos de Word. Con APA 7: Times New Roman 12 a doble espacio sin espacio extra entre párrafos,
 * títulos de nivel 1 centrados en negrita, nivel 2 a la izquierda en negrita y nivel 3 en negrita
 * cursiva, todos del mismo tamaño que el texto.
 */
function documentStyles(apa: boolean) {
  if (!apa) return { default: { document: { run: { font: 'Calibri', size: 22 } } } };
  const run = { font: 'Times New Roman', size: 24, color: '000000' };
  const spacing = { line: 480, before: 0, after: 0 };
  return {
    default: {
      document: { run, paragraph: { spacing } },
      title: { run: { ...run, bold: true }, paragraph: { alignment: AlignmentType.CENTER, spacing } },
      heading1: { run: { ...run, bold: true }, paragraph: { alignment: AlignmentType.CENTER, spacing } },
      heading2: { run: { ...run, bold: true }, paragraph: { alignment: AlignmentType.LEFT, spacing } },
      heading3: { run: { ...run, bold: true, italics: true }, paragraph: { alignment: AlignmentType.LEFT, spacing } },
    },
  };
}

export async function noteToDocxBlob(title: string, doc: JSONContent, options: DocxOptions = {}): Promise<Blob> {
  const apa = options.apa === true;
  const imageNodes: JSONContent[] = [];
  collectImages(doc, imageNodes);
  // Ancho del texto en la hoja del apunte (Disposición): el tamaño de cada foto se cuenta sobre él
  const pageMarginCm = apa ? 2.54 : (options.marginCm ?? 2);
  const contentWidthPx = Math.floor((((options.pageWidthCm ?? 21) - 2 * pageMarginCm) * 96) / 2.54);
  const images = new Map<JSONContent, PreparedImage | null>();
  for (const node of imageNodes) {
    images.set(node, await prepareImage(str(node.attrs?.src) ?? '', num(node.attrs?.width), contentWidthPx));
  }

  const document = new Document({
    creator: 'Agenda Universitaria',
    title: title.trim() || 'Apunte',
    styles: documentStyles(apa),
    numbering: {
      config: [
        { reference: 'bullets', levels: listLevels(LevelFormat.BULLET, (level) => ['•', '◦', '▪'][level % 3]) },
        { reference: 'numbers', levels: listLevels(LevelFormat.DECIMAL, (level) => `%${level + 1}.`) },
      ],
    },
    sections: [
      {
        // La hoja del apunte (Disposición): de fábrica A4 con 2 cm; con APA, 2,54 cm y número arriba a la derecha
        properties: {
          page: {
            size: { width: cmToTwips(options.pageWidthCm ?? 21), height: cmToTwips(options.pageHeightCm ?? 29.7) },
            margin: (() => {
              const margin = apa ? 1440 : cmToTwips(options.marginCm ?? 2);
              return { top: margin, bottom: margin, left: margin, right: margin };
            })(),
          },
        },
        headers: apa
          ? { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT] })] })] }) }
          : undefined,
        footers:
          options.pageNumbers && !apa
            ? { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT] })] })] }) }
            : undefined,
        children: [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: title.trim() || 'Apunte' })] }), ...blocksToDocx(doc.content, { images, listInstance: 0, apa, contentWidthPx })],
      },
    ],
  });
  return Packer.toBlob(document);
}

export async function exportNoteDocx(title: string, doc: JSONContent, options: DocxOptions = {}): Promise<SharedFileResult> {
  const fileName = `${shareFileBaseName(title, 'Apunte')}.docx`;
  return deliverSharedBlob(await noteToDocxBlob(title, doc, options), fileName, DOCX_MIME);
}
