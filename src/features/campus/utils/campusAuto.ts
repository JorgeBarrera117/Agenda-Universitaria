import type { CampusConnection } from '../types';

/**
 * ¿El campus se actualiza solo? (CampusAuto.kt de la nativa). Sin el enlace, la agenda se queda con lo
 * último que se importó y parece al día: hay que decirlo, y recordarlo en la campana.
 *
 * - `unused`: nunca se usó el campus, no hay nada que avisar.
 * - `working`: con enlace y sin problemas.
 * - `noLink`: hay actividades del campus (de un archivo o de una copia), pero no el enlace.
 * - `failing`: con enlace, pero lleva más de un día sin lograrlo.
 * - `manual`: un navegador no puede leer el enlace; allí siempre se importa el archivo.
 */
export type CampusAutoState = 'unused' | 'working' | 'noLink' | 'failing' | 'manual';

/** «Más tarde» en la campana. */
export const CAMPUS_REMINDER_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

const millis = (iso: string | undefined): number | null => {
  const at = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(at) ? null : at;
};

export interface CampusAutoInput {
  connection: CampusConnection | undefined;
  /** Hay actividades del campus guardadas, aunque este equipo nunca haya leído el calendario. */
  hasActivities: boolean;
  /** Este equipo puede leer el enlace (`isCampusLinkSupported`). */
  linkSupported: boolean;
}

export function campusAutoState({ connection, hasActivities, linkSupported }: CampusAutoInput, now: number = Date.now()): CampusAutoState {
  const used = hasActivities || Boolean(connection?.url || connection?.lastImportAt);
  if (!used) return 'unused';
  if (!linkSupported) return 'manual';
  if (!connection?.url) return 'noLink';
  const failed = millis(connection.lastErrorAt);
  if (failed === null) return 'working';
  const last = millis(connection.lastImportAt);
  if (last === null) return 'failing';
  // Un fallo suelto (sin internet, campus caído un rato) no se avisa: la próxima revisión suele lograrlo
  return failed > last && now - last >= DAY_MS ? 'failing' : 'working';
}

/** Lo que se recuerda en la campana, o null si no hace falta o se pidió «Más tarde». */
export function campusReminder(input: CampusAutoInput, now: number = Date.now()): 'noLink' | 'failing' | null {
  const state = campusAutoState(input, now);
  if (state !== 'noLink' && state !== 'failing') return null;
  return now >= (millis(input.connection?.reminderHiddenUntil) ?? 0) ? state : null;
}

/** «Lleva 3 días sin poder actualizarse.» */
export function campusStaleText(connection: CampusConnection | undefined, now: number = Date.now()): string {
  const last = millis(connection?.lastImportAt);
  if (last === null) return 'Todavía no se ha podido actualizar.';
  const days = Math.max(1, Math.floor((now - last) / DAY_MS));
  return `Lleva ${days} ${days === 1 ? 'día' : 'días'} sin poder actualizarse.`;
}

/** Hasta cuándo no se recuerda, al tocar «Más tarde». */
export const campusReminderLater = (now: number = Date.now()): string => new Date(now + CAMPUS_REMINDER_DAYS * DAY_MS).toISOString();
