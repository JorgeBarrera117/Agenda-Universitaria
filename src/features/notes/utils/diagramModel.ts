/**
 * Diagrama de un apunte: objetos con texto y las líneas o flechas que los unen. Una línea no guarda dónde
 * empieza y acaba, sino qué objetos une: por eso los sigue cuando se mueven. Se guarda en la imagen del
 * apunte (`data-diagram`) para poder abrirlo y cambiarlo. Sin DOM, con pruebas (`npm run test:apuntes`).
 */

export type NodeKind = 'box' | 'ellipse' | 'diamond' | 'note' | 'text';
export type LineShape = 'straight' | 'elbow' | 'curve';
export type LineHead = 'none' | 'arrow' | 'circle-open' | 'square-open' | 'diamond-open' | 'bar' | 'triangle' | 'circle' | 'square' | 'diamond';
export type LineStyle = 'solid' | 'dashed' | 'dotted';
export type TextScale = 's' | 'm' | 'l';

export interface DiagramNode {
  id: string;
  kind: NodeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color: DiagramColor;
  size: TextScale;
}

export interface LinkLook {
  shape: LineShape;
  start: LineHead;
  end: LineHead;
  style: LineStyle;
  width: number;
  color: DiagramColor;
}

export interface DiagramLink extends LinkLook {
  id: string;
  from: string;
  to: string;
  text: string;
}

export interface Diagram {
  nodes: DiagramNode[];
  links: DiagramLink[];
}

/** Colores del contenido (no del tema): el diagrama se ve igual en la app, en Word y en papel. */
export const DIAGRAM_COLORS = {
  tinta: { label: 'Tinta', fill: '#ffffff', stroke: '#334155' },
  gris: { label: 'Gris', fill: '#e8ebef', stroke: '#64748b' },
  amarillo: { label: 'Amarillo', fill: '#fdf0b4', stroke: '#a07c1a' },
  verde: { label: 'Verde', fill: '#d8ebdd', stroke: '#3c7656' },
  azul: { label: 'Azul', fill: '#d7e5f5', stroke: '#3569a6' },
  violeta: { label: 'Violeta', fill: '#e6dff2', stroke: '#765b9c' },
  terracota: { label: 'Terracota', fill: '#f5dcd6', stroke: '#9c5046' },
  ocre: { label: 'Ocre', fill: '#f4e3cb', stroke: '#a46b25' },
} as const;
export type DiagramColor = keyof typeof DIAGRAM_COLORS;

export const NODE_KINDS: Record<NodeKind, { label: string; w: number; h: number; color: DiagramColor }> = {
  box: { label: 'Cuadro', w: 160, h: 72, color: 'azul' },
  ellipse: { label: 'Óvalo', w: 160, h: 90, color: 'verde' },
  diamond: { label: 'Rombo', w: 170, h: 120, color: 'violeta' },
  note: { label: 'Nota', w: 150, h: 130, color: 'amarillo' },
  text: { label: 'Texto', w: 150, h: 40, color: 'tinta' },
};
export const LINE_SHAPES: Record<LineShape, string> = { straight: 'Recta', elbow: 'En ángulo', curve: 'Curva' };
export const LINE_STYLES: Record<LineStyle, string> = { solid: 'Continua', dashed: 'A rayas', dotted: 'De puntos' };
export const LINE_WIDTHS: Record<number, string> = { 2: 'Fina', 4: 'Media', 6: 'Gruesa' };
export const TEXT_SCALES: Record<TextScale, { label: string; px: number }> = { s: { label: 'Pequeña', px: 14 }, m: { label: 'Normal', px: 18 }, l: { label: 'Grande', px: 26 } };
/** Puntas, en el orden de Canva: sin punta, abiertas y rellenas. */
export const LINE_HEADS: Record<LineHead, string> = {
  none: 'Sin punta',
  arrow: 'Flecha',
  'circle-open': 'Círculo vacío',
  'square-open': 'Cuadrado vacío',
  'diamond-open': 'Rombo vacío',
  bar: 'Barra',
  triangle: 'Triángulo',
  circle: 'Círculo',
  square: 'Cuadrado',
  diamond: 'Rombo',
};

export const DEFAULT_LOOK: LinkLook = { shape: 'straight', start: 'none', end: 'triangle', style: 'solid', width: 2, color: 'tinta' };
export const EMPTY_DIAGRAM: Diagram = { nodes: [], links: [] };
export const MIN_NODE = { w: 48, h: 32 };
/** Un apunte no necesita más, y así una imagen pegada de fuera no puede bloquear la app. */
const MAX_ITEMS = 300;
const MAX_TEXT = 600;

const has = <T extends object>(table: T, key: unknown): key is keyof T => (typeof key === 'string' || typeof key === 'number') && Object.prototype.hasOwnProperty.call(table, key);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) < 100_000 ? value : null);
const textOf = (value: unknown): string => (typeof value === 'string' ? value.slice(0, MAX_TEXT) : '');

/** Lee el diagrama guardado. Lo que no se reconoce se descarta; null si no queda nada que abrir. */
export function parseDiagram(value: unknown): Diagram | null {
  if (typeof value !== 'string' || value === '') return null;
  let raw: unknown;
  try {
    raw = JSON.parse(value);
  } catch {
    return null;
  }
  if (!isRecord(raw) || !Array.isArray(raw.nodes)) return null;
  const nodes: DiagramNode[] = [];
  const ids = new Set<string>();
  for (const item of raw.nodes.slice(0, MAX_ITEMS) as unknown[]) {
    if (!isRecord(item) || typeof item.id !== 'string' || ids.has(item.id) || !has(NODE_KINDS, item.kind)) continue;
    const x = finite(item.x);
    const y = finite(item.y);
    if (x === null || y === null) continue;
    ids.add(item.id);
    nodes.push({
      id: item.id,
      kind: item.kind,
      x,
      y,
      w: Math.max(MIN_NODE.w, finite(item.w) ?? NODE_KINDS[item.kind].w),
      h: Math.max(MIN_NODE.h, finite(item.h) ?? NODE_KINDS[item.kind].h),
      text: textOf(item.text),
      color: has(DIAGRAM_COLORS, item.color) ? item.color : NODE_KINDS[item.kind].color,
      size: has(TEXT_SCALES, item.size) ? item.size : 'm',
    });
  }
  if (nodes.length === 0) return null;
  const links: DiagramLink[] = [];
  for (const item of (Array.isArray(raw.links) ? raw.links.slice(0, MAX_ITEMS) : []) as unknown[]) {
    if (!isRecord(item) || typeof item.id !== 'string' || ids.has(item.id)) continue;
    const { from, to } = item;
    if (typeof from !== 'string' || typeof to !== 'string' || from === to || !nodes.some((node) => node.id === from) || !nodes.some((node) => node.id === to)) continue;
    ids.add(item.id);
    links.push({
      id: item.id,
      from,
      to,
      text: textOf(item.text),
      shape: has(LINE_SHAPES, item.shape) ? item.shape : DEFAULT_LOOK.shape,
      start: has(LINE_HEADS, item.start) ? item.start : DEFAULT_LOOK.start,
      end: has(LINE_HEADS, item.end) ? item.end : DEFAULT_LOOK.end,
      style: has(LINE_STYLES, item.style) ? item.style : DEFAULT_LOOK.style,
      width: has(LINE_WIDTHS, item.width) ? Number(item.width) : DEFAULT_LOOK.width,
      color: has(DIAGRAM_COLORS, item.color) ? item.color : DEFAULT_LOOK.color,
    });
  }
  return { nodes, links };
}

/** Texto para el atributo del apunte. Sin «<» ni «>»: el saneado quita los atributos que los llevan («-->»). */
export function serializeDiagram(diagram: Diagram): string {
  const round = (node: DiagramNode) => ({ ...node, x: Math.round(node.x), y: Math.round(node.y), w: Math.round(node.w), h: Math.round(node.h) });
  return JSON.stringify({ nodes: diagram.nodes.map(round), links: diagram.links }).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

/** Descripción para el lector de pantalla y para el texto alternativo de la imagen. */
export function describeDiagram({ nodes, links }: Diagram): string {
  const name = (id: string) => {
    const node = nodes.find((item) => item.id === id);
    return node?.text.trim().replace(/\s+/g, ' ') || (node ? NODE_KINDS[node.kind].label.toLowerCase() : '');
  };
  const joined = links.map((link) => `${name(link.from)} → ${name(link.to)}${link.text.trim() ? ` (${link.text.trim()})` : ''}`);
  const alone = nodes.filter((node) => !links.some((link) => link.from === node.id || link.to === node.id)).map((node) => name(node.id));
  const text = `Diagrama: ${[...joined, ...alone].join('; ')}`;
  return text.length > 300 ? `${text.slice(0, 299)}…` : text;
}

/** Identificador corto que no está en uso. */
export function freshId(diagram: Diagram, prefix: 'n' | 'l'): string {
  const used = new Set([...diagram.nodes, ...diagram.links].map((item) => item.id));
  let index = used.size + 1;
  while (used.has(`${prefix}${index}`)) index++;
  return `${prefix}${index}`;
}

export function addNode(diagram: Diagram, node: Omit<DiagramNode, 'id'>): { diagram: Diagram; id: string } {
  const id = freshId(diagram, 'n');
  return { id, diagram: { ...diagram, nodes: [...diagram.nodes, { ...node, id }] } };
}

/** Une dos objetos. Si ya hay una línea en ese sentido, no pone otra encima: devuelve esa. */
export function addLink(diagram: Diagram, from: string, to: string, look: LinkLook): { diagram: Diagram; id: string } | null {
  if (from === to) return null;
  const same = diagram.links.find((link) => link.from === from && link.to === to);
  if (same) return { diagram, id: same.id };
  const id = freshId(diagram, 'l');
  return { id, diagram: { ...diagram, links: [...diagram.links, { ...look, id, from, to, text: '' }] } };
}

export function updateNode(diagram: Diagram, id: string, change: Partial<Omit<DiagramNode, 'id'>>): Diagram {
  return { ...diagram, nodes: diagram.nodes.map((node) => (node.id === id ? { ...node, ...change } : node)) };
}

export function updateLink(diagram: Diagram, id: string, change: Partial<Omit<DiagramLink, 'id'>>): Diagram {
  return { ...diagram, links: diagram.links.map((link) => (link.id === id ? { ...link, ...change } : link)) };
}

/** Cambia el sentido de la línea con lo que se ve en cada punta. */
export function swapLink(diagram: Diagram, id: string): Diagram {
  const link = diagram.links.find((item) => item.id === id);
  return link ? updateLink(diagram, id, { start: link.end, end: link.start }) : diagram;
}

/** Lleva una punta a otro objeto. */
export function reconnect(diagram: Diagram, id: string, end: 'from' | 'to', nodeId: string): Diagram {
  const link = diagram.links.find((item) => item.id === id);
  if (!link || link[end === 'from' ? 'to' : 'from'] === nodeId || !diagram.nodes.some((node) => node.id === nodeId)) return diagram;
  return updateLink(diagram, id, { [end]: nodeId });
}

/** Quita un objeto (y las líneas que llegaban a él) o una línea. */
export function removeItem(diagram: Diagram, id: string): Diagram {
  return {
    nodes: diagram.nodes.filter((node) => node.id !== id),
    links: diagram.links.filter((link) => link.id !== id && link.from !== id && link.to !== id),
  };
}

export function duplicateNode(diagram: Diagram, id: string): { diagram: Diagram; id: string } | null {
  const node = diagram.nodes.find((item) => item.id === id);
  return node ? addNode(diagram, { ...node, x: node.x + 24, y: node.y + 24 }) : null;
}

type Side = 'left' | 'right' | 'top' | 'bottom';
export const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left'];
export type { Side };

/** Un objeto igual al lado, ya unido: para seguir un esquema sin volver a la barra. */
export function growFrom(diagram: Diagram, id: string, side: Side, look: LinkLook, gap = 80): { diagram: Diagram; id: string } | null {
  const node = diagram.nodes.find((item) => item.id === id);
  if (!node) return null;
  const { x: stepX, y: stepY } = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 } }[side];
  let x = node.x + stepX * (node.w + gap);
  let y = node.y + stepY * (node.h + gap);
  // Si ahí ya hay algo, el siguiente va a su lado
  const busy = () => diagram.nodes.some((other) => x < other.x + other.w + 12 && x + node.w + 12 > other.x && y < other.y + other.h + 12 && y + node.h + 12 > other.y);
  for (let tries = 0; tries < 60 && busy(); tries++) {
    if (stepX !== 0) y += 24;
    else x += 24;
  }
  const added = addNode(diagram, { ...node, x, y, text: '' });
  const linked = addLink(added.diagram, id, added.id, look);
  return linked && { diagram: linked.diagram, id: added.id };
}

/** Para no empezar de cero. Los textos se cambian tocándolos. */
export const TEMPLATES: readonly { id: string; label: string; build: () => Diagram }[] = [
  {
    id: 'ideas',
    label: 'Mapa de ideas',
    build: () =>
      build(
        [
          ['ellipse', 220, 150, 'Tema'],
          ['box', 0, 0, 'Idea 1'],
          ['box', 440, 0, 'Idea 2'],
          ['box', 0, 318, 'Idea 3'],
          ['box', 440, 318, 'Idea 4'],
        ],
        [[0, 1], [0, 2], [0, 3], [0, 4]],
        { shape: 'curve', end: 'none' }
      ),
  },
  {
    id: 'process',
    label: 'Proceso',
    build: () =>
      build(
        [
          ['box', 0, 0, 'Primer paso'],
          ['box', 0, 142, 'Segundo paso'],
          ['box', 0, 284, 'Tercer paso'],
        ],
        [[0, 1], [1, 2]],
        {}
      ),
  },
  {
    id: 'decision',
    label: 'Decisión',
    build: () =>
      build(
        [
          ['ellipse', 165, 0, 'Inicio'],
          ['diamond', 160, 160, '¿Se cumple?'],
          ['box', 0, 370, 'Una cosa'],
          ['box', 330, 370, 'Otra cosa'],
        ],
        [[0, 1], [1, 2, 'Sí'], [1, 3, 'No']],
        { shape: 'elbow' }
      ),
  },
];

function build(nodes: [NodeKind, number, number, string][], links: [number, number, string?][], look: Partial<LinkLook>): Diagram {
  let diagram = EMPTY_DIAGRAM;
  for (const [kind, x, y, text] of nodes) {
    const { w, h, color } = NODE_KINDS[kind];
    diagram = addNode(diagram, { kind, x, y, w, h, color, text, size: 'm' }).diagram;
  }
  for (const [from, to, text] of links) {
    const added = addLink(diagram, diagram.nodes[from].id, diagram.nodes[to].id, { ...DEFAULT_LOOK, ...look });
    if (added) diagram = updateLink(added.diagram, added.id, { text: text ?? '' });
  }
  return diagram;
}
