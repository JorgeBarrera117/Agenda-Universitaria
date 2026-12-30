import { useState } from 'react';
import { fitToText, linkShape, type LinkShape } from '../utils/diagramGeometry';
import { measureText } from '../utils/diagramImage';
import {
  DEFAULT_LOOK,
  addLink,
  addNode,
  duplicateNode,
  growFrom,
  removeItem,
  swapLink,
  updateLink,
  updateNode,
  type Diagram,
  type DiagramColor,
  type DiagramLink,
  type DiagramNode,
  type LinkLook,
  type Side,
} from '../utils/diagramModel';

const MAX_HISTORY = 80;

/** El diagrama abierto: sus cambios (con deshacer), lo que está elegido y lo que se hace con ello. */
export function useDiagramEditor(initial: Diagram) {
  const [history, setHistory] = useState({ past: [] as Diagram[], now: initial, future: [] as Diagram[] });
  /** Mientras se arrastra: lo que se ve, sin guardarlo todavía. */
  const [live, setLive] = useState<Diagram | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Objeto o línea cuyo texto se está escribiendo. */
  const [editingId, setEditingId] = useState<string | null>(null);
  /** «Unir»: el siguiente toque en un objeto lo une con el elegido. */
  const [joining, setJoining] = useState(false);
  // Una línea nueva sale como la última que se cambió
  const [look, setLook] = useState<LinkLook>(() => {
    const last = initial.links[initial.links.length - 1];
    return last ? lookOf(last) : DEFAULT_LOOK;
  });

  const diagram = live ?? history.now;
  const node = diagram.nodes.find((item) => item.id === selectedId) ?? null;
  const link = diagram.links.find((item) => item.id === selectedId) ?? null;

  const commit = (next: Diagram) => {
    setLive(null);
    const fitted = { ...next, nodes: next.nodes.map((item) => fitToText(item, measureText)) };
    setHistory(({ past, now }) => (JSON.stringify(now) === JSON.stringify(fitted) ? { past, now, future: [] } : { past: [...past, now].slice(-MAX_HISTORY), now: fitted, future: [] }));
  };
  const select = (id: string | null) => {
    setSelectedId(id);
    setEditingId(null);
    setJoining(false);
  };
  /** Guarda el cambio y elige lo que nació; devuelve el objeto nuevo para llevarlo a la vista. */
  const apply = (result: { diagram: Diagram; id: string } | null): DiagramNode | null => {
    if (!result) return null;
    commit(result.diagram);
    select(result.id);
    return result.diagram.nodes.find((item) => item.id === result.id) ?? null;
  };
  const travel = (from: 'past' | 'future') => {
    setLive(null);
    setEditingId(null);
    setHistory(({ past, now, future }) => {
      if (from === 'past') return past.length === 0 ? { past, now, future } : { past: past.slice(0, -1), now: past[past.length - 1], future: [now, ...future] };
      return future.length === 0 ? { past, now, future } : { past: [...past, now], now: future[0], future: future.slice(1) };
    });
  };

  return {
    diagram,
    node,
    link,
    selectedId,
    editingId,
    joining,
    look,
    hasChanges: history.past.length > 0,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => travel('past'),
    redo: () => travel('future'),
    setLive,
    commit,
    select,
    setEditingId,
    setJoining,
    add: (item: Omit<DiagramNode, 'id'>) => apply(addNode(diagram, item)),
    join: (from: string, to: string) => apply(addLink(diagram, from, to, look)),
    grow: (id: string, side: Side) => apply(growFrom(diagram, id, side, look)),
    /** Soltar una línea en un hueco: ahí nace un objeto igual, ya unido. */
    growTo: (id: string, x: number, y: number): DiagramNode | null => {
      const from = diagram.nodes.find((item) => item.id === id);
      if (!from) return null;
      const added = addNode(diagram, { ...from, x: x - from.w / 2, y: y - from.h / 2, text: '' });
      const linked = addLink(added.diagram, id, added.id, look);
      return apply(linked && { diagram: linked.diagram, id: added.id });
    },
    duplicate: () => node && void apply(duplicateNode(diagram, node.id)),
    remove: () => {
      if (!selectedId) return;
      commit(removeItem(diagram, selectedId));
      select(null);
    },
    swap: () => link && commit(swapLink(diagram, link.id)),
    changeNode: (change: Partial<Omit<DiagramNode, 'id'>>) => node && commit(updateNode(diagram, node.id, change)),
    changeLink: (change: Partial<LinkLook>) => {
      if (!link) return;
      setLook({ ...lookOf(link), ...change });
      commit(updateLink(diagram, link.id, change));
    },
    setColor: (color: DiagramColor) => {
      if (node) commit(updateNode(diagram, node.id, { color }));
      else if (link) {
        setLook({ ...lookOf(link), color });
        commit(updateLink(diagram, link.id, { color }));
      }
    },
    /** Lo escrito; con `next`, sigue en el objeto que se acaba de elegir. */
    saveText: (text: string) => {
      const id = editingId;
      setEditingId(null);
      if (!id) return;
      const clean = text.replace(/\s+$/, '');
      commit(diagram.nodes.some((item) => item.id === id) ? updateNode(diagram, id, { text: clean }) : updateLink(diagram, id, { text: clean }));
    },
  };
}

export type DiagramEditorState = ReturnType<typeof useDiagramEditor>;

function lookOf({ shape, start, end, style, width, color }: DiagramLink): LinkLook {
  return { shape, start, end, style, width, color };
}

/** Objeto invisible de 1 px: el puntero, mientras se tira de una línea. */
export function pointerNode(x: number, y: number): DiagramNode {
  return { id: '~', kind: 'box', x: x - 0.5, y: y - 0.5, w: 1, h: 1, text: '', color: 'tinta', size: 'm' };
}

/** La línea que se está tirando desde un objeto hasta otro o hasta el puntero. */
export function draftShape(look: LinkLook, from: DiagramNode, to: DiagramNode): LinkShape {
  return linkShape(look, from, to);
}
