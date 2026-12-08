/**
 * Campus virtual (ADR 019): funciones que se ejecutan DENTRO de la página del campus, con la sesión
 * del estudiante. Las usan Windows (campusLogin.cjs, con executeJavaScript) y Android (la ventana
 * de la agenda las importa como texto y las ejecuta en la pantalla nativa del campus).
 *
 * Reglas: cada función debe bastarse sola (sin variables de fuera ni require), recibe sus datos
 * como argumentos JSON y devuelve datos JSON. Lo que devuelven es contenido ajeno y se valida fuera.
 */

/**
 * Se ejecuta dentro de la página del campus. Con la sesión iniciada pide los cursos por el mismo
 * servicio que usa su página «Mis cursos»; si no, espera.
 *
 * Algunos Moodle (moodle.org, por ejemplo) entran solos como «invitado»: hay sesskey y la página no
 * lleva «notloggedin», pero el menú de usuario muestra «Acceder». Eso también es esperar, no un fallo.
 */
async function readCoursesInPage(base) {
  const cfg = window.M && window.M.cfg;
  if (!cfg || !cfg.sesskey || !document.body || document.body.classList.contains('notloggedin')) return { status: 'waiting' };
  if (document.querySelector('.usermenu .login, .logininfo a[href*="/login/index.php"]')) return { status: 'waiting' };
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

/**
 * Se ejecuta dentro de la página: el calendario de cada mes pedido (mismo servicio que la vista mensual
 * del campus), en una sola petición. Si falla, no hay historial pero sí cursos.
 */
async function readMonthsInPage(base, months) {
  const cfg = window.M && window.M.cfg;
  if (!cfg || !cfg.sesskey) return { events: [], wwwroot: '' };
  try {
    const response = await fetch(`${base}/lib/ajax/service.php?sesskey=${encodeURIComponent(cfg.sesskey)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        months.map(([year, month], index) => ({
          index,
          methodname: 'core_calendar_get_calendar_monthly_view',
          args: { year, month, courseid: 1, includenavigation: false },
        }))
      ),
      signal: AbortSignal.timeout(30000),
    });
    const results = await response.json();
    const events = [];
    for (const result of Array.isArray(results) ? results : []) {
      if (!result || result.error || !result.data) continue;
      for (const week of result.data.weeks || []) for (const day of week.days || []) for (const event of day.events || []) events.push(event);
    }
    return {
      wwwroot: String(cfg.wwwroot || ''),
      events: events.map((event) => ({
        id: event.id,
        name: event.name,
        timestart: event.timestart,
        eventtype: event.eventtype,
        courseid: event.course && event.course.id,
        shortname: event.course && event.course.shortname,
        description: event.description,
        url: event.url,
      })),
    };
  } catch {
    return { events: [], wwwroot: '' };
  }
}

/**
 * Se ejecuta dentro de la página: los eventos del calendario por su id (los del .ics que la vista
 * mensual no trajo), para saber la página de cada actividad.
 */
async function readEventsByIdInPage(base, ids) {
  const cfg = window.M && window.M.cfg;
  if (!cfg || !cfg.sesskey || ids.length === 0) return [];
  try {
    const response = await fetch(`${base}/lib/ajax/service.php?sesskey=${encodeURIComponent(cfg.sesskey)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ids.map((eventid, index) => ({ index, methodname: 'core_calendar_get_calendar_event_by_id', args: { eventid } }))),
      signal: AbortSignal.timeout(30000),
    });
    const results = await response.json();
    return (Array.isArray(results) ? results : [])
      .filter((result) => result && !result.error && result.data && result.data.event)
      .map(({ data: { event } }) => ({
        id: event.id,
        name: event.name,
        timestart: event.timestart,
        eventtype: event.eventtype,
        courseid: event.course && event.course.id,
        shortname: event.course && event.course.shortname,
        description: event.description,
        url: event.url,
      }));
  } catch {
    return [];
  }
}

/**
 * Se ejecuta dentro de la página: abre (sin mostrarla) la página de cada actividad y toma su
 * enunciado y sus archivos y enlaces, como los ve el estudiante.
 */
async function readActivityPagesInPage(urls) {
  const pages = [];
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++];
      try {
        const response = await fetch(url, { credentials: 'same-origin', signal: AbortSignal.timeout(15000) });
        if (!response.ok || new URL(response.url).origin !== new URL(url).origin) continue;
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        const found = [doc.querySelector('#intro'), doc.querySelector('.activity-description'), ...doc.querySelectorAll('.introattachments')].filter(Boolean);
        // Sin repetir lo que va dentro de otro bloque
        const blocks = [...new Set(found)].filter((node, _i, all) => !all.some((other) => other !== node && other.contains(node)));
        if (blocks.length === 0) continue;
        const links = blocks.flatMap((block) =>
          [...block.querySelectorAll('a[href]')].map((a) => ({ text: (a.textContent || '').trim(), href: new URL(a.getAttribute('href'), url).href }))
        );
        // El texto queda sin la lista de archivos: se muestran aparte
        const texts = blocks.map((block) => {
          const copy = block.cloneNode(true);
          copy.querySelectorAll('a[href*="/pluginfile.php/"]').forEach((link) => {
            const item = link.closest('li');
            if (item && item.textContent.trim() === link.textContent.trim()) item.remove();
            else link.remove();
          });
          return copy.innerHTML;
        });
        pages.push({ url, html: texts.join('<br>'), links });
      } catch {
        // Esa actividad queda sin enunciado; las demás siguen
      }
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));
  return pages;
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

/**
 * Android: hace toda la lectura dentro de la página del campus, porque mientras está abierta la
 * pantalla del campus Android duerme la ventana de la agenda. Usa las funciones de arriba (van en
 * el mismo texto) y deja el estado en window.__agendaAll, que la pantalla nativa consulta. Si ya
 * está leyendo o terminó, no empieza otra vez.
 */
function readEverythingInPage(base, eventIds, nowSeconds) {
  const current = window.__agendaAll;
  if (current && (current.state === 'reading' || current.state === 'done')) return current.state;
  const set = (state, value) => {
    window.__agendaAll = { state, value: value === undefined ? null : JSON.stringify(value) };
  };
  set('starting');
  (async () => {
    const first = await readCoursesInPage(base);
    if (first.status !== 'ok') {
      // Fuera de «Mis cursos» puede faltar un paso (aceptar políticas, cambiar la clave): se espera la siguiente página
      const onMyPage = /\/my\/(index\.php|courses\.php)?$/.test(location.pathname);
      set(first.status === 'failed' && onMyPage ? 'done' : 'waiting', { status: first.status === 'failed' ? 'unsupported' : first.status });
      return;
    }
    set('reading');
    // Meses del semestre: desde el curso en marcha más antiguo (como mucho 6 meses atrás) hasta el próximo
    const now = new Date(nowSeconds * 1000);
    const starts = (first.courses || [])
      .map((c) => [Number(c.startdate) || 0, Number(c.enddate) || 0])
      .filter(([start, end]) => start && start <= nowSeconds && (!end || end >= nowSeconds))
      .map(([start]) => start);
    const earliest = new Date(now.getFullYear(), now.getMonth() - 6, 1);
    let cursor = starts.length ? new Date(Math.min(...starts) * 1000) : new Date(now.getFullYear(), now.getMonth() - 4, 1);
    if (cursor < earliest) cursor = earliest;
    const months = [];
    for (let d = new Date(cursor.getFullYear(), cursor.getMonth(), 1); d <= new Date(now.getFullYear(), now.getMonth() + 1, 1); d.setMonth(d.getMonth() + 1)) {
      months.push([d.getFullYear(), d.getMonth() + 1]);
    }
    const monthly = await readMonthsInPage(base, months);
    const known = new Set((monthly.events || []).map((event) => event.id));
    const missing = eventIds.filter((id) => !known.has(id));
    const byId = missing.length ? await readEventsByIdInPage(base, missing) : [];
    const since = nowSeconds - 150 * 86400;
    const urls = [
      ...new Set(
        [...(monthly.events || []), ...byId]
          .filter((event) => typeof event.url === 'string' && event.timestart >= since && /\/mod\/[a-z0-9_]+\/view\.php\?id=\d+$/.test(event.url))
          .map((event) => event.url)
      ),
    ].slice(0, 120);
    const pages = urls.length ? await readActivityPagesInPage(urls) : [];
    set('done', { status: 'ok', courses: first.courses, wwwroot: monthly.wwwroot, events: [...(monthly.events || []), ...byId], pages });
  })().catch(() => set('done', { status: 'failed', url: location.href }));
  return 'started';
}

module.exports = { readCoursesInPage, readMonthsInPage, readEventsByIdInPage, readActivityPagesInPage, logoutInPage, readEverythingInPage };
