import { useMemo, useSyncExternalStore } from 'react';

function createObjectUrlStore(blob: Blob) {
  let url: string | null = null;
  return {
    subscribe: (notify: () => void) => {
      const created = URL.createObjectURL(blob);
      url = created;
      notify();
      return () => {
        URL.revokeObjectURL(created);
        url = null;
      };
    },
    getSnapshot: () => url,
  };
}

/**
 * URL en memoria de un Blob mientras el componente está en pantalla: se crea al montarse y se libera al
 * desmontarse o al cambiar de Blob. Es null hasta que existe.
 */
export function useObjectUrl(blob: Blob): string | null {
  const store = useMemo(() => createObjectUrlStore(blob), [blob]);
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
