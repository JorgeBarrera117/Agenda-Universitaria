import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/**
 * Android: revisión del campus con la app cerrada (CampusSyncPlugin + CampusSyncWorker, ADR 019
 * fase 4). Cada ~30 minutos, con internet, descarga el calendario y avisa de lo que no conocía.
 */
export interface CampusSyncPlugin {
  /** url null = quitar la revisión y lo guardado en el teléfono. */
  configure(options: {
    url: string | null;
    knownUids?: string[];
    ignoredCourses?: string[];
    /** Código del curso → nombre de la materia, para el texto del aviso. */
    courseNames?: Record<string, string>;
    notify?: boolean;
  }): Promise<void>;
  /** Una revisión ya, en segundo plano. */
  checkNow(): Promise<void>;
  /** Se tocó un aviso de actividad nueva (uid sin valor: el que resume varias). */
  addListener(eventName: 'campusNotificationTap', listener: (event: { uid?: string }) => void): Promise<PluginListenerHandle>;
}

export const CampusSync = registerPlugin<CampusSyncPlugin>('CampusSync');
