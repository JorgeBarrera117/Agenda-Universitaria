import { useEffect, useRef, useState } from 'react';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { MediaKind } from '../utils/editorMedia';

/** Foto o nota de voz que espera su sitio nuevo. */
export interface MovingMedia {
  node: PMNode;
  kind: MediaKind;
}

/** Modo «Mover»: el bloque elegido espera a que se toque su sitio nuevo en el texto. */
export function useMoveMode() {
  const [moving, setMoving] = useState<MovingMedia | null>(null);
  // Copia para handleClick de ProseMirror, que se configura una sola vez al crear el editor
  const movingRef = useRef<MovingMedia | null>(null);
  useEffect(() => {
    movingRef.current = moving;
  }, [moving]);

  // Escape cancela el modo «Mover»
  useEffect(() => {
    if (!moving) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoving(null);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [moving]);

  return { moving, setMoving, movingRef };
}
