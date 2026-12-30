import { DIAGRAM_COLORS, TEXT_SCALES, type Diagram, type DiagramLink, type DiagramNode, type LineHead, type LinkLook, type NodeKind } from './diagramModel.ts';

/**
 * Dónde va cada cosa de un diagrama. Las piezas (`Piece`) son trazos de SVG y renglones de texto: la
 * pantalla las pinta con SVG y la imagen del apunte con canvas, así las dos salen iguales.
 */

export interface Point {
  x: number;
  y: number;
}
export interface Rect extends Point {
  w: number;
  h: number;
}
export type Measure = (text: string, px: number) => number;
export type Piece =
  | { type: 'path'; d: string; fill?: string; stroke?: string; width?: number; dash?: readonly number[] }
  | { type: 'text'; x: number; y: number; text: string; px: number; color: string };

export const PAPER = '#ffffff';
const TEXT_COLOR = '#1f2937';
const LINE_HEIGHT = 1.3;
const LABEL_PX = 15;
/** Separación entre dos líneas que unen los mismos objetos. */
const PARALLEL_GAP = 24;

const n = (value: number) => Math.round(value * 100) / 100;
const at = (point: Point) => `${n(point.x)} ${n(point.y)}`;
const move = (point: Point, direction: Point, distance: number): Point => ({ x: point.x + direction.x * distance, y: point.y + direction.y * distance });
export const centerOf = (rect: Rect): Point => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });

/** ¿El punto (desde el centro) cae dentro de la figura? */
function isInside(kind: NodeKind, dx: number, dy: number, halfW: number, halfH: number): boolean {
  if (kind === 'ellipse') return (dx / halfW) ** 2 + (dy / halfH) ** 2 <= 1;
  if (kind === 'diamond') return Math.abs(dx) / halfW + Math.abs(dy) / halfH <= 1;
  return Math.abs(dx) <= halfW && Math.abs(dy) <= halfH;
}

/** Desde dentro de la figura hacia una dirección: dónde está su borde. */
function borderPoint(node: DiagramNode, from: Point, direction: Point): Point {
  const center = centerOf(node);
  let inside = 0;
  let outside = node.w + node.h;
  for (let step = 0; step < 24; step++) {
    const middle = (inside + outside) / 2;
    const point = move(from, direction, middle);
    if (isInside(node.kind, point.x - center.x, point.y - center.y, node.w / 2, node.h / 2)) inside = middle;
    else outside = middle;
  }
  return move(from, direction, inside);
}

export interface LinkEnd {
  /** Donde la línea toca el objeto. */
  point: Point;
  /** Hacia dónde apunta la punta (hacia el objeto). */
  direction: Point;
}
export interface LinkShape {
  start: LinkEnd;
  end: LinkEnd;
  d: string;
  middle: Point;
  /** Puntos de la línea, para saber cuánto ocupa. */
  outline: Point[];
}

const headLength = (width: number) => 7 + width * 2.5;

/** Lo que se recorta la línea para no asomar por la punta. */
function retraction(head: LineHead, width: number): number {
  const size = headLength(width);
  if (head === 'none') return 0;
  if (head === 'arrow') return width * 0.7;
  if (head === 'bar') return width / 2;
  if (head === 'triangle') return size * 0.8;
  if (head === 'diamond' || head === 'diamond-open') return size * 1.1;
  return size * 0.8;
}

/** Los dos extremos de la línea según su tipo: la recta va de centro a centro; las otras, de lado a lado. */
function linkEnds(a: DiagramNode, b: DiagramNode, shape: LinkLook['shape'], offset: number): { start: LinkEnd; end: LinkEnd; axis: 'x' | 'y' } {
  const from = centerOf(a);
  const to = centerOf(b);
  const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w));
  const gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
  const axis = gapX >= gapY ? 'x' : 'y';
  if (shape === 'straight') {
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const direction = distance < 1 ? { x: 0, y: 1 } : { x: (to.x - from.x) / distance, y: (to.y - from.y) / distance };
    const back = { x: -direction.x, y: -direction.y };
    // De lado respecto a la línea, siempre hacia el mismo aunque vaya en sentido contrario
    const sideways = a.id < b.id ? { x: -direction.y, y: direction.x } : { x: direction.y, y: -direction.x };
    return {
      axis,
      start: { point: borderPoint(a, move(from, sideways, offset), direction), direction: back },
      end: { point: borderPoint(b, move(to, sideways, offset), back), direction },
    };
  }
  const forward = axis === 'x' ? { x: Math.sign(to.x - from.x) || 1, y: 0 } : { x: 0, y: Math.sign(to.y - from.y) || 1 };
  const back = { x: -forward.x, y: -forward.y };
  const sideways = axis === 'x' ? { x: 0, y: 1 } : { x: 1, y: 0 };
  return {
    axis,
    start: { point: borderPoint(a, move(from, sideways, offset), forward), direction: back },
    end: { point: borderPoint(b, move(to, sideways, offset), back), direction: forward },
  };
}

export function linkShape(link: LinkLook, a: DiagramNode, b: DiagramNode, offset = 0): LinkShape {
  const { start, end, axis } = linkEnds(a, b, link.shape, offset);
  const s = move(start.point, start.direction, -retraction(link.start, link.width));
  const e = move(end.point, end.direction, -retraction(link.end, link.width));
  const base = { start, end };
  if (link.shape === 'curve') {
    const reach = Math.min(160, Math.max(24, Math.hypot(e.x - s.x, e.y - s.y) * 0.5));
    const c1 = move(s, start.direction, -reach);
    const c2 = move(e, end.direction, -reach);
    const pointAt = (t: number): Point => {
      const u = 1 - t;
      const mix = (key: 'x' | 'y') => u ** 3 * s[key] + 3 * u * u * t * c1[key] + 3 * u * t * t * c2[key] + t ** 3 * e[key];
      return { x: mix('x'), y: mix('y') };
    };
    return { ...base, d: `M${at(s)}C${at(c1)} ${at(c2)} ${at(e)}`, middle: pointAt(0.5), outline: Array.from({ length: 13 }, (_, index) => pointAt(index / 12)) };
  }
  if (link.shape === 'elbow') {
    const middle = { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 };
    const k1 = axis === 'x' ? { x: middle.x, y: s.y } : { x: s.x, y: middle.y };
    const k2 = axis === 'x' ? { x: middle.x, y: e.y } : { x: e.x, y: middle.y };
    const shift = axis === 'x' ? e.y - s.y : e.x - s.x;
    const run = axis === 'x' ? middle.x - s.x : middle.y - s.y;
    if (Math.abs(shift) < 1) return { ...base, d: `M${at(s)}L${at(e)}`, middle, outline: [s, e] };
    // Esquinas redondeadas, sin pasarse de lo que mide cada tramo
    const round = Math.min(10, Math.abs(shift) / 2, Math.abs(run));
    const alongRun = axis === 'x' ? { x: Math.sign(run), y: 0 } : { x: 0, y: Math.sign(run) };
    const alongShift = axis === 'x' ? { x: 0, y: Math.sign(shift) } : { x: Math.sign(shift), y: 0 };
    const d = `M${at(s)}L${at(move(k1, alongRun, -round))}Q${at(k1)} ${at(move(k1, alongShift, round))}L${at(move(k2, alongShift, -round))}Q${at(k2)} ${at(move(k2, alongRun, round))}L${at(e)}`;
    return { ...base, d, middle, outline: [s, k1, k2, e] };
  }
  return { ...base, d: `M${at(s)}L${at(e)}`, middle: { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 }, outline: [s, e] };
}

/** Cuánto se aparta cada línea para que dos que unen los mismos objetos no se tapen. */
export function linkOffset(diagram: Diagram, link: DiagramLink): number {
  const pair = diagram.links.filter((other) => (other.from === link.from && other.to === link.to) || (other.from === link.to && other.to === link.from));
  return pair.length < 2 ? 0 : (pair.indexOf(link) - (pair.length - 1) / 2) * PARALLEL_GAP;
}

export function shapeOfLink(diagram: Diagram, link: DiagramLink): LinkShape | null {
  const a = diagram.nodes.find((node) => node.id === link.from);
  const b = diagram.nodes.find((node) => node.id === link.to);
  return a && b ? linkShape(link, a, b, linkOffset(diagram, link)) : null;
}

/** La punta de una línea, con la forma de las de Canva. */
export function headPiece(head: LineHead, { point, direction }: LinkEnd, width: number, color: string): Piece | null {
  if (head === 'none') return null;
  const size = headLength(width);
  const side = { x: -direction.y, y: direction.x };
  const spot = (back: number, sideways: number): Point => move(move(point, direction, -back), side, sideways);
  const line = Math.max(2, width * 0.75);
  if (head === 'arrow') {
    return { type: 'path', d: `M${at(spot(size, size * 0.6))}L${at(spot(width * 0.7, 0))}L${at(spot(size, -size * 0.6))}`, stroke: color, width };
  }
  if (head === 'bar') return { type: 'path', d: `M${at(spot(width / 2, size * 0.6))}L${at(spot(width / 2, -size * 0.6))}`, stroke: color, width };
  if (head === 'triangle') return { type: 'path', d: `M${at(spot(0, 0))}L${at(spot(size, size * 0.5))}L${at(spot(size, -size * 0.5))}Z`, fill: color };
  const isOpen = head.endsWith('-open');
  // Una punta vacía lleva su borde por dentro: así mide lo mismo que la rellena
  const inset = isOpen ? line / 2 : 0;
  const paint = isOpen ? { fill: PAPER, stroke: color, width: line } : { fill: color };
  if (head === 'circle' || head === 'circle-open') {
    const radius = size * 0.4 - inset;
    const left = spot(size * 0.4 + radius, 0);
    const right = spot(size * 0.4 - radius, 0);
    return { type: 'path', d: `M${at(left)}A${n(radius)} ${n(radius)} 0 1 1 ${at(right)}A${n(radius)} ${n(radius)} 0 1 1 ${at(left)}Z`, ...paint };
  }
  if (head === 'square' || head === 'square-open') {
    const half = size * 0.4 - inset;
    const corners = [spot(inset, half), spot(inset, -half), spot(size * 0.8 - inset, -half), spot(size * 0.8 - inset, half)];
    return { type: 'path', d: `M${corners.map(at).join('L')}Z`, ...paint };
  }
  const corners = [spot(inset, 0), spot(size * 0.55, size * 0.42), spot(size * 1.1 - inset, 0), spot(size * 0.55, -size * 0.42)];
  return { type: 'path', d: `M${corners.map(at).join('L')}Z`, ...paint };
}

/** Parte un texto en renglones que caben en `width`. Una palabra más larga que el renglón se corta. */
export function wrapText(text: string, width: number, px: number, measure: Measure): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const joined = line ? `${line} ${word}` : word;
      if (measure(joined, px) <= width) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const letter of word) {
        if (line && measure(line + letter, px) > width) {
          lines.push(line);
          line = '';
        }
        line += letter;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Parte de la figura que puede llevar texto sin salirse de su borde. */
const TEXT_AREA: Record<NodeKind, { w: number; h: number; padding: number }> = {
  box: { w: 1, h: 1, padding: 10 },
  note: { w: 1, h: 1, padding: 12 },
  text: { w: 1, h: 1, padding: 4 },
  ellipse: { w: 0.74, h: 0.7, padding: 4 },
  diamond: { w: 0.6, h: 0.5, padding: 2 },
};

export function textWidth(node: DiagramNode): number {
  const area = TEXT_AREA[node.kind];
  return Math.max(16, node.w * area.w - area.padding * 2);
}

/** El alto que necesita el objeto para que su texto quepa. */
export function neededHeight(node: DiagramNode, measure: Measure): number {
  if (!node.text.trim()) return 0;
  const { px } = TEXT_SCALES[node.size];
  const area = TEXT_AREA[node.kind];
  const lines = wrapText(node.text, textWidth(node), px, measure).length;
  return Math.ceil((lines * px * LINE_HEIGHT + area.padding * 2) / area.h);
}

export function fitToText(node: DiagramNode, measure: Measure): DiagramNode {
  const h = Math.max(node.h, neededHeight(node, measure));
  return h === node.h ? node : { ...node, h };
}

function outlineOf({ kind, x, y, w, h }: DiagramNode): string {
  if (kind === 'ellipse') return `M${n(x)} ${n(y + h / 2)}A${n(w / 2)} ${n(h / 2)} 0 1 1 ${n(x + w)} ${n(y + h / 2)}A${n(w / 2)} ${n(h / 2)} 0 1 1 ${n(x)} ${n(y + h / 2)}Z`;
  if (kind === 'diamond') return `M${n(x + w / 2)} ${n(y)}L${n(x + w)} ${n(y + h / 2)}L${n(x + w / 2)} ${n(y + h)}L${n(x)} ${n(y + h / 2)}Z`;
  if (kind === 'note') return `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h - 18)}L${n(x + w - 18)} ${n(y + h)}H${n(x)}Z`;
  const r = Math.min(10, w / 2, h / 2);
  return `M${n(x + r)} ${n(y)}H${n(x + w - r)}Q${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + r)}V${n(y + h - r)}Q${n(x + w)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)}H${n(x + r)}Q${n(x)} ${n(y + h)} ${n(x)} ${n(y + h - r)}V${n(y + r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}Z`;
}

export function nodePieces(node: DiagramNode, measure: Measure): Piece[] {
  const { fill, stroke } = DIAGRAM_COLORS[node.color];
  const pieces: Piece[] = [];
  if (node.kind === 'note') {
    // Nota adhesiva: sin borde y con una esquina doblada
    const paper = node.color === 'tinta' ? '#f1f3f5' : fill;
    const { x, y, w, h } = node;
    pieces.push({ type: 'path', d: outlineOf(node), fill: paper }, { type: 'path', d: `M${n(x + w)} ${n(y + h - 18)}H${n(x + w - 18)}V${n(y + h)}Z`, fill: `${stroke}59` });
  } else if (node.kind !== 'text') pieces.push({ type: 'path', d: outlineOf(node), fill, stroke, width: 2 });
  if (!node.text.trim()) return pieces;
  const { px } = TEXT_SCALES[node.size];
  const lines = wrapText(node.text, textWidth(node), px, measure);
  const center = centerOf(node);
  const step = px * LINE_HEIGHT;
  const color = node.kind === 'text' && node.color !== 'tinta' ? stroke : TEXT_COLOR;
  lines.forEach((text, index) => {
    if (text) pieces.push({ type: 'text', x: n(center.x), y: n(center.y + (index - (lines.length - 1) / 2) * step), text, px, color });
  });
  return pieces;
}

const DASHES = { solid: undefined, dashed: [3.5, 2.5], dotted: [0.01, 2.2] } as const;

export function linkPieces(link: LinkLook, shape: LinkShape): Piece[] {
  const { stroke } = DIAGRAM_COLORS[link.color];
  const pieces: Piece[] = [{ type: 'path', d: shape.d, stroke, width: link.width, dash: DASHES[link.style]?.map((part) => part * Math.max(3, link.width)) }];
  const start = headPiece(link.start, shape.start, link.width, stroke);
  const end = headPiece(link.end, shape.end, link.width, stroke);
  if (start) pieces.push(start);
  if (end) pieces.push(end);
  return pieces;
}

/** El texto de una línea, sobre un papelito que la tapa por detrás. */
export function labelPieces(text: string, shape: LinkShape, measure: Measure): Piece[] {
  if (!text.trim()) return [];
  const { x, y, w, h } = labelRect(text, shape, measure);
  const lines = wrapText(text.trim(), LABEL_WIDTH, LABEL_PX, measure);
  return [
    { type: 'path', d: `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z`, fill: PAPER },
    ...lines.map((line, index): Piece => ({ type: 'text', x: n(shape.middle.x), y: n(shape.middle.y + (index - (lines.length - 1) / 2) * LABEL_PX * LINE_HEIGHT), text: line, px: LABEL_PX, color: TEXT_COLOR })),
  ];
}

const LABEL_WIDTH = 160;

/** Lo que ocupa el texto de una línea: la tapa por detrás para que se lea. */
export function labelRect(text: string, shape: LinkShape, measure: Measure): Rect {
  const lines = wrapText(text.trim(), LABEL_WIDTH, LABEL_PX, measure);
  const w = Math.max(...lines.map((line) => measure(line, LABEL_PX))) + 10;
  const h = lines.length * LABEL_PX * LINE_HEIGHT + 4;
  return { x: shape.middle.x - w / 2, y: shape.middle.y - h / 2, w, h };
}

/** Todo el diagrama, de atrás hacia delante: líneas, objetos y los textos de las líneas (siempre se leen). */
export function diagramPieces(diagram: Diagram, measure: Measure): Piece[] {
  const links = diagram.links.flatMap((link) => {
    const shape = shapeOfLink(diagram, link);
    return shape ? [{ link, shape }] : [];
  });
  return [
    ...links.flatMap(({ link, shape }) => linkPieces(link, shape)),
    ...diagram.nodes.flatMap((node) => nodePieces(node, measure)),
    ...links.flatMap(({ link, shape }) => labelPieces(link.text, shape, measure)),
  ];
}

/** El recuadro que ocupa el diagrama, con un margen para las puntas y los trazos gruesos. */
export function diagramBounds(diagram: Diagram, measure: Measure, margin = 20): Rect {
  const rects: Rect[] = diagram.nodes.map(({ x, y, w, h }) => ({ x, y, w, h }));
  for (const link of diagram.links) {
    const shape = shapeOfLink(diagram, link);
    if (!shape) continue;
    rects.push(...shape.outline.map((point) => ({ ...point, w: 0, h: 0 })));
    if (link.text.trim()) rects.push(labelRect(link.text, shape, measure));
  }
  if (rects.length === 0) return { x: 0, y: 0, w: 1, h: 1 };
  const left = Math.min(...rects.map((rect) => rect.x)) - margin;
  const top = Math.min(...rects.map((rect) => rect.y)) - margin;
  const right = Math.max(...rects.map((rect) => rect.x + rect.w)) + margin;
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.h)) + margin;
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** El objeto que está bajo un punto (el de más arriba), con un margen para el dedo. */
export function nodeAt(diagram: Diagram, point: Point, slack = 0): DiagramNode | null {
  for (let index = diagram.nodes.length - 1; index >= 0; index--) {
    const node = diagram.nodes[index];
    const center = centerOf(node);
    if (isInside(node.kind, point.x - center.x, point.y - center.y, node.w / 2 + slack, node.h / 2 + slack)) return node;
  }
  return null;
}

export interface Guide {
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
}

/** Al mover un objeto, lo alinea con los demás (bordes y centros) y dice qué guía enseñar. */
export function snapToOthers(rect: Rect, others: readonly Rect[], tolerance: number): { x: number; y: number; guides: Guide[] } {
  const guides: Guide[] = [];
  const align = (axis: 'x' | 'y'): number => {
    const size = axis === 'x' ? 'w' : 'h';
    const cross = axis === 'x' ? 'y' : 'x';
    const crossSize = axis === 'x' ? 'h' : 'w';
    let best: { shift: number; at: number; other: Rect } | null = null;
    for (const other of others) {
      // Centro con centro primero: es lo que deja las flechas rectas
      for (const [mine, theirs] of [[0.5, 0.5], [0, 0], [1, 1], [0, 1], [1, 0]]) {
        const target = other[axis] + other[size] * theirs;
        const shift = target - (rect[axis] + rect[size] * mine);
        if (Math.abs(shift) <= tolerance && (!best || Math.abs(shift) < Math.abs(best.shift) - 0.01)) best = { shift, at: target, other };
      }
    }
    if (!best) return rect[axis];
    guides.push({
      axis,
      at: best.at,
      from: Math.min(rect[cross], best.other[cross]),
      to: Math.max(rect[cross] + rect[crossSize], best.other[cross] + best.other[crossSize]),
    });
    return rect[axis] + best.shift;
  };
  return { x: align('x'), y: align('y'), guides };
}
