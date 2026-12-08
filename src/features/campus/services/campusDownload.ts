import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { fromDateKey } from '../../../shared/utils/calendarDates';

/**
 * Descarga del calendario con el enlace de exportación de Moodle. El enlace lleva un token: ningún
 * mensaje de error ni registro lo incluye. En la web no se ofrece (CORS): allí se importa el archivo.
 */

const EXPORT_PATH = '/calendar/export_execute.php';
const MAX_CHARS = 5_000_000;
const TIMEOUT_MS = 20_000;

export class CampusDownloadError extends Error {}

export function isCampusLinkSupported(): boolean {
  return Capacitor.isNativePlatform() || Boolean(window.electronAPI?.campusDownload);
}

/** Enlace limpio, o null si no es el de exportación del calendario de un Moodle por https. */
export function normalizeCampusLink(value: string): string | null {
  try {
    const url = new URL(value.trim());
    const valid =
      url.protocol === 'https:' && !url.username && !url.password && url.pathname.endsWith(EXPORT_PATH) && Boolean(url.searchParams.get('authtoken'));
    if (!valid) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

/**
 * Aviso si el enlace no es del campus de una universidad. moodle.org es la comunidad mundial de
 * Moodle: quien crea ahí una cuenta por error obtiene un calendario vacío y una sesión de invitado.
 */
export function campusLinkWarning(value: string | undefined): string | null {
  if (!value) return null;
  let host: string;
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value.trim()) ? value.trim() : `https://${value.trim()}`).hostname.toLowerCase();
  } catch {
    return null;
  }
  const isMoodleOrg = host === 'moodle.org' || host.endsWith('.moodle.org') || host === 'moodle.net' || host.endsWith('.moodle.net');
  if (!isMoodleOrg) return null;
  return 'Ese enlace es de moodle.org, la comunidad mundial de Moodle, no del campus de tu universidad. Entra al aula virtual de tu universidad (su dirección es la de tu universidad, por ejemplo algo.tuuniversidad.edu.ec) y copia allí el enlace de «Exportar calendario».';
}

/** Calendario del campus en el día de una actividad. Sale del enlace guardado, sin su token. */
export function campusDayUrl(link: string, moment: { date: string; time?: string }): string | null {
  const normalized = normalizeCampusLink(link);
  if (!normalized) return null;
  const url = new URL(normalized);
  url.pathname = url.pathname.replace(/export_execute\.php$/, 'view.php');
  url.search = new URLSearchParams({ view: 'day', time: String(Math.floor(fromDateKey(moment.date, moment.time ?? '12:00').getTime() / 1000)) }).toString();
  return url.href;
}

async function request(url: string): Promise<{ status: number; text: string }> {
  if (window.electronAPI?.campusDownload) return window.electronAPI.campusDownload(url);
  const response = await CapacitorHttp.get({
    url,
    responseType: 'text',
    connectTimeout: TIMEOUT_MS,
    readTimeout: TIMEOUT_MS,
    // Una redirección podría llevar el token a otro sitio
    disableRedirects: true,
  });
  return { status: response.status, text: typeof response.data === 'string' ? response.data : '' };
}

export async function downloadCampusCalendar(url: string): Promise<string> {
  let response: { status: number; text: string };
  try {
    response = await request(url);
  } catch {
    throw new CampusDownloadError('No se pudo conectar con el campus. Revisa tu internet e inténtalo otra vez.');
  }
  if (response.status !== 200) {
    throw new CampusDownloadError(`El campus no entregó el calendario (respuesta ${response.status || 'desconocida'}). Inténtalo más tarde.`);
  }
  if (response.text.length > MAX_CHARS) throw new CampusDownloadError('El calendario del campus es demasiado grande.');
  // Con un token vencido, Moodle responde 200 con una página o un mensaje de error
  if (!response.text.replace(/^﻿/, '').trimStart().startsWith('BEGIN:VCALENDAR')) {
    throw new CampusDownloadError('El campus no aceptó el enlace. Copia uno nuevo desde «Exportar calendario».');
  }
  return response.text;
}

/** Lee el archivo elegido (el contenido no se guarda). */
export async function readCampusFile(file: File): Promise<string> {
  if (file.size > MAX_CHARS) throw new CampusDownloadError('El archivo es demasiado grande para ser un calendario.');
  try {
    return await file.text();
  } catch {
    throw new CampusDownloadError('No se pudo leer el archivo. Descárgalo otra vez desde el campus.');
  }
}
