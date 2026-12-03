import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/**
 * Android: pantalla nativa con la página del campus para que el estudiante inicie sesión
 * (CampusBrowserPlugin.java). Usa un WebView propio, sin acceso a la agenda.
 */
export type CampusBrowserEvent =
  /** Terminó de cargar una página (la dirección real). */
  | { type: 'loaded'; url: string }
  /** La primera página no se pudo abrir (sin internet o dirección mal escrita). */
  | { type: 'failed' }
  /** El estudiante la cerró. */
  | { type: 'closed' };

export interface CampusBrowserPlugin {
  open(options: { url: string }): Promise<void>;
  /** Ejecuta JavaScript en la página; `value` es el resultado en JSON (como evaluateJavascript). */
  evaluate(options: { script: string }): Promise<{ value: string | null }>;
  /** Tapa la página con un aviso mientras la agenda lee (null = la muestra otra vez). */
  setBusy(options: { text: string | null }): Promise<void>;
  /** Cierra la pantalla y borra las cookies y datos del campus de ese WebView. */
  close(options: { url: string }): Promise<void>;
  addListener(eventName: 'campusBrowser', listener: (event: CampusBrowserEvent) => void): Promise<PluginListenerHandle>;
}

export const CampusBrowser = registerPlugin<CampusBrowserPlugin>('CampusBrowser');
