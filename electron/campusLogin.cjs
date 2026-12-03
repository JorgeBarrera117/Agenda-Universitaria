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

/**
 * Se ejecuta dentro de la página del campus. Con la sesión iniciada pide los cursos por el mismo
 * servicio que usa su página «Mis cursos»; si no, espera.
 */
async function readCoursesInPage(base) {
  const cfg = window.M && window.M.cfg;
  if (!cfg || !cfg.sesskey || !document.body || document.body.classList.contains('notloggedin')) return { status: 'waiting' };
  const call = async (methodname, args) => {
    const response = await fetch(`${base}/lib/ajax/service.php?sesskey=${encodeURIComponent(cfg.sesskey)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ index: 0, methodname, args }]),
      signal: AbortSignal.timeout(15000),
    });
    const [result] = await response.json();
    if (!result || result.error) throw new Error('servicio no disponible');
    return result.data;
  };
  const pick = (list) =>
    list.map(({ fullname, shortname, startdate, enddate }) => ({ fullname, shortname, startdate, enddate }));
  try {
    const data = await call('core_course_get_enrolled_courses_by_timeline_classification', {
      offset: 0,
      limit: 0,
      classification: 'all',
      sort: 'fullname',
    });
    return { status: 'ok', courses: pick(data.courses) };
  } catch {
    try {
      return { status: 'ok', courses: pick(await call('core_course_get_recent_courses', {})) };
    } catch {
      return { status: 'failed' };
    }
  }
}

/** Cierra en el campus la sesión que se acaba de usar (la del navegador del estudiante no se toca). */
async function logoutInPage(base) {
  const key = window.M && window.M.cfg && window.M.cfg.sesskey;
  if (!key) return;
  await fetch(`${base}/login/logout.php?sesskey=${encodeURIComponent(key)}`, {
    credentials: 'same-origin',
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined);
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

let current = null;

/**
 * Abre la ventana y devuelve { status: 'ok', courses } | { status: 'closed' } (el estudiante la
 * cerró) | { status: 'unsupported' } (el campus no entrega la lista) | { status: 'unreachable' }.
 */
function openCampusLogin(parent, baseValue) {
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
          await finish({ status: 'ok', courses: cleanCourses(result.courses) });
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
