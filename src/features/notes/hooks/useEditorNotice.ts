import { useCallback, useEffect, useState } from 'react';

/** Aviso breve en el pie de la barra del editor: se quita solo a los 4 segundos. */
export function useEditorNotice() {
  // Id distinto en cada aviso para reiniciar el temporizador
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const showNotice = useCallback((text: string) => setNotice((prev) => ({ id: (prev?.id ?? 0) + 1, text })), []);

  return { notice, showNotice };
}
