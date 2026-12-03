import type { ElectronCampusLoginResult } from '../../../electron';
import { CampusBrowser, type CampusBrowserEvent } from '../../../shared/plugins/campusBrowser';
// Las mismas funciones que usa Windows: se ejecutan dentro de la página del campus
import pageScripts from '../../../../electron/campusPageScripts.cjs?raw';
import { campusBase, cleanCourses, cleanEvents, cleanPages, MAX_IDS, pagesToRead, semesterMonths, uidHostOf } from '../utils/campusSessionData';

/**
 * Android: lee el campus con la sesión del estudiante en la pantalla nativa (CampusBrowserPlugin).
 * Hace lo mismo que electron/campusLogin.cjs en Windows: espera a que inicie sesión, pide cursos,
 * calendario del semestre y la página de cada actividad, cierra la sesión y borra sus datos.
 */

const POLL_MS = 300;

/** Espera el resultado de una función de campusPageScripts.cjs (evaluateJavascript no espera promesas). */
async function runInPage(name: string, args: unknown[], timeoutMs: number): Promise<unknown> {
  const id = `r${Date.now()}${Math.random().toString(36).slice(2)}`;
  const call = `(function(){var module={exports:{}};${pageScripts}\nreturn module.exports.${name}.apply(null,${JSON.stringify(args)});})()`;
  await CampusBrowser.evaluate({
    script: `(function(){window.__agenda=window.__agenda||{};var id=${JSON.stringify(id)};window.__agenda[id]={done:false};Promise.resolve().then(function(){return ${call};}).then(function(v){window.__agenda[id]={done:true,value:JSON.stringify(v===undefined?null:v)};},function(){window.__agenda[id]={done:true,value:null};});return 1;})()`,
  });
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    const { value } = await CampusBrowser.evaluate({ script: `JSON.stringify((window.__agenda||{})[${JSON.stringify(id)}]||null)` });
    // evaluateJavascript devuelve el resultado en JSON: aquí es un texto que a su vez es JSON
    let state: unknown = null;
    try {
      const outer: unknown = value ? JSON.parse(value) : null;
      state = typeof outer === 'string' ? JSON.parse(outer) : null;
    } catch {
      state = null;
    }
    if (state && typeof state === 'object' && (state as { done?: unknown }).done === true) {
      const result = (state as { value?: unknown }).value;
      return typeof result === 'string' ? JSON.parse(result) : null;
    }
  }
  throw new Error('La página del campus no respondió a tiempo.');
}

export function readCampusSessionAndroid(baseValue: string, eventIdsValue: readonly number[]): Promise<ElectronCampusLoginResult> {
  const base = campusBase(baseValue);
  if (!base) return Promise.reject(new Error('La dirección del campus no es válida.'));
  const eventIds = eventIdsValue.filter((id) => Number.isInteger(id) && id > 0).slice(0, MAX_IDS);

  return new Promise((resolve, reject) => {
    let settled = false;
    let isReading = false;
    let hasLoaded = false;
    let removeListener: (() => Promise<void>) | null = null;

    const finish = async (result: ElectronCampusLoginResult) => {
      if (settled) return;
      settled = true;
      if (result.status !== 'closed' && result.status !== 'unreachable') {
        await runInPage('logoutInPage', [base], 6000).catch(() => undefined);
      }
      await CampusBrowser.close({ url: base }).catch(() => undefined);
      await removeListener?.();
      resolve(result);
    };

    const read = async (url: string) => {
      if (settled || isReading || !(url === base || url.startsWith(`${base}/`))) return;
      isReading = true;
      try {
        const first = (await runInPage('readCoursesInPage', [base], 25000)) as { status?: string; courses?: unknown } | null;
        if (first?.status === 'ok') {
          const courses = cleanCourses(first.courses);
          // Lo que sigue puede tardar: la página se tapa y se avisa que se está leyendo
          await CampusBrowser.setBusy({ text: 'Leyendo tus cursos y actividades…' });
          const months = (await runInPage('readMonthsInPage', [base, semesterMonths(courses)], 45000).catch(() => null)) as {
            wwwroot?: unknown;
            events?: unknown;
          } | null;
          const uidHost = uidHostOf(months?.wwwroot, base);
          if (!uidHost) {
            await finish({ status: 'ok', courses, events: [], pages: [], uidHost: '' });
            return;
          }
          const monthly = cleanEvents(months?.events, base);
          const known = new Set(monthly.map((event) => event.id));
          const missing = eventIds.filter((id) => !known.has(id));
          const byId = missing.length ? await runInPage('readEventsByIdInPage', [base, missing], 45000).catch(() => []) : [];
          const rawEvents = [...(Array.isArray(months?.events) ? months.events : []), ...(Array.isArray(byId) ? byId : [])];
          const events = cleanEvents(rawEvents, base);
          const urls = pagesToRead(events, Date.now() / 1000);
          const pages = urls.length ? await runInPage('readActivityPagesInPage', [urls], 240000).catch(() => []) : [];
          await finish({ status: 'ok', courses, events, pages: cleanPages(pages, urls), uidHost });
        } else if (first?.status === 'failed' && /\/my\/(index\.php|courses\.php)?$/.test(new URL(url).pathname)) {
          await finish({ status: 'unsupported' });
        }
      } catch {
        // La página cambió mientras se leía: se vuelve a intentar al cargar la siguiente
      } finally {
        isReading = false;
      }
    };

    const onEvent = (event: CampusBrowserEvent) => {
      if (event.type === 'loaded') {
        hasLoaded = true;
        void read(event.url);
      } else if (event.type === 'closed') {
        // Cerrada por el estudiante (o por el sistema): lo leído hasta ahora no se usa
        settled = true;
        void removeListener?.();
        resolve({ status: 'closed' });
      } else if (event.type === 'failed' && !hasLoaded) {
        void finish({ status: 'unreachable' });
      }
    };

    CampusBrowser.addListener('campusBrowser', onEvent)
      .then((handle) => {
        removeListener = () => handle.remove();
        return CampusBrowser.open({ url: `${base}/my/` });
      })
      .catch(() => {
        settled = true;
        void removeListener?.();
        reject(new Error('No se pudo abrir la página del campus.'));
      });
  });
}
