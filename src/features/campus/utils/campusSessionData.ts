/**
 * Validación de lo que devuelve la página del campus (contenido ajeno) en Android. Es la misma que
 * hace el proceso principal de Windows en electron/campusLogin.cjs: si cambias una, cambia la otra.
 * Funciones puras, probadas en scripts/campus-ics.test.mjs.
 */

const MAX_COURSES = 500;
const MAX_TEXT = 300;
const MAX_EVENTS = 3000;
const MAX_MONTHS_BACK = 6;
export const MAX_PAGES = 120;
export const MAX_IDS = 400;
export const PAGE_DAYS_BACK = 150;
export const ACTIVITY_PAGE = /\/mod\/[a-z0-9_]+\/view\.php\?id=\d+$/;

export interface CleanCourse {
  name: string;
  code: string;
  startDate: number;
  endDate: number;
}

export interface CleanEvent {
  id: number;
  name: string;
  start: number;
  type: string;
  course: string;
  description: string;
  url?: string;
}

export interface CleanLink {
  name: string;
  url: string;
  kind: 'file' | 'link';
}

export interface CleanPage {
  url: string;
  html: string;
  links: CleanLink[];
}

type Raw = Record<string, unknown>;
const isRaw = (value: unknown): value is Raw => typeof value === 'object' && value !== null;
const text = (value: unknown) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT) : '');
const seconds = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** Dirección del campus sin barra final, o null. Solo https y sin usuario, parámetros ni fragmento. */
export function campusBase(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function cleanCourses(value: unknown): CleanCourse[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_COURSES)
    .filter(isRaw)
    .map((course) => ({ name: text(course.fullname), code: text(course.shortname), startDate: seconds(course.startdate), endDate: seconds(course.enddate) }))
    .filter((course) => course.name && course.code);
}

/** Meses a pedir: desde que empezó el semestre (como mucho 6 meses atrás) hasta el próximo. */
export function semesterMonths(courses: readonly CleanCourse[], now = new Date()): [number, number][] {
  const nowSeconds = now.getTime() / 1000;
  const starts = courses.filter((c) => c.startDate && c.startDate <= nowSeconds && (!c.endDate || c.endDate >= nowSeconds)).map((c) => c.startDate);
  const earliest = new Date(now.getFullYear(), now.getMonth() - MAX_MONTHS_BACK, 1);
  let cursor = starts.length ? new Date(Math.min(...starts) * 1000) : new Date(now.getFullYear(), now.getMonth() - 4, 1);
  if (cursor < earliest) cursor = earliest;
  const months: [number, number][] = [];
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  for (let d = new Date(cursor.getFullYear(), cursor.getMonth(), 1); d <= last; d.setMonth(d.getMonth() + 1)) months.push([d.getFullYear(), d.getMonth() + 1]);
  return months;
}

/** Página de la actividad, solo si es del mismo campus y por https. */
function activityUrl(value: unknown, base: string): string | undefined {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' && url.origin === new URL(base).origin && !url.username && url.href.length <= 500 ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Actividades del calendario, validadas y sin repetir (la vista mensual repite días de los meses vecinos). */
export function cleanEvents(value: unknown, base: string): CleanEvent[] {
  const seen = new Set<number>();
  const events: CleanEvent[] = [];
  for (const event of Array.isArray(value) ? value.slice(0, MAX_EVENTS * 2) : []) {
    if (!isRaw(event) || typeof event.id !== 'number' || !Number.isInteger(event.id) || event.id <= 0 || seen.has(event.id)) continue;
    if (typeof event.timestart !== 'number' || !Number.isFinite(event.timestart)) continue;
    const name = text(event.name);
    if (!name) continue;
    seen.add(event.id);
    events.push({
      id: event.id,
      name,
      start: Math.floor(event.timestart),
      type: text(event.eventtype).slice(0, 30),
      // El curso del sitio (id 1) es el de los eventos personales y generales: en el .ics van sin curso
      course: typeof event.courseid === 'number' && event.courseid > 1 ? text(event.shortname) : '',
      description: typeof event.description === 'string' ? event.description.slice(0, 20000) : '',
      url: activityUrl(event.url, base),
    });
  }
  return events.slice(0, MAX_EVENTS);
}

/** Archivos y enlaces del enunciado: solo http(s), sin repetir; los de pluginfile.php son archivos del campus. */
export function cleanLinks(value: unknown): CleanLink[] {
  const seen = new Set<string>();
  const links: CleanLink[] = [];
  for (const link of Array.isArray(value) ? value.slice(0, 200) : []) {
    let url: URL;
    try {
      url = new URL(String(isRaw(link) ? link.href : ''));
    } catch {
      continue;
    }
    if (!/^https?:$/.test(url.protocol) || url.username || url.href.length > 1000 || seen.has(url.href)) continue;
    seen.add(url.href);
    const isFile = url.pathname.includes('/pluginfile.php/');
    let fileName = '';
    try {
      fileName = isFile ? decodeURIComponent(url.pathname.split('/').pop() || '') : '';
    } catch {
      fileName = '';
    }
    links.push({ name: text(isRaw(link) ? link.text : '').slice(0, 200) || fileName || url.host, url: url.href, kind: isFile ? 'file' : 'link' });
    if (links.length >= 40) break;
  }
  return links;
}

/** Páginas leídas: solo las pedidas, con su HTML acotado. */
export function cleanPages(value: unknown, requested: readonly string[]): CleanPage[] {
  const allowed = new Set(requested);
  return (Array.isArray(value) ? value : [])
    .filter((page): page is Raw => isRaw(page) && typeof page.url === 'string' && allowed.has(page.url) && typeof page.html === 'string')
    .map((page) => ({ url: page.url as string, html: (page.html as string).slice(0, 100000), links: cleanLinks(page.links) }));
}

/** «campus.edu/moodle» a partir del wwwroot del campus, solo si es el mismo sitio en que se inició sesión. */
export function uidHostOf(wwwroot: unknown, base: string): string | null {
  try {
    const url = new URL(String(wwwroot));
    if (url.protocol !== 'https:' || url.origin !== new URL(base).origin) return null;
    return `${url.host}${url.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/** Páginas de actividad a leer: recientes, del mismo campus y sin repetir. */
export function pagesToRead(events: readonly CleanEvent[], nowSeconds: number): string[] {
  const since = nowSeconds - PAGE_DAYS_BACK * 86400;
  const urls = events.filter((event) => event.url && event.start >= since && ACTIVITY_PAGE.test(event.url)).map((event) => event.url as string);
  return [...new Set(urls)].slice(0, MAX_PAGES);
}
