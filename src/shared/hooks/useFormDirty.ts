import { useState } from 'react';

/**
 * ¿Cambió algo desde que se abrió el formulario? Compara los valores actuales con los del primer
 * render (serializados). Sirve para preguntar «¿Salir sin guardar?» solo cuando hay algo que perder.
 * Los valores deben ser serializables (textos, números, listas, objetos simples).
 */
export function useFormDirty(values: unknown): boolean {
  const current = JSON.stringify(values);
  const [initial] = useState(current);
  return current !== initial;
}
