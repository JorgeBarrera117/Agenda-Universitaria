import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { diagramBounds, nodeAt, snapToOthers, type Guide, type Point, type Rect } from '../utils/diagramGeometry';
import { measureText } from '../utils/diagramImage';
import { MIN_NODE, reconnect, updateNode, type Diagram, type DiagramNode, type Side } from '../utils/diagramModel';
import { capturePointer } from '../utils/blockDrag';
import type { DiagramEditorState } from './useDiagramEditor';

export type Corner = 'nw' | 'ne' | 'sw' | 'se';
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;
/** Píxeles de pantalla que separan un toque de un arrastre. */
const DRAG_START = { mouse: 4, touch: 8 };
const SNAP_PX = 6;

interface View {
  /** Punto del diagrama en la esquina de arriba a la izquierda. */
  x: number;
  y: number;
  zoom: number;
}

type Gesture =
  | { type: 'pan'; view: View }
  | { type: 'node'; node: DiagramNode; wasSelected: boolean }
  | { type: 'link'; id: string; wasSelected: boolean }
  | { type: 'resize'; node: DiagramNode; corner: Corner }
  | { type: 'connect'; node: DiagramNode; side: Side }
  | { type: 'reconnect'; id: string; end: 'from' | 'to' };

/** Una línea a medio tirar. */
export interface Pull {
  /** Objeto fijo del que sale. */
  from: string;
  /** Al recolocar una punta: cuál se mueve. */
  moving?: { id: string; end: 'from' | 'to' };
  point: Point;
  /** Objeto que la recibiría al soltar. */
  target: string | null;
}

const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
const zoomed = (view: View, zoom: number, x: number, y: number): View => {
  const next = clampZoom(zoom);
  // El punto bajo el dedo o el mouse no se mueve
  return { zoom: next, x: view.x + x / view.zoom - x / next, y: view.y + y / view.zoom - y / next };
};

/**
 * El lienzo: qué parte se ve y qué hace cada gesto. Con un dedo o el mouse se mueve lo que se toca (o la
 * vista, en un hueco); con dos dedos o Ctrl + rueda se acerca. Tocar otra vez lo elegido abre su texto.
 */
export function useDiagramStage(editor: DiagramEditorState) {
  const { diagram } = editor;
  const stageRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [view, setView] = useState<View>({ x: 0, y: 0, zoom: 1 });
  const [guides, setGuides] = useState<Guide[]>([]);
  const [pull, setPull] = useState<Pull | null>(null);
  const gesture = useRef<{ kind: Gesture; pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const fingers = useRef(new Map<number, Point>());
  const pinch = useRef<{ distance: number; view: View; center: Point } | null>(null);
  const framed = useRef(false);

  const fit = useCallback((target: Diagram, width: number, height: number) => {
    if (target.nodes.length === 0) {
      setView({ x: -width / 2, y: -height / 2, zoom: 1 });
      return;
    }
    const bounds = diagramBounds(target, measureText, 32);
    const zoom = clampZoom(Math.min(1.25, width / bounds.w, height / bounds.h));
    setView({ zoom, x: bounds.x + bounds.w / 2 - width / 2 / zoom, y: bounds.y + bounds.h / 2 - height / 2 / zoom });
  }, []);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const read = () => setSize({ width: stage.clientWidth, height: stage.clientHeight });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // La primera vez que se sabe cuánto mide, se encuadra lo que hay
  useLayoutEffect(() => {
    if (framed.current || size.width === 0) return;
    framed.current = true;
    fit(diagram, size.width, size.height);
  }, [size, diagram, fit]);

  /** Lleva a la vista un objeto que el teclado o el borde de la pantalla taparían. */
  const reveal = useCallback(
    (rect: Rect, margin = 24) => {
      setView((current) => {
        const wide = size.width / current.zoom;
        const tall = size.height / current.zoom;
        const gap = margin / current.zoom;
        const along = (start: number, visible: number, from: number, length: number) => {
          if (length + gap * 2 > visible || from - gap < start) return from - gap;
          return from + length + gap > start + visible ? from + length + gap - visible : start;
        };
        const x = along(current.x, wide, rect.x, rect.w);
        const y = along(current.y, tall, rect.y, rect.h);
        return x === current.x && y === current.y ? current : { ...current, x, y };
      });
    },
    [size]
  );

  const local = (event: { clientX: number; clientY: number }): Point => {
    const rect = stageRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };
  const toWorld = (point: Point): Point => ({ x: view.x + point.x / view.zoom, y: view.y + point.y / view.zoom });

  // La rueda necesita un oyente no pasivo para que la página no se desplace ni se acerque
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = stage.getBoundingClientRect();
      const unit = event.deltaMode === 1 ? 16 : 1;
      setView((current) =>
        event.ctrlKey || event.metaKey
          ? zoomed(current, current.zoom * Math.exp(-event.deltaY * unit * 0.0025), event.clientX - rect.left, event.clientY - rect.top)
          : { ...current, x: current.x + (event.shiftKey ? event.deltaY : event.deltaX) * (unit / current.zoom), y: current.y + (event.shiftKey ? 0 : event.deltaY) * (unit / current.zoom) }
      );
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  const stopGesture = () => {
    gesture.current = null;
    setPull(null);
    setGuides([]);
  };
  const cancelGesture = () => {
    stopGesture();
    editor.setLive(null);
  };

  /** Qué se tocó, según el `data-hit` del dibujo («node:n1», «corner:se», «side:top»…). */
  const gestureFor = (target: EventTarget): Gesture => {
    const hit = target instanceof Element ? target.closest<SVGElement>('[data-hit]')?.dataset.hit : undefined;
    const [type, value] = hit?.split(':') ?? [];
    const { node, link } = editor;
    if (type === 'corner' && node) return { type: 'resize', node, corner: value as Corner };
    if (type === 'side' && node) return { type: 'connect', node, side: value as Side };
    if (type === 'end' && link) return { type: 'reconnect', id: link.id, end: value as 'from' | 'to' };
    if (type === 'node') {
      const touched = diagram.nodes.find((item) => item.id === value);
      if (touched) return { type: 'node', node: touched, wasSelected: node?.id === value };
    }
    if (type === 'link') return { type: 'link', id: value, wasSelected: link?.id === value };
    return { type: 'pan', view };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage || (event.pointerType === 'mouse' && event.button !== 0)) return;
    // Escribiendo, el primer toque fuera solo guarda el texto (lo hace el cuadro al perder el foco)
    if (event.target instanceof HTMLTextAreaElement) return;
    if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
    capturePointer(stage, event.pointerId);
    const point = local(event);
    fingers.current.set(event.pointerId, point);
    if (fingers.current.size === 2) {
      cancelGesture();
      const [a, b] = [...fingers.current.values()];
      pinch.current = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), view, center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      return;
    }
    if (fingers.current.size > 2) return;
    gesture.current = { kind: gestureFor(event.target), pointerId: event.pointerId, x: point.x, y: point.y, moved: false };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const point = local(event);
    if (fingers.current.has(event.pointerId)) fingers.current.set(event.pointerId, point);
    if (pinch.current && fingers.current.size >= 2) {
      const [a, b] = [...fingers.current.values()];
      const { view: start, distance, center } = pinch.current;
      const scaled = zoomed(start, (start.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / distance, center.x, center.y);
      setView({ ...scaled, x: scaled.x - ((a.x + b.x) / 2 - center.x) / scaled.zoom, y: scaled.y - ((a.y + b.y) / 2 - center.y) / scaled.zoom });
      return;
    }
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.moved) {
      if (Math.hypot(point.x - current.x, point.y - current.y) < (event.pointerType === 'mouse' ? DRAG_START.mouse : DRAG_START.touch)) return;
      current.moved = true;
    }
    const dx = (point.x - current.x) / view.zoom;
    const dy = (point.y - current.y) / view.zoom;
    const { kind } = current;
    switch (kind.type) {
      case 'pan':
        setView({ ...kind.view, x: kind.view.x - dx, y: kind.view.y - dy });
        break;
      case 'node': {
        if (!kind.wasSelected) {
          editor.select(kind.node.id);
          kind.wasSelected = true;
        }
        const wanted = { ...kind.node, x: kind.node.x + dx, y: kind.node.y + dy };
        const snap = event.altKey ? { x: wanted.x, y: wanted.y, guides: [] } : snapToOthers(wanted, diagram.nodes.filter((item) => item.id !== kind.node.id), SNAP_PX / view.zoom);
        setGuides(snap.guides);
        editor.setLive(updateNode(diagram, kind.node.id, { x: snap.x, y: snap.y }));
        break;
      }
      case 'resize': {
        const { node, corner } = kind;
        const w = Math.max(MIN_NODE.w, node.w + (corner.endsWith('e') ? dx : -dx));
        const h = Math.max(MIN_NODE.h, node.h + (corner.startsWith('s') ? dy : -dy));
        editor.setLive(updateNode(diagram, node.id, { w, h, x: corner.endsWith('e') ? node.x : node.x + node.w - w, y: corner.startsWith('s') ? node.y : node.y + node.h - h }));
        break;
      }
      case 'connect':
      case 'reconnect': {
        const at = toWorld(point);
        const link = kind.type === 'reconnect' ? diagram.links.find((item) => item.id === kind.id) : undefined;
        const from = kind.type === 'connect' ? kind.node.id : link?.[kind.end === 'from' ? 'to' : 'from'];
        if (!from) break;
        const over = nodeAt(diagram, at, 10 / view.zoom);
        setPull({ from, point: at, target: over && over.id !== from ? over.id : null, moving: kind.type === 'reconnect' ? { id: kind.id, end: kind.end } : undefined });
        break;
      }
      case 'link':
        break;
    }
  };

  /** Un objeto nuevo, con sitio para los puntos de alrededor. */
  const show = (created: DiagramNode | null) => created && reveal(created, 48);

  const tap = (kind: Gesture) => {
    if (kind.type === 'node') {
      if (editor.joining && editor.node) {
        if (kind.node.id !== editor.node.id) editor.join(editor.node.id, kind.node.id);
        else editor.setJoining(false);
      } else if (kind.wasSelected) editor.setEditingId(kind.node.id);
      else editor.select(kind.node.id);
    } else if (kind.type === 'link') {
      if (kind.wasSelected) editor.setEditingId(kind.id);
      else editor.select(kind.id);
    } else if (kind.type === 'connect') show(editor.grow(kind.node.id, kind.side));
    else if (kind.type === 'pan') editor.select(null);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    fingers.current.delete(event.pointerId);
    if (pinch.current) {
      if (fingers.current.size === 0) pinch.current = null;
      return;
    }
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const { kind, moved } = current;
    const pulled = pull;
    stopGesture();
    if (event.type === 'pointercancel') {
      editor.setLive(null);
      return;
    }
    if (!moved) {
      tap(kind);
      return;
    }
    if (kind.type === 'node' || kind.type === 'resize') editor.commit(diagram);
    else if (kind.type === 'connect' && pulled) {
      if (pulled.target) editor.join(kind.node.id, pulled.target);
      else show(editor.growTo(kind.node.id, pulled.point.x, pulled.point.y));
    } else if (kind.type === 'reconnect' && pulled?.target) editor.commit(reconnect(diagram, kind.id, kind.end, pulled.target));
  };

  return {
    stageRef,
    size,
    view,
    guides,
    pull,
    cancelGesture,
    /** Hay un arrastre en marcha (Esc lo anula en vez de cerrar). */
    isDragging: () => gesture.current?.moved === true,
    reveal,
    fitAll: () => fit(diagram, size.width, size.height),
    /** Encuadra un diagrama recién puesto (una plantilla). */
    fitTo: (next: Diagram) => fit(next, size.width, size.height),
    zoomBy: (factor: number) => setView((current) => zoomed(current, current.zoom * factor, size.width / 2, size.height / 2)),
    /** Centro de lo que se ve: ahí nace un objeto nuevo. */
    center: (): Point => ({ x: view.x + size.width / 2 / view.zoom, y: view.y + size.height / 2 / view.zoom }),
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}

export type DiagramStage = ReturnType<typeof useDiagramStage>;
