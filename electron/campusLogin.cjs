/**
 * Campus virtual (ADR 019): lee la lista de cursos del estudiante (nombre y código) con su propia
 * sesión de Moodle. El calendario iCal solo trae códigos.
 *
 * - El estudiante escribe su contraseña en la página del campus. Este código no la lee ni la guarda.
 * - La ventana usa una sesión aparte, solo en memoria, sin preload ni acceso a la agenda.
 * - Al terminar se cierra esa sesión en el campus y se borran sus cookies.
 * - De la página solo sale una lista corta de textos y fechas, que se valida aquí.
 */
const { BrowserWindow, session } = require('electron');
const { readCoursesInPage, readMonthsInPage, readEventsByIdInPage, readActivityPagesInPage, logoutInPage } = require('./campusPageScripts.cjs');

const MAX_COURSES = 500;
const MAX_TEXT = 300;

/** Dirección del campus sin barra final, o null. Solo https y sin usuario, parámetros ni fragmento. */
function campusBase(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null;
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

const text = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT) : '');
const seconds = (value) => (Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** La página es contenido ajeno: solo se aceptan cursos con nombre y código en texto. */
function cleanCourses(value) {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_COURSES)
    .filter((course) => course && typeof course === 'object')
    .map((course) => ({
      name: text(course.fullname),
      code: text(course.shortname),
      startDate: seconds(course.startdate),
      endDate: seconds(course.enddate),
    }))
    .filter((course) => course.name && course.code);
}

const MAX_EVENTS = 3000;
const MAX_PAGES = 120;
const MAX_IDS = 400;
const PAGE_DAYS_BACK = 150;
const ACTIVITY_PAGE = /\/mod\/[a-z0-9_]+\/view\.php\?id=\d+$/;
const MAX_MONTHS_BACK = 6;

/** Meses a pedir: desde que empezó el semestre (el curso en marcha más antiguo, como mucho 6 meses atrás) hasta el próximo. */
function semesterMonths(courses) {
  const now = new Date();
  const nowSeconds = now.getTime() / 1000;
  const starts = courses.filter((c) => c.startDate && c.startDate <= nowSeconds && (!c.endDate || c.endDate >= nowSeconds)).map((c) => c.startDate);
  const earliest = new Date(now.getFullYear(), now.getMonth() - MAX_MONTHS_BACK, 1);
  let cursor = starts.length ? new Date(Math.min(...starts) * 1000) : new Date(now.getFullYear(), now.getMonth() - 4, 1);
  if (cursor < earliest) cursor = earliest;
  const months = [];
  for (let d = new Date(cursor.getFullYear(), cursor.getMonth(), 1); d <= new Date(now.getFullYear(), now.getMonth() + 1, 1); d.setMonth(d.getMonth() + 1)) {
    months.push([d.getFullYear(), d.getMonth() + 1]);
  }
  return months;
}

/** Página de la actividad, solo si es del mismo campus y por https (se abrirá en el navegador). */
function activityUrl(value, base) {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' && url.origin === new URL(base).origin && !url.username && url.href.length <= 500 ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** Archivos y enlaces del enunciado: solo http(s), sin repetir; los de pluginfile.php son archivos del campus. */
function cleanLinks(value) {
  const seen = new Set();
  const links = [];
  for (const link of Array.isArray(value) ? value.slice(0, 200) : []) {
    let url;
    try {
      url = new URL(String(link && link.href));
    } catch {
      continue;
    }
    if (!/^https?:$/.test(url.protocol) || url.username || url.href.length > 1000 || seen.has(url.href)) continue;
    seen.add(url.href);
    const isFile = url.pathname.includes('/pluginfile.php/');
    const fileName = isFile ? decodeURIComponent(url.pathname.split('/').pop() || '') : '';
    links.push({ name: text(link.text).slice(0, 200) || fileName || url.host, url: url.href, kind: isFile ? 'file' : 'link' });
    if (links.length >= 40) break;
  }
  return links;
}

/** Páginas leídas: solo las pedidas, con su HTML acotado (lo convierte a texto la ventana de la agenda). */
function cleanPages(value, requested) {
  const allowed = new Set(requested);
  return (Array.isArray(value) ? value : [])
    .filter((page) => page && allowed.has(page.url) && typeof page.html === 'string')
    .map((page) => ({ url: page.url, html: page.html.slice(0, 100000), links: cleanLinks(page.links) }));
}

/** Actividades del calendario, validadas y sin repetir (la vista mensual repite días de los meses vecinos). */
function cleanEvents(value, base) {
  const seen = new Set();
  const events = [];
  for (const event of Array.isArray(value) ? value.slice(0, MAX_EVENTS * 2) : []) {
    if (!event || !Number.isInteger(event.id) || event.id <= 0 || seen.has(event.id) || !Number.isFinite(event.timestart)) continue;
    const name = text(event.name);
    if (!name) continue;
    seen.add(event.id);
    events.push({
      id: event.id,
      name,
      start: Math.floor(event.timestart),
      type: text(event.eventtype).slice(0, 30),
      // El curso del sitio (id 1) es el de los eventos personales y generales: en el .ics van sin curso
      course: event.courseid > 1 ? text(event.shortname) : '',
      description: typeof event.description === 'string' ? event.description.slice(0, 20000) : '',
      url: activityUrl(event.url, base),
    });
  }
  return events.slice(0, MAX_EVENTS);
}

/** «campus.edu/moodle» a partir del wwwroot del campus, solo si es el mismo sitio en que se inició sesión. */
function uidHostOf(wwwroot, base) {
  try {
    const url = new URL(wwwroot);
    if (url.protocol !== 'https:' || url.origin !== new URL(base).origin) return null;
    return `${url.host}${url.pathname}`.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

let current = null;

/**
 * Abre la ventana y devuelve { status: 'ok', courses, events, pages, uidHost } | { status: 'closed' } (el estudiante la
 * cerró) | { status: 'unsupported' } (el campus no entrega la lista) | { status: 'unreachable' }.
 */
function openCampusLogin(parent, baseValue, eventIdsValue) {
  const eventIds = Array.isArray(eventIdsValue) ? eventIdsValue.filter((id) => Number.isInteger(id) && id > 0).slice(0, MAX_IDS) : [];
  const base = campusBase(baseValue);
  if (!base) throw new Error('La dirección del campus no es válida.');
  if (current && !current.isDestroyed()) {
    current.focus();
    throw new Error('Ya hay una ventana del campus abierta.');
  }

  // Sin «persist:»: la sesión vive solo en memoria
  const ses = session.fromPartition(`campus-login-${Date.now()}`);
  ses.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  ses.setPermissionCheckHandler(() => false);
  ses.on('will-download', (event) => event.preventDefault());
  // Solo https: la contraseña nunca debe viajar sin cifrar
  ses.webRequest.onBeforeRequest((details, callback) => callback({ cancel: /^(http|ws|file):/i.test(details.url) }));

  const win = new BrowserWindow({
    parent,
    modal: false,
    width: 520,
    height: 760,
    autoHideMenuBar: true,
    title: 'Inicia sesión en tu campus',
    webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, devTools: false },
  });
  current = win;
  const { webContents } = win;

  // El título muestra siempre el sitio real: ahí es donde se escribe la contraseña
  const showHost = () => {
    try {
      win.setTitle(`${new URL(webContents.getURL()).host} — Inicia sesión en tu campus`);
    } catch {
      // Página todavía sin dirección
    }
  };
  win.on('page-title-updated', (event) => event.preventDefault());
  webContents.on('did-navigate', showHost);

  const onlyHttps = (event, url) => {
    if (!/^https:\/\//i.test(url)) event.preventDefault();
  };
  webContents.on('will-navigate', onlyHttps);
  webContents.on('will-redirect', onlyHttps);
  // Los botones «Entrar con…» que abren otra ventana siguen en esta
  webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) void webContents.loadURL(url).catch(() => undefined);
    return { action: 'deny' };
  });

  return new Promise((resolve) => {
    let settled = false;
    let isReading = false;
    const finish = async (result) => {
      if (settled) return;
      settled = true;
      if (!win.isDestroyed()) {
        win.hide();
        if (result.status !== 'unreachable') {
          await webContents.executeJavaScript(`(${logoutInPage.toString()})(${JSON.stringify(base)})`).catch(() => undefined);
        }
        if (!win.isDestroyed()) win.destroy();
      }
      await Promise.allSettled([ses.clearStorageData(), ses.clearCache(), ses.clearAuthCache()]);
      if (current === win) current = null;
      resolve(result);
    };

    const read = async () => {
      const url = webContents.getURL();
      if (settled || isReading || !(url === base || url.startsWith(`${base}/`))) return;
      isReading = true;
      try {
        const result = await webContents.executeJavaScript(`(${readCoursesInPage.toString()})(${JSON.stringify(base)})`);
        if (result && result.status === 'ok') {
          const courses = cleanCourses(result.courses);
          const months = await webContents
            .executeJavaScript(`(${readMonthsInPage.toString()})(${JSON.stringify(base)}, ${JSON.stringify(semesterMonths(courses))})`)
            .catch(() => ({ events: [], wwwroot: '' }));
          const uidHost = uidHostOf(months && months.wwwroot, base);
          if (!uidHost) {
            await finish({ status: 'ok', courses, events: [], pages: [], uidHost: '' });
            return;
          }
          // Lo que sigue puede tardar: la ventana se oculta y la agenda muestra que está leyendo
          if (!win.isDestroyed()) win.hide();
          const monthly = cleanEvents(months.events, base);
          const known = new Set(monthly.map((event) => event.id));
          const missing = eventIds.filter((id) => !known.has(id));
          const byId = missing.length
            ? await webContents.executeJavaScript(`(${readEventsByIdInPage.toString()})(${JSON.stringify(base)}, ${JSON.stringify(missing)})`).catch(() => [])
            : [];
          const events = cleanEvents([...months.events, ...byId], base);
          const since = Date.now() / 1000 - PAGE_DAYS_BACK * 86400;
          const urls = [...new Set(events.filter((event) => event.url && event.start >= since && ACTIVITY_PAGE.test(event.url)).map((event) => event.url))].slice(0, MAX_PAGES);
          const pages = urls.length
            ? await webContents.executeJavaScript(`(${readActivityPagesInPage.toString()})(${JSON.stringify(urls)})`).catch(() => [])
            : [];
          await finish({ status: 'ok', courses, events, pages: cleanPages(pages, urls), uidHost });
        } else if (result && result.status === 'failed') {
          // Fuera de «Mis cursos» puede faltar un paso (aceptar políticas, cambiar la clave): se deja seguir
          if (/\/my\/(index\.php|courses\.php)?$/.test(new URL(url).pathname)) await finish({ status: 'unsupported' });
        }
      } catch {
        // La página cambió mientras se leía: se vuelve a intentar al cargar la siguiente
      } finally {
        isReading = false;
      }
    };

    // Si el campus nunca llegó a cargar (dirección mal escrita o sin internet), se avisa en vez de dejar la ventana con un error
    let hasLoaded = false;
    webContents.on('did-finish-load', () => {
      hasLoaded = true;
      void read();
    });
    win.on('closed', () => void finish({ status: 'closed' }));
    webContents.on('did-fail-load', (_event, code, _description, _url, isMainFrame) => {
      // -3 = navegación reemplazada por otra (normal al redirigir)
      if (isMainFrame && code !== -3 && !hasLoaded) void finish({ status: 'unreachable' });
    });
    webContents.loadURL(`${base}/my/`).catch(() => undefined);
  });
}

module.exports = { openCampusLogin };
