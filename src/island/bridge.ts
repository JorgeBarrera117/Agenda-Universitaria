/**
 * Puente entre la isla del editor y la app nativa (ADR 024).
 *
 * - Isla → nativa: `window.agendaBridge.postMessage(texto JSON)`. El objeto lo inyecta Android con
 *   `WebViewCompat.addWebMessageListener`, solo para el origen de los assets de la app.
 * - Nativa → isla: `window.islandHost.receive(mensaje)`, llamado con `evaluateJavascript`.
 *
 * Sin puente (al probar la isla en el navegador) se carga un apunte de ejemplo.
 */

import type { NotePageSetup } from '../features/notes/types';

export interface IslandDocument {
  /** HTML del apunte (las fotos van dentro, como data URL). */
  html: string;
  docFormat?: 'apa' | null;
  pageSetup?: NotePageSetup | null;
}

export type IslandReaderAction = 'camera' | 'gallery' | 'record' | 'copy';
export type IslandExportFormat = 'docx' | 'md' | 'print' | 'agnote';

export interface IslandReaderInfo {
  categoryLabel: string;
  color: string;
  icon: string;
  date: string;
  tags: string[];
}

/** Lo que la app nativa pasa al abrir un apunte. */
export interface IslandNote extends IslandDocument {
  id: string;
  readOnly?: boolean;
  readerInfo?: IslandReaderInfo;
  title: string;
  dark: boolean;
  /** Paleta de la app nativa, con los ids de la web («paper»…). Sin valor = la de fábrica. */
  palette?: string;
  /** Línea bajo el título al imprimir: materia · fecha · #etiquetas. */
  meta?: string;
  /** Código y nombre de la materia para la portada. */
  course?: string;
  /** Ids de las notas de voz del apunte (ADR 030): las que no tienen marcador se listan arriba. */
  audioIds?: string[];
  /** Preferencias del editor guardadas en la app nativa: favoritas, últimas usadas y color del resaltador. */
  preferences?: Record<string, string>;
}

/** Datos de una nota de voz guardada en la app nativa (el audio se lee de `/audios/<id>`). */
export interface IslandAudioMeta {
  id: string;
  noteId: string;
  name: string;
  mimeType: string;
  durationMs: number;
  createdAt: string;
}

export type IslandIncoming =
  | { type: 'load'; note: IslandNote }
  | { type: 'title'; title: string }
  | { type: 'theme'; dark: boolean; palette?: string }
  /** La materia o las etiquetas cambiaron (para lo que se imprime). */
  | { type: 'meta'; meta: string; course: string }
  /** Respuesta a `audioGet`: los datos de la grabación, o null si ya no existe. */
  | { type: 'audio'; id: string; audio: IslandAudioMeta | null }
  /** Respuesta a `audioAdd`. */
  | { type: 'audioAdded'; requestId: string; audio: IslandAudioMeta | null; error?: string }
  /** El botón Atrás de Android: cierra lo que esté abierto encima o, si no hay nada, el editor. */
  | { type: 'readerAction'; action: IslandReaderAction }
  | { type: 'exportCommand'; format: IslandExportFormat }
  | { type: 'imageCopied'; requestId: string; ok: boolean; error?: string }
  | { type: 'back' };

export type IslandOutgoing =
  | { type: 'ready' }
  | { type: 'readerRendered' }
  | { type: 'showExportMenu' }
  /** Guardado automático (cada pausa al escribir). */
  | ({ type: 'save' | 'readerSave' } & IslandDocument)
  | { type: 'copy'; text: string }
  | { type: 'copyImage'; requestId: string; base64: string; mimeType: 'image/png' | 'image/jpeg' }
  /** Cerrar el editor; lleva el último contenido para no perder nada. */
  | ({ type: 'close' } & IslandDocument)
  /** Una preferencia del editor cambió: la app nativa la guarda. */
  | { type: 'preference'; key: string; value: string }
  /** Tocar el título: la app nativa abre el formulario de nombre, materia y etiquetas. */
  | { type: 'details' }
  /** Word o Markdown armado aquí (como en la web): la app nativa lo guarda y abre «Compartir». */
  | { type: 'export'; format: 'docx' | 'md'; fileName: string; base64: string }
  /** Documento listo para imprimir (buildPrintHtml): la app nativa lo manda al servicio de impresión. */
  | { type: 'print'; html: string; jobName: string }
  /** «Compartir» del ⋮: la app nativa arma el .agnote con este contenido (el último, aunque no se haya guardado). */
  | { type: 'share'; html: string }
  /** Un aviso breve que la app nativa muestra (por ejemplo, si no se pudo exportar). */
  | { type: 'notice'; text: string }
  /** Notas de voz (ADR 030): pedir los datos de una, guardar una grabación nueva en el apunte abierto, renombrar, borrar y compartir. */
  | { type: 'audioGet'; id: string }
  | { type: 'audioAdd'; requestId: string; name: string; mimeType: string; durationMs: number; base64: string }
  | { type: 'audioRename'; id: string; name: string }
  | { type: 'audioDelete'; id: string }
  | { type: 'audioShare'; id: string };

interface NativeBridge {
  postMessage(message: string): void;
}

declare global {
  interface Window {
    agendaBridge?: NativeBridge;
    islandHost?: { receive: (message: IslandIncoming) => void };
  }
}

export const hasNativeBridge = (): boolean => typeof window.agendaBridge?.postMessage === 'function';

export function postToNative(message: IslandOutgoing): void {
  if (hasNativeBridge()) window.agendaBridge?.postMessage(JSON.stringify(message));
  else console.info('[isla]', message.type);
}

/** Registra quién atiende los mensajes de la app nativa. Devuelve cómo quitarlo. */
const nativeListeners = new Set<(message: IslandIncoming) => void>();

export function listenToNative(handler: (message: IslandIncoming) => void): () => void {
  nativeListeners.add(handler);
  window.islandHost ??= { receive: message => nativeListeners.forEach(listener => listener(message)) };
  return () => {
    nativeListeners.delete(handler);
    if (nativeListeners.size === 0) window.islandHost = undefined;
  };
}

/** Apunte de ejemplo para desarrollar la isla en el navegador. */
export const DEMO_NOTE: IslandNote = {
  id: 'demo',
  title: 'Apunte de ejemplo (prueba)',
  html: '<h2>Isla del editor</h2><p>Este es el editor de la app web dentro de la versión nativa.</p>',
  dark: false,
};
