import type { SessionActivityPage, SessionCalendarEvent } from '../utils/campusHistory';
import type { EnrolledCourse } from '../utils/enrolledCourses';
import { decodeEntities } from '../utils/icsParser';
import { Capacitor } from '@capacitor/core';
import { normalizeCampusLink } from './campusDownload';
import { readCampusSessionAndroid } from './campusLoginAndroid';

/**
 * Lista de cursos con la sesión del estudiante en la página de su campus. La contraseña se escribe
 * en esa página, en una ventana aparte: la agenda no la ve ni la guarda. Windows y Android.
 */

export class CampusLoginError extends Error {}

export function isCampusLoginSupported(): boolean {
  return Boolean(window.electronAPI?.campusLogin) || Capacitor.getPlatform() === 'android';
}

/** Dirección del campus a partir de lo que pegó el estudiante (cualquier página de Moodle), o null. */
export function normalizeCampusAddress(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.')) return null;
    const path = url.pathname.replace(/\/(my|login|calendar|course|user|mod|grade|message)(\/.*)?$/, '').replace(/\/(index\.php)?$/, '');
    return `${url.origin}${path}`;
  } catch {
    return null;
  }
}

/** Dirección del campus del enlace guardado (sin su token). */
export function campusAddressOfLink(link: string | undefined): string | null {
  return link && normalizeCampusLink(link) ? normalizeCampusAddress(link) : null;
}

/** Texto plano del HTML del campus. DOMParser no ejecuta scripts ni carga imágenes. */
export function htmlToText(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html.replace(/<(br|\/p|\/li|\/div|\/h\d)\b[^>]*>/gi, '$&\n'), 'text/html');
  // El texto de scripts y estilos no es contenido para el estudiante
  doc.querySelectorAll('script, style, noscript, template').forEach((node) => node.remove());
  return (doc.body.textContent ?? '').replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n');
}

export interface CampusSession {
  courses: EnrolledCourse[];
  /** Actividades del semestre (pueden faltar si el campus no las entrega). */
  events: SessionCalendarEvent[];
  /** Enunciado y adjuntos de cada actividad. */
  pages: SessionActivityPage[];
  /** Parte del UID después de la «@», como en el .ics. */
  uidHost: string;
}

/** Abre la página del campus y devuelve los cursos y el calendario del semestre; null si el estudiante cerró la ventana. */
export async function readEnrolledCourses(address: string, eventIds: readonly number[] = []): Promise<CampusSession | null> {
  const login = window.electronAPI?.campusLogin ?? (Capacitor.getPlatform() === 'android' ? readCampusSessionAndroid : null);
  if (!login) throw new CampusLoginError('Identificar las materias con tu sesión solo está disponible en Windows y Android.');
  let result: Awaited<ReturnType<typeof login>>;
  try {
    result = await login(address, [...eventIds]);
  } catch {
    throw new CampusLoginError('No se pudo abrir la página del campus. Si ya hay una ventana del campus abierta, ciérrala.');
  }
  if (result.status === 'closed') return null;
  if (result.status === 'unreachable') throw new CampusLoginError('No se pudo abrir tu campus. Revisa la dirección y tu internet.');
  if (result.status !== 'ok' || result.courses.length === 0) {
    throw new CampusLoginError('Tu campus no entregó la lista de cursos. Puedes emparejarlos con las otras ayudas.');
  }
  const code = (value: string) => decodeEntities(value).slice(0, 120);
  return {
    courses: result.courses.map((course) => ({ ...course, name: decodeEntities(course.name), code: code(course.code) })),
    events: result.events.map((event) => ({ ...event, name: decodeEntities(event.name), course: code(event.course) })),
    pages: result.pages,
    uidHost: result.uidHost,
  };
}
