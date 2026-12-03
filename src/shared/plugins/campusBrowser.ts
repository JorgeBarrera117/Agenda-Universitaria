import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/**
 * Android: pantalla nativa con la página del campus para que el estudiante inicie sesión
 * (CampusBrowserPlugin.java). Usa un WebView propio, sin acceso a la agenda.
 */
export type CampusBrowserEvent =
  /** Terminó la lectura: `value` es lo que dejó la página (JSON, contenido ajeno). */
  | { type: 'result'; value?: string }
  /** La primera página no se pudo abrir (sin internet o dirección mal escrita). */
  | { type: 'failed' }
  /** El estudiante la cerró. */
  | { type: 'closed' };

export interface CampusBrowserPlugin {
  /**
   * Abre `url`. En cada página que cargue dentro de `base`, ejecuta `script` y espera, sin depender
   * de esta ventana (que Android duerme), a que la página deje su resultado; mientras lee, la tapa
   * con `busyText`.
   */
  open(options: { url: string; base: string; script: string; busyText: string }): Promise<void>;
  /** Ejecuta JavaScript en la página; `value` es el resultado en JSON (como evaluateJavascript). */
  evaluate(options: { script: string }): Promise<{ value: string | null }>;
  /** Cierra la pantalla (tras un momento) y borra las cookies y datos del campus de ese WebView. */
  close(options: { url: string }): Promise<void>;
  addListener(eventName: 'campusBrowser', listener: (event: CampusBrowserEvent) => void): Promise<PluginListenerHandle>;
}

export const CampusBrowser = registerPlugin<CampusBrowserPlugin>('CampusBrowser');
