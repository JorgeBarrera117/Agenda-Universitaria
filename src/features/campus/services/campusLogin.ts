import type { EnrolledCourse } from '../utils/enrolledCourses';
import { decodeEntities } from '../utils/icsParser';
import { normalizeCampusLink } from './campusDownload';

/**
 * Lista de cursos con la sesión del estudiante en la página de su campus. La contraseña se escribe
 * en esa página, en una ventana aparte: la agenda no la ve ni la guarda. Por ahora, solo Windows.
 */

export class CampusLoginError extends Error {}

export function isCampusLoginSupported(): boolean {
  return Boolean(window.electronAPI?.campusLogin);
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

/** Abre la página del campus y devuelve los cursos; null si el estudiante cerró la ventana. */
export async function readEnrolledCourses(address: string): Promise<EnrolledCourse[] | null> {
  const login = window.electronAPI?.campusLogin;
  if (!login) throw new CampusLoginError('Identificar las materias con tu sesión solo está disponible en Windows.');
  let result: Awaited<ReturnType<typeof login>>;
  try {
    result = await login(address);
  } catch {
    throw new CampusLoginError('No se pudo abrir la página del campus. Si ya hay una ventana del campus abierta, ciérrala.');
  }
  if (result.status === 'closed') return null;
  if (result.status === 'unreachable') throw new CampusLoginError('No se pudo abrir tu campus. Revisa la dirección y tu internet.');
  if (result.status !== 'ok' || result.courses.length === 0) {
    throw new CampusLoginError('Tu campus no entregó la lista de cursos. Puedes emparejarlos con las otras ayudas.');
  }
  return result.courses.map((course) => ({ ...course, name: decodeEntities(course.name), code: decodeEntities(course.code).slice(0, 120) }));
}
