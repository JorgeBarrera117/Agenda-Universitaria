import { useState, useEffect, useCallback } from 'react';
import { DEFAULT_SETTINGS, NEW_INSTALL_APPEARANCE, type AppSettings } from '../types';
import { isFreshInstall, SEEDED_SETTINGS_KEY } from '../services/freshInstall';

const SETTINGS_STORAGE_KEY = 'agenda_universitaria_settings';

/**
 * Ajustes guardados sobre los de fábrica. Migración única: 'weekly' era el valor de fábrica de la
 * vista del Horario, así que se pasa a 'auto' (Día en el celular, Semana en la PC). En la PC no
 * cambia nada; quien eligió 'daily' a mano lo conserva.
 */
function fromStored(stored: string): AppSettings {
  const parsed = JSON.parse(stored) as Partial<AppSettings>;
  const merged: AppSettings = { ...DEFAULT_SETTINGS, ...parsed };
  if (parsed.scheduleViewMigrated !== true) {
    merged.scheduleViewMigrated = true;
    if (parsed.defaultScheduleView === undefined || parsed.defaultScheduleView === 'weekly') {
      merged.defaultScheduleView = 'auto';
    }
  }
  return merged;
}

/**
 * Sin ajustes guardados: en una instalación nueva se guardan los de fábrica con el estilo «Papel y
 * tinta» (así se conservan aunque luego aparezcan las marcas de uso); en una anterior, los de
 * fábrica de siempre, sin guardar nada.
 */
function initialSettings(): AppSettings {
  if (!isFreshInstall()) return DEFAULT_SETTINGS;
  const seeded: AppSettings = { ...DEFAULT_SETTINGS, ...NEW_INSTALL_APPEARANCE };
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(seeded));
    localStorage.setItem(SEEDED_SETTINGS_KEY, '1');
  } catch {
    // Sin almacenamiento se usa en memoria; se vuelve a decidir en el próximo inicio
  }
  return seeded;
}

/** Ajustes guardados (o los iniciales), para quien los necesita fuera de un componente. */
export function readStoredSettings(): AppSettings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (stored) return fromStored(stored);
  } catch (e) {
    console.warn('Error reading settings from localStorage:', e);
  }
  return initialSettings();
}

/** Guarda los ajustes completos y avisa a toda la app (p. ej. al restaurar una copia completa). */
export function writeStoredSettings(next: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch (e) {
    console.error('Error saving settings to localStorage:', e);
  }
  window.dispatchEvent(new CustomEvent('agenda_settings_updated', { detail: next }));
}

interface StorageEstimateInfo {
  usedMB: number;
  quotaMB: number;
  percent: number;
}

/** Espacio usado y disponible según el navegador, o null si no lo dice. */
async function readStorageEstimate(): Promise<StorageEstimateInfo | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const estimate = await navigator.storage.estimate();
    const used = (estimate.usage || 0) / (1024 * 1024);
    const quota = (estimate.quota || 0) / (1024 * 1024);
    return {
      usedMB: Number(used.toFixed(2)),
      quotaMB: Number(quota.toFixed(0)),
      percent: quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0,
    };
  } catch (e) {
    console.warn('Could not estimate storage:', e);
    return null;
  }
}

export function useAppSettings() {
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (stored) {
        return fromStored(stored);
      }
    } catch (e) {
      console.warn('Error reading settings from localStorage:', e);
    }
    return initialSettings();
  });

  const [storageEstimate, setStorageEstimate] = useState<StorageEstimateInfo>({ usedMB: 0, quotaMB: 0, percent: 0 });

  // Guardar en localStorage ante cambios y notificar a todas las instancias.
  // Se guarda de inmediato, fuera de setSettings: si el componente que llama se desmonta en ese
  // mismo momento (p. ej. un modal que se cierra al terminar), React descarta su actualización
  // pendiente y el guardado se perdería. La base es lo guardado (fuente común a todas las
  // instancias); si localStorage no está disponible, el estado de esta instancia.
  const updateSettings = (partial: Partial<AppSettings>) => {
    let base: AppSettings = settings;
    try {
      const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (stored) base = fromStored(stored);
    } catch {
      // Sin acceso al almacenamiento: se usa el estado en memoria
    }
    const updated: AppSettings = { ...base, ...partial };
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error('Error saving settings to localStorage:', e);
    }
    setSettings(updated);
    window.dispatchEvent(new CustomEvent('agenda_settings_updated', { detail: updated }));
  };

  // Escuchar actualizaciones reactivas entre componentes y pestañas
  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<AppSettings>;
      if (customEvent.detail) {
        setSettings(customEvent.detail);
      } else {
        try {
          const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
          if (stored) {
            setSettings(fromStored(stored));
          }
        } catch (err) {
          console.warn('Error reading updated settings from localStorage:', err);
        }
      }
    };

    window.addEventListener('agenda_settings_updated', handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener('agenda_settings_updated', handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  // Uso real del almacenamiento (IndexedDB)
  const refreshStorageEstimate = useCallback(async () => {
    const estimate = await readStorageEstimate();
    if (estimate) setStorageEstimate(estimate);
  }, []);

  useEffect(() => {
    let active = true;
    void readStorageEstimate().then((estimate) => {
      if (active && estimate) setStorageEstimate(estimate);
    });
    return () => {
      active = false;
    };
  }, []);

  return {
    settings,
    updateSettings,
    storageEstimate,
    refreshStorageEstimate,
  };
}
