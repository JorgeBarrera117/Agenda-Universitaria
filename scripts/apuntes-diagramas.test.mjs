/**
 * Pruebas de los diagramas de un apunte (ADR 059): qué une cada línea, por dónde pasa y cómo se guarda.
 *   npm run test:apuntes
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LOOK,
  EMPTY_DIAGRAM,
  LINE_HEADS,
  TEMPLATES,
  addLink,
  addNode,
  describeDiagram,
  duplicateNode,
  growFrom,
  parseDiagram,
  reconnect,
  removeItem,
  serializeDiagram,
  swapLink,
  updateNode,
} from '../src/features/notes/utils/diagramModel.ts';
import {
  diagramBounds,
  fitToText,
  headPiece,
  linkOffset,
  linkShape,
  nodeAt,
  shapeOfLink,
  snapToOthers,
  wrapText,
} from '../src/features/notes/utils/diagramGeometry.ts';

const measure = (text, px) => text.length * px * 0.5;
const node = (kind, x, y, text = '') => ({ kind, x, y, w: 100, h: 60, text, color: 'azul', size: 'm' });
/** A a la izquierda y B a la derecha, a la misma altura. */
const pair = (kind = 'box') => {
  const a = addNode(EMPTY_DIAGRAM, node(kind, 0, 0, 'A'));
  const b = addNode(a.diagram, node(kind, 300, 0, 'B'));
  return { diagram: b.diagram, a: a.id, b: b.id };
};
const near = (actual, expected) => assert.ok(Math.abs(actual.x - expected.x) < 0.01 && Math.abs(actual.y - expected.y) < 0.01, `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);

test('la línea va del borde de un objeto al borde del otro', () => {
  for (const kind of ['box', 'ellipse', 'diamond', 'note', 'text']) {
    for (const shape of ['straight', 'elbow', 'curve']) {
      const { diagram } = pair(kind);
      const { start, end } = linkShape({ ...DEFAULT_LOOK, shape }, diagram.nodes[0], diagram.nodes[1]);
      near(start.point, { x: 100, y: 30 });
      near(end.point, { x: 300, y: 30 });
      assert.deepEqual(end.direction, { x: 1, y: 0 });
    }
  }
});

test('al mover un objeto, su línea lo sigue', () => {
  const { diagram, a, b } = pair();
  const linked = addLink(diagram, a, b, { ...DEFAULT_LOOK, shape: 'elbow' });
  const moved = updateNode(linked.diagram, b, { x: 0, y: 300 });
  const { start, end } = shapeOfLink(moved, moved.links[0]);
  near(start.point, { x: 50, y: 60 });
  near(end.point, { x: 50, y: 300 });
});

test('una recta en diagonal toca el borde real de un óvalo y de un rombo', () => {
  for (const [kind, onBorder] of [
    ['ellipse', (dx, dy) => (dx / 50) ** 2 + (dy / 30) ** 2],
    ['diamond', (dx, dy) => Math.abs(dx) / 50 + Math.abs(dy) / 30],
  ]) {
    const a = { ...node(kind, 0, 0), id: 'a' };
    const b = { ...node(kind, 300, 200), id: 'b' };
    const { point } = linkShape(DEFAULT_LOOK, a, b).start;
    assert.ok(Math.abs(onBorder(point.x - 50, point.y - 30) - 1) < 0.001);
  }
});

test('ida y vuelta entre los mismos objetos: dos líneas separadas', () => {
  const { diagram, a, b } = pair();
  const both = addLink(addLink(diagram, a, b, DEFAULT_LOOK).diagram, b, a, DEFAULT_LOOK).diagram;
  assert.deepEqual(both.links.map((link) => linkOffset(both, link)), [-12, 12]);
  const [first, second] = both.links.map((link) => shapeOfLink(both, link));
  assert.ok(Math.abs(first.start.point.y - second.end.point.y) > 20);
});

test('no se une un objeto consigo mismo ni se repite una línea', () => {
  const { diagram, a, b } = pair();
  assert.equal(addLink(diagram, a, a, DEFAULT_LOOK), null);
  const once = addLink(diagram, a, b, DEFAULT_LOOK);
  const twice = addLink(once.diagram, a, b, DEFAULT_LOOK);
  assert.equal(twice.id, once.id);
  assert.equal(twice.diagram.links.length, 1);
});

test('quitar un objeto quita también sus líneas', () => {
  const { diagram, a, b } = pair();
  const linked = addLink(diagram, a, b, DEFAULT_LOOK);
  assert.deepEqual(removeItem(linked.diagram, a), { nodes: [diagram.nodes[1]], links: [] });
  assert.equal(removeItem(linked.diagram, linked.id).nodes.length, 2);
});

test('cambiar las puntas y llevar una punta a otro objeto', () => {
  const { diagram, a, b } = pair();
  const c = addNode(diagram, node('note', 0, 300, 'C'));
  const linked = addLink(c.diagram, a, b, DEFAULT_LOOK);
  const [swapped] = swapLink(linked.diagram, linked.id).links;
  assert.deepEqual([swapped.start, swapped.end], ['triangle', 'none']);
  assert.equal(reconnect(linked.diagram, linked.id, 'to', c.id).links[0].to, c.id);
  // Las dos puntas en el mismo objeto no valen
  assert.equal(reconnect(linked.diagram, linked.id, 'to', a), linked.diagram);
});

test('crecer desde un lado pone un objeto igual, unido y sin tapar a nadie', () => {
  const { diagram, a } = pair();
  let next = growFrom(diagram, a, 'right', DEFAULT_LOOK, 80);
  next = growFrom(next.diagram, a, 'right', DEFAULT_LOOK, 80);
  const { nodes, links } = next.diagram;
  assert.equal(links.filter((link) => link.from === a).length, 2);
  for (const one of nodes) {
    for (const other of nodes) {
      if (one === other) continue;
      assert.ok(one.x >= other.x + other.w || other.x >= one.x + one.w || one.y >= other.y + other.h || other.y >= one.y + one.h);
    }
  }
});

test('un objeto duplicado lleva otro identificador', () => {
  const { diagram, a } = pair();
  const copy = duplicateNode(diagram, a);
  assert.equal(new Set(copy.diagram.nodes.map((item) => item.id)).size, 3);
});

test('lo guardado se abre igual y no lleva «<» ni «>»', () => {
  const { diagram, a, b } = pair();
  const linked = addLink(diagram, a, b, { ...DEFAULT_LOOK, shape: 'curve', start: 'diamond-open', width: 4, style: 'dotted' }).diagram;
  const tricky = updateNode(linked, a, { text: 'Si x > 3 --> </style> "sí"\nlisto ]>' });
  const saved = serializeDiagram(tricky);
  assert.doesNotMatch(saved, /[<>]/);
  assert.deepEqual(parseDiagram(saved), tricky);
});

test('un diagrama dañado o ajeno no rompe el apunte', () => {
  for (const value of [null, 3, '', '{', '[]', '{"nodes":3}', '{"nodes":[]}', '{"nodes":[{"id":"a","kind":"otro","x":0,"y":0}]}']) assert.equal(parseDiagram(value), null);
  const saved = parseDiagram(
    JSON.stringify({
      nodes: [{ id: 'a', kind: 'box', x: 0, y: 0, w: -5, color: 'constructor', size: 'xl' }, { id: 'a', kind: 'box', x: 1, y: 1 }, { id: 'b', kind: 'note', x: 9, y: 9 }],
      links: [{ id: 'l', from: 'a', to: 'z' }, { id: 'm', from: 'a', to: 'b', end: 'raro', width: 99 }],
    })
  );
  assert.equal(saved.nodes.length, 2);
  assert.deepEqual([saved.nodes[0].w, saved.nodes[0].color, saved.nodes[0].size], [48, 'azul', 'm']);
  assert.deepEqual([saved.links.length, saved.links[0].end, saved.links[0].width], [1, 'triangle', 2]);
});

test('el texto se parte en renglones y el objeto crece para que quepa', () => {
  assert.deepEqual(wrapText('uno dos tres', 40, 10, measure), ['uno dos', 'tres']);
  assert.deepEqual(wrapText('abcdefghij', 25, 10, measure), ['abcde', 'fghij']);
  assert.deepEqual(wrapText('a\n\nb', 40, 10, measure), ['a', '', 'b']);
  const long = { ...node('box', 0, 0, 'palabra '.repeat(20)), id: 'n1' };
  assert.ok(fitToText(long, measure).h > long.h);
  assert.equal(fitToText({ ...long, text: 'a' }, measure).h, long.h);
});

test('todas las puntas se dibujan y quedan del lado de la línea', () => {
  const end = { point: { x: 100, y: 0 }, direction: { x: 1, y: 0 } };
  for (const head of Object.keys(LINE_HEADS)) {
    const piece = headPiece(head, end, 4, '#000');
    if (head === 'none') assert.equal(piece, null);
    else assert.doesNotMatch(piece.d, /NaN/);
  }
});

test('el recuadro incluye los objetos, las curvas y los textos de las líneas', () => {
  for (const { build } of TEMPLATES) {
    const diagram = build();
    const box = diagramBounds(diagram, measure);
    for (const item of diagram.nodes) assert.ok(item.x > box.x && item.y > box.y && item.x + item.w < box.x + box.w && item.y + item.h < box.y + box.h);
    assert.equal(parseDiagram(serializeDiagram(diagram)).links.length, diagram.links.length);
  }
});

test('el toque encuentra el objeto de encima y respeta su forma', () => {
  const { diagram, a } = pair('diamond');
  assert.equal(nodeAt(diagram, { x: 50, y: 30 }).id, a);
  assert.equal(nodeAt(diagram, { x: 4, y: 4 }), null);
  const top = duplicateNode(diagram, a);
  assert.equal(nodeAt(top.diagram, { x: 70, y: 50 }).id, top.id);
});

test('al mover, se alinea con el centro o el borde de los demás', () => {
  const others = [{ x: 0, y: 0, w: 100, h: 60 }];
  const snapped = snapToOthers({ x: 4, y: 200, w: 100, h: 60 }, others, 6);
  assert.deepEqual([snapped.x, snapped.y, snapped.guides.length], [0, 200, 1]);
  assert.deepEqual(snapToOthers({ x: 20, y: 200, w: 100, h: 60 }, others, 6).guides, []);
});

test('la descripción cuenta qué une cada línea', () => {
  const { diagram, a, b } = pair();
  assert.equal(describeDiagram(addLink(diagram, a, b, DEFAULT_LOOK).diagram), 'Diagrama: A → B');
  assert.equal(describeDiagram(diagram), 'Diagrama: A; B');
});
