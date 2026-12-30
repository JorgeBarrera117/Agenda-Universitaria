import { useEffect, useRef } from 'react';

/**
 * Qué crea `Ctrl + N` en lo que se está viendo. Lo registra el botón de crear de cada apartado
 * (DraggableFAB), que solo está montado mientras su lista se ve: con un formulario, una ficha o Ajustes
 * abiertos no hay nada registrado y el atajo no hace nada.
 */
const stack: { run: () => void }[] = [];

export function useCreateAction(onCreate: () => void): void {
  const latest = useRef(onCreate);
  useEffect(() => {
    latest.current = onCreate;
  }, [onCreate]);
  useEffect(() => {
    const entry = { run: () => latest.current() };
    stack.push(entry);
    return () => {
      stack.splice(stack.indexOf(entry), 1);
    };
  }, []);
}

/** Crea en el apartado visible. Devuelve false si ahora no se puede. */
export function runCreateAction(): boolean {
  const current = stack.at(-1);
  if (!current) return false;
  current.run();
  return true;
}
