import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize, Minus, Plus, Redo2, Undo2, X } from 'lucide-react';
import { Button } from '../../../../shared/components/atoms';
import { BACK_PRIORITY, useBackButton } from '../../../../shared/hooks/useBackButton';
import { useMediaQuery } from '../../../../shared/hooks/useMediaQuery';
import { useDiagramEditor } from '../../hooks/useDiagramEditor';
import { useDiagramStage } from '../../hooks/useDiagramStage';
import { useKeyboardInset } from '../../hooks/useEditorViewport';
import { drawDiagram, type DiagramImage } from '../../utils/diagramImage';
import { EMPTY_DIAGRAM, NODE_KINDS, TEMPLATES, updateNode, type Diagram, type NodeKind } from '../../utils/diagramModel';
import { DiagramBar } from './DiagramBar';
import { DiagramCanvas } from './DiagramCanvas';

interface DiagramEditorProps {
  /** El diagrama del apunte que se está cambiando; null para uno nuevo. */
  saved: Diagram | null;
  onClose: () => void;
  onSave: (image: DiagramImage) => void;
}

const FOCUSABLE = 'button:not([disabled]), textarea, [tabindex="0"]';

/**
 * Editor de diagramas a pantalla completa: objetos con texto unidos con líneas y flechas, como en Canva.
 * Las líneas siguen a los objetos al moverlos. Al terminar queda en el apunte como una imagen que se puede
 * volver a abrir (el diagrama viaja en ella).
 */
export const DiagramEditor: React.FC<DiagramEditorProps> = ({ saved, onClose, onSave }) => {
  const editor = useDiagramEditor(saved ?? EMPTY_DIAGRAM);
  const stage = useDiagramStage(editor);
  const { diagram, node, selectedId, editingId, joining } = editor;
  const isNarrow = !useMediaQuery('(min-width: 900px)');
  const keyboardInset = useKeyboardInset();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const isEmpty = diagram.nodes.length === 0;

  // El foco entra al abrir (si no, las teclas irían al apunte) y vuelve al cerrar
  useEffect(() => {
    const before = document.activeElement;
    dialogRef.current?.focus();
    return () => {
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);

  // Al cerrar el cuadro de texto o quitar el botón pulsado, el foco se pierde y las teclas dejarían de llegar
  useEffect(() => {
    if (document.activeElement === document.body) dialogRef.current?.focus({ preventScroll: true });
  }, [editingId, selectedId, joining, confirmDiscard]);

  /** Atrás o Escape: primero cierra lo último que se abrió. */
  const stepBack = () => {
    if (stage.isDragging()) stage.cancelGesture();
    else if (confirmDiscard) setConfirmDiscard(false);
    // Atrás en Android con el texto abierto lo guarda, como al tocar fuera (Escape sí lo descarta: DiagramCanvas)
    else if (editingId && document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
    else if (editingId) editor.setEditingId(null);
    else if (joining) editor.setJoining(false);
    else if (selectedId) editor.select(null);
    else if (editor.hasChanges) setConfirmDiscard(true);
    else onClose();
  };
  useBackButton(() => {
    stepBack();
    return true;
  }, BACK_PRIORITY.MODAL);

  const add = (kind: NodeKind) => {
    const { w, h, color } = NODE_KINDS[kind];
    const center = stage.center();
    let x = Math.round(center.x - w / 2);
    let y = Math.round(center.y - h / 2);
    // En cascada: uno nuevo nunca queda justo encima de otro
    while (diagram.nodes.some((item) => Math.abs(item.x - x) < 12 && Math.abs(item.y - y) < 12)) {
      x += 24;
      y += 24;
    }
    editor.add({ kind, x, y, w, h, color, text: '', size: 'm' });
  };
  const start = (template: Diagram) => {
    editor.commit(template);
    stage.fitTo(template);
  };
  const save = () => {
    const image = drawDiagram(diagram);
    if (image) onSave(image);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    // Nada de lo que se teclea aquí es para el apunte
    event.stopPropagation();
    const { key } = event;
    const withCtrl = event.ctrlKey || event.metaKey;
    const act = (run: () => void) => {
      event.preventDefault();
      run();
    };
    if (key === 'Escape') act(stepBack);
    else if (key === 'Tab') {
      const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter((item) => item.getClientRects().length > 0);
      const edge = event.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || (event.shiftKey && document.activeElement === dialogRef.current)) act(() => items[event.shiftKey ? items.length - 1 : 0]?.focus());
    } else if (withCtrl && key.toLowerCase() === 'z') act(event.shiftKey ? editor.redo : editor.undo);
    else if (withCtrl && key.toLowerCase() === 'y') act(editor.redo);
    else if (withCtrl && key.toLowerCase() === 'd') act(() => editor.duplicate());
    else if (withCtrl && key === 'Enter') act(() => !isEmpty && save());
    else if (key === 'Delete' || key === 'Backspace') act(editor.remove);
    else if (node && key.startsWith('Arrow')) {
      const step = event.shiftKey ? 20 : 4;
      const shift = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[key];
      if (shift) act(() => editor.commit(updateNode(diagram, node.id, { x: node.x + shift[0], y: node.y + shift[1] })));
    } else if (selectedId && key === 'F2') act(() => editor.setEditingId(selectedId));
    // Con un objeto elegido, escribir va a su texto (la letra pulsada entra en el cuadro que se abre)
    else if (selectedId && key.length === 1 && key !== ' ' && !withCtrl && !event.altKey) editor.setEditingId(selectedId);
  };

  const round = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container-high)] disabled:opacity-40';

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Diagrama"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      data-no-swipe="true"
      className="fixed inset-0 z-[70] flex flex-col bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] outline-none"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
        paddingBottom: keyboardInset || 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <header className="flex shrink-0 items-center gap-1 border-b border-[var(--color-md-outline-variant)] px-2 py-1.5">
        <button type="button" onClick={() => (editor.hasChanges ? setConfirmDiscard(true) : onClose())} aria-label="Cerrar sin guardar" title="Cerrar sin guardar" className={round}>
          <X className="h-6 w-6" aria-hidden="true" />
        </button>
        <h2 className="mr-auto truncate px-1 text-base font-bold">Diagrama</h2>
        <button type="button" onClick={editor.undo} disabled={!editor.canUndo} aria-label="Deshacer" title="Deshacer (Ctrl+Z)" className={round}>
          <Undo2 className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" onClick={editor.redo} disabled={!editor.canRedo} aria-label="Rehacer" title="Rehacer (Ctrl+Y)" className={round}>
          <Redo2 className="h-5 w-5" aria-hidden="true" />
        </button>
        <Button onClick={save} disabled={isEmpty}>
          {saved ? 'Guardar' : 'Insertar'}
        </Button>
      </header>

      {confirmDiscard && (
        <div role="alert" className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-b border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] px-4 py-2">
          <span className="mr-auto text-sm font-semibold">¿Salir sin guardar el diagrama?</span>
          <Button variant="outline" onClick={onClose}>
            Salir
          </Button>
          <Button onClick={() => setConfirmDiscard(false)}>Seguir</Button>
        </div>
      )}

      <DiagramCanvas editor={editor} stage={stage}>
        {isEmpty && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
            <div className="pointer-events-auto w-full max-w-sm rounded-3xl bg-[var(--color-md-surface-container)] p-4 text-center shadow-[0_8px_24px_rgba(0,0,0,0.18)]" onPointerDown={(event) => event.stopPropagation()}>
              <p className="text-sm font-semibold">Añade un objeto con los botones de abajo o empieza con uno hecho:</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {TEMPLATES.map(({ id, label, build }) => (
                  <Button key={id} variant="outline" onClick={() => start(build())}>
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        )}
        <div
          hidden={Boolean(editingId)} // taparía el texto que se escribe sobre el teclado
          className="absolute bottom-3 right-3 flex items-center rounded-full bg-[var(--color-md-surface-container)] shadow-[0_2px_10px_rgba(0,0,0,0.2)]"
          role="group"
          aria-label="Acercar o alejar"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button type="button" onClick={() => stage.zoomBy(1 / 1.25)} aria-label="Alejar" title="Alejar" className={round}>
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="w-11 text-center text-xs font-bold tabular-nums">{Math.round(stage.view.zoom * 100)} %</span>
          <button type="button" onClick={() => stage.zoomBy(1.25)} aria-label="Acercar" title="Acercar" className={round}>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={stage.fitAll} aria-label="Ver todo el diagrama" title="Ver todo el diagrama" className={round}>
            <Maximize className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </DiagramCanvas>

      <footer className="shrink-0 border-t border-[var(--color-md-outline-variant)]">
        <DiagramBar editor={editor} onAdd={add} isNarrow={isNarrow} />
      </footer>
    </div>,
    document.body
  );
};
