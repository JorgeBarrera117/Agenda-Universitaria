import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { App } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import {
  InstallPermissionError,
  UPDATE_CHECK_EVENT,
  downloadUpdateInApp,
  getLastUpdateCheck,
  hasInstallPermission,
  installDownloadedUpdate,
  openInstallPermissionSettings,
  updateUrlFor,
  type UpdateInfo,
} from '../services/updateService';

export type InAppUpdateState =
  | { phase: 'idle' }
  | { phase: 'downloading'; version: string; percent: number | null }
  /** Descargada y verificada: espera a que el estudiante la instale. */
  | { phase: 'ready'; version: string }
  /** Descargada y verificada, pero Android aún no deja que la app instale. */
  | { phase: 'needs-permission'; version: string }
  /** Se abrió el instalador (si el usuario lo cierra, puede volver a abrirlo). */
  | { phase: 'installer-opened'; version: string }
  | { phase: 'error'; version: string; message: string };

const IDLE: InAppUpdateState = { phase: 'idle' };

/**
 * Una sola descarga para toda la app: vive fuera de React, así que sigue aunque se cierre el aviso o
 * se cambie de apartado, y el aviso, la campana y Ajustes muestran el mismo progreso.
 */
let state: InAppUpdateState = IDLE;
const listeners = new Set<() => void>();
let resumeHandle: PluginListenerHandle | null = null;

function setState(next: InAppUpdateState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function clearResumeListener(): void {
  void resumeHandle?.remove();
  resumeHandle = null;
}

const messageOf = (err: unknown, fallback: string): string => (err instanceof Error ? err.message : fallback);

/** Windows: el aviso del sistema, para quien siguió con otra cosa. Al tocarlo se abre la agenda. */
function notifyReady(version: string): void {
  void window.electronAPI
    ?.showNotification({
      title: 'Actualización lista para instalar',
      body: `Ya se descargó la versión ${version}. Ábrela desde la campana y toca «Instalar ahora».`,
    })
    .catch(() => undefined);
}

/** Descarga con progreso. No instala: eso cierra la agenda y lo decide el estudiante. */
async function start(info: UpdateInfo): Promise<void> {
  if (state.phase === 'downloading') return;
  const version = info.latestVersion;
  setState({ phase: 'downloading', version, percent: 0 });
  try {
    await downloadUpdateInApp(info, (percent) => setState({ phase: 'downloading', version, percent }));
  } catch (err) {
    setState({ phase: 'error', version, message: messageOf(err, 'No se pudo descargar la actualización.') });
    return;
  }
  setState({ phase: 'ready', version });
  notifyReady(version);
}

/** Abre el instalador de lo ya descargado (en Android, antes, el permiso si falta). */
async function install(): Promise<void> {
  if (state.phase === 'idle' || state.phase === 'downloading') return;
  const { version } = state;
  try {
    if (!(await hasInstallPermission())) {
      setState({ phase: 'needs-permission', version });
      return;
    }
    await installDownloadedUpdate();
    setState({ phase: 'installer-opened', version });
  } catch (err) {
    if (err instanceof InstallPermissionError) setState({ phase: 'needs-permission', version });
    else setState({ phase: 'error', version, message: messageOf(err, 'No se pudo abrir el instalador.') });
  }
}

/** Abre los ajustes de Android; al volver a la app se reintenta la instalación. */
async function grantPermission(): Promise<void> {
  if (state.phase === 'idle') return;
  const { version } = state;
  clearResumeListener();
  resumeHandle = await App.addListener('resume', () => {
    clearResumeListener();
    void install();
  });
  try {
    await openInstallPermissionSettings();
  } catch (err) {
    clearResumeListener();
    setState({ phase: 'error', version, message: messageOf(err, 'No se pudieron abrir los ajustes.') });
  }
}

/** Estado de la actualización dentro de la app y sus acciones, iguales en toda la interfaz. */
export function useInAppUpdate() {
  const current = useSyncExternalStore(subscribe, () => state);
  return { state: current, start, install, grantPermission };
}

/** La versión nueva que se puede descargar o abrir, o null. Se entera de cada comprobación. */
export function useAvailableUpdate(): UpdateInfo | null {
  const read = useCallback((): UpdateInfo | null => {
    const result = getLastUpdateCheck();
    return result?.status === 'available' && updateUrlFor(result.info) ? result.info : null;
  }, []);
  const [info, setInfo] = useState(read);
  useEffect(() => {
    const onChecked = () => setInfo((previous) => {
      const next = read();
      return next?.latestVersion === previous?.latestVersion ? previous : next;
    });
    onChecked();
    window.addEventListener(UPDATE_CHECK_EVENT, onChecked);
    return () => window.removeEventListener(UPDATE_CHECK_EVENT, onChecked);
  }, [read]);
  return info;
}
