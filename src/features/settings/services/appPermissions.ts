import { Capacitor, type PermissionState } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { WidgetBridge, type MediaPermissionAlias } from '../../../shared/plugins/widgetBridge';
import { LocalRoom } from '../../../shared/plugins/localRoom';
import { getAndroidChannel } from '../../../shared/services/updateService';
import { SEEDED_SETTINGS_KEY } from './freshInstall';

/**
 * Permisos que usa la agenda, en un solo lugar: la ventana del primer inicio y Ajustes → Permisos.
 *
 * - Android: diálogos del sistema (LocalNotifications, WidgetBridge con alias de cámara y micrófono,
 *   LocalRoom para los dispositivos cercanos) y pantallas de ajustes cuando ya no se puede preguntar.
 * - Web: APIs del navegador (Notification, getUserMedia, Permissions API).
 * - Windows (Electron): las notificaciones pasan por el diálogo propio de electron/main.cjs; cámara
 *   y micrófono los concede la app sola.
 */
export type AppPermissionId = 'notifications' | 'microphone' | 'camera' | 'nearby' | 'installUpdates';

/**
 * - granted: activado.
 * - prompt: se puede pedir con el diálogo del sistema o del navegador.
 * - denied: Android ya no pregunta (se negó antes): hay que ir a los ajustes del sistema.
 * - blocked: el navegador lo bloqueó: se activa desde el candado de la barra de direcciones.
 * - missing: el equipo no tiene esa pieza (p. ej. una PC sin cámara).
 * - unsupported: no aplica en esta plataforma (no se muestra).
 */
export type AppPermissionStatus = 'granted' | 'prompt' | 'denied' | 'blocked' | 'missing' | 'unsupported';

export interface AppPermissionInfo {
  id: AppPermissionId;
  title: string;
  description: string;
  /** Recomendado: la app lo usa a diario. Opcional: solo para una función concreta. */
  recommended: boolean;
}

export const APP_PERMISSIONS: readonly AppPermissionInfo[] = [
  {
    id: 'notifications',
    title: 'Notificaciones',
    description: 'Avisos antes de cada clase, de tus tareas y exámenes, y del modo estudio.',
    recommended: true,
  },
  {
    id: 'microphone',
    title: 'Micrófono',
    description: 'Para grabar notas de voz en tus apuntes.',
    recommended: false,
  },
  {
    id: 'camera',
    title: 'Cámara',
    description: 'Para fotografiar la pizarra y escanear el código QR al pasar tus datos a otro equipo.',
    recommended: false,
  },
  {
    id: 'nearby',
    title: 'Dispositivos cercanos',
    description: 'Para la Sala Local sin wifi (Bluetooth). Android pide también la ubicación para encontrar salas; la agenda no la guarda ni la envía.',
    recommended: false,
  },
  {
    id: 'installUpdates',
    title: 'Instalar actualizaciones',
    description: 'Para instalar las versiones nuevas desde Ajustes → Acerca de la agenda.',
    recommended: false,
  },
];

const isAndroid = (): boolean => Capacitor.getPlatform() === 'android';
const isElectron = (): boolean => typeof window !== 'undefined' && Boolean(window.electronAPI);

function fromNative(state: PermissionState | undefined): AppPermissionStatus {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  return 'prompt';
}

/* ---------------------------------- Notificaciones ---------------------------------- */

function webNotificationStatus(): AppPermissionStatus {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'default') return 'prompt';
  // En Windows la app responde «denied» mientras no se acepte su diálogo: siempre se puede volver a pedir
  return isElectron() ? 'prompt' : 'blocked';
}

async function checkNotifications(): Promise<AppPermissionStatus> {
  if (isAndroid()) return fromNative((await LocalNotifications.checkPermissions()).display);
  return webNotificationStatus();
}

async function requestNotifications(): Promise<AppPermissionStatus> {
  if (isAndroid()) return fromNative((await LocalNotifications.requestPermissions()).display);
  if (typeof Notification === 'undefined') return 'unsupported';
  await Notification.requestPermission();
  return webNotificationStatus();
}

/* -------------------------------- Micrófono y cámara -------------------------------- */

const MEDIA_CONSTRAINTS: Record<MediaPermissionAlias, MediaStreamConstraints> = {
  microphone: { audio: true },
  camera: { video: true },
};

async function checkMedia(alias: MediaPermissionAlias): Promise<AppPermissionStatus> {
  if (isAndroid()) return fromNative((await WidgetBridge.checkPermissions())[alias]);
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  try {
    const result = await navigator.permissions.query({ name: alias as PermissionName });
    if (result.state === 'granted') return 'granted';
    if (result.state === 'denied') return 'blocked';
  } catch {
    // El navegador no sabe consultar este permiso: se puede pedir igual
  }
  return 'prompt';
}

async function requestMedia(alias: MediaPermissionAlias): Promise<AppPermissionStatus> {
  if (isAndroid()) return fromNative((await WidgetBridge.requestPermissions({ permissions: [alias] }))[alias]);
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  try {
    // Abrir y cerrar al momento: solo interesa que el navegador recuerde el permiso
    const stream = await navigator.mediaDevices.getUserMedia(MEDIA_CONSTRAINTS[alias]);
    stream.getTracks().forEach((track) => track.stop());
    return 'granted';
  } catch (err) {
    if (err instanceof DOMException && (err.name === 'NotFoundError' || err.name === 'OverconstrainedError')) return 'missing';
    const status = await checkMedia(alias);
    // Se negó sin que el navegador lo marque como bloqueado (p. ej. cerró el aviso): se puede reintentar
    return status === 'granted' ? 'granted' : status;
  }
}

/* --------------------------- Dispositivos cercanos (Android) --------------------------- */

async function checkNearby(): Promise<AppPermissionStatus> {
  if (!isAndroid() || !Capacitor.isPluginAvailable('LocalRoom')) return 'unsupported';
  const status = await LocalRoom.nearbyStatus();
  if (!status.available) return 'unsupported';
  return fromNative(status.discoveryPermission);
}

async function requestNearby(): Promise<AppPermissionStatus> {
  // «Buscar salas» pide lo mismo que anunciarlas y además la ubicación: así sirve para las dos
  return fromNative((await LocalRoom.requestNearbyPermissions({ purpose: 'guest' })).permission);
}

/* ------------------------ Instalar actualizaciones (Android, GitHub) ------------------------ */

async function checkInstallUpdates(): Promise<AppPermissionStatus> {
  if (!isAndroid() || (await getAndroidChannel()) !== 'github') return 'unsupported';
  const { allowed } = await WidgetBridge.canInstallPackages();
  return allowed ? 'granted' : 'prompt';
}

/* ------------------------------------- Comunes ------------------------------------- */

/** Estado actual de un permiso. Si algo falla al consultar, se trata como «se puede pedir». */
export async function checkAppPermission(id: AppPermissionId): Promise<AppPermissionStatus> {
  try {
    switch (id) {
      case 'notifications':
        return await checkNotifications();
      case 'microphone':
      case 'camera':
        return await checkMedia(id);
      case 'nearby':
        return await checkNearby();
      case 'installUpdates':
        return await checkInstallUpdates();
    }
  } catch (err) {
    console.warn(`Permiso ${id}:`, err);
    return id === 'nearby' || id === 'installUpdates' ? 'unsupported' : 'prompt';
  }
}

/**
 * Pide un permiso con el diálogo del sistema o del navegador. «Instalar actualizaciones» no tiene
 * diálogo: abre su pantalla de ajustes y el estado se vuelve a leer al regresar a la app.
 */
export async function requestAppPermission(id: AppPermissionId): Promise<AppPermissionStatus> {
  try {
    switch (id) {
      case 'notifications':
        return await requestNotifications();
      case 'microphone':
      case 'camera':
        return await requestMedia(id);
      case 'nearby':
        return await requestNearby();
      case 'installUpdates':
        await WidgetBridge.openInstallPermissionSettings();
        return 'prompt';
    }
  } catch (err) {
    console.warn(`Pedir el permiso ${id}:`, err);
    return checkAppPermission(id);
  }
}

/** Android: la ficha de la app en los ajustes del sistema, para un permiso que ya no se puede pedir. */
export async function openAppPermissionSettings(id: AppPermissionId): Promise<void> {
  if (id === 'installUpdates') await WidgetBridge.openInstallPermissionSettings();
  else await WidgetBridge.openAppSettings();
}

/* ------------------------------- Ventana del primer inicio ------------------------------- */

const INTRO_KEY = 'agenda_permissions_intro_v1';
/** Claves que solo existen si la agenda ya se usó en este dispositivo (instalaciones anteriores). */
const EARLIER_USE_KEYS = ['agenda_last_seen_version', 'agenda_universitaria_settings', 'agenda_desktop_notification_asked'];

/**
 * ¿Toca mostrar la ventana de permisos? Solo en la primera instalación: quien ya usaba la agenda
 * los tiene en Ajustes → Permisos (la marca se guarda para no volver a preguntar).
 */
export function shouldOfferPermissionsIntro(): boolean {
  try {
    if (localStorage.getItem(INTRO_KEY)) return false;
    // Los ajustes sembrados por la primera instalación (freshInstall.ts) no son uso anterior
    const seeded = localStorage.getItem(SEEDED_SETTINGS_KEY) !== null;
    const earlierUse = EARLIER_USE_KEYS.some(
      (key) => localStorage.getItem(key) !== null && !(seeded && key === 'agenda_universitaria_settings')
    );
    if (earlierUse) {
      localStorage.setItem(INTRO_KEY, 'existing-install');
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function markPermissionsIntroDone(): void {
  try {
    localStorage.setItem(INTRO_KEY, 'done');
  } catch {
    // Sin almacenamiento la ventana podría repetirse; no es grave
  }
}
