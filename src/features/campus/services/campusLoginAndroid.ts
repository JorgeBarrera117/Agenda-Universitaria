import type { ElectronCampusLoginResult } from '../../../electron';
import { CampusBrowser, type CampusBrowserEvent } from '../../../shared/plugins/campusBrowser';
// Las mismas funciones que usa Windows: se ejecutan dentro de la página del campus
import pageScripts from '../../../../electron/campusPageScripts.cjs?raw';
import { campusBase, cleanCourses, cleanEvents, cleanPages, MAX_IDS, pagesToRead, uidHostOf } from '../utils/campusSessionData';

/**
 * Android: lee el campus con la sesión del estudiante en la pantalla nativa (CampusBrowserPlugin).
 *
 * Mientras esa pantalla está abierta, Android duerme esta ventana: por eso toda la lectura ocurre
 * dentro de la página del campus (readEverythingInPage) y la pantalla nativa avisa con el
 * resultado. Aquí solo se valida, se cierra la sesión y se cierra la pantalla.
 */

/** Texto que la pantalla nativa ejecuta en cada página del campus que carga. */
function readerScript(base: string, eventIds: readonly number[]): string {
  const args = JSON.stringify([base, eventIds, Math.floor(Date.now() / 1000)]);
  return `(function(){var module={exports:{}};${pageScripts}\nreturn module.exports.readEverythingInPage.apply(null,${args});})()`;
}

const logoutScript = (base: string) => `(function(){var module={exports:{}};${pageScripts}\nmodule.exports.logoutInPage(${JSON.stringify(base)});return 1;})()`;

interface PageResult {
  status?: unknown;
  url?: unknown;
  courses?: unknown;
  wwwroot?: unknown;
  events?: unknown;
  pages?: unknown;
}

export function readCampusSessionAndroid(baseValue: string, eventIdsValue: readonly number[]): Promise<ElectronCampusLoginResult> {
  const base = campusBase(baseValue);
  if (!base) return Promise.reject(new Error('La dirección del campus no es válida.'));
  const eventIds = eventIdsValue.filter((id) => Number.isInteger(id) && id > 0).slice(0, MAX_IDS);

  return new Promise((resolve, reject) => {
    let settled = false;
    let removeListener: (() => Promise<void>) | null = null;

    const finish = async (result: ElectronCampusLoginResult, logout: boolean) => {
      if (settled) return;
      settled = true;
      if (logout) await CampusBrowser.evaluate({ script: logoutScript(base) }).catch(() => undefined);
      // La pantalla espera un momento antes de cerrarse para que la salida del campus termine
      await CampusBrowser.close({ url: base }).catch(() => undefined);
      await removeListener?.();
      resolve(result);
    };

    const onResult = (value: string | undefined) => {
      let page: PageResult | null = null;
      try {
        const parsed: unknown = value ? JSON.parse(value) : null;
        page = parsed && typeof parsed === 'object' ? (parsed as PageResult) : null;
      } catch {
        page = null;
      }
      if (!page || page.status !== 'ok') {
        void finish({ status: page?.status === 'timeout' ? 'unreachable' : 'unsupported' }, true);
        return;
      }
      const courses = cleanCourses(page.courses);
      const uidHost = uidHostOf(page.wwwroot, base);
      if (!uidHost) {
        void finish({ status: 'ok', courses, events: [], pages: [], uidHost: '' }, true);
        return;
      }
      const events = cleanEvents(page.events, base);
      const urls = pagesToRead(events, Date.now() / 1000);
      void finish({ status: 'ok', courses, events, pages: cleanPages(page.pages, urls), uidHost }, true);
    };

    const onEvent = (event: CampusBrowserEvent) => {
      if (settled) return;
      if (event.type === 'result') onResult(event.value);
      else if (event.type === 'failed') void finish({ status: 'unreachable' }, false);
      else if (event.type === 'closed') {
        // Cerrada por el estudiante (o por el sistema): no hay nada que leer
        settled = true;
        void removeListener?.();
        resolve({ status: 'closed' });
      }
    };

    CampusBrowser.addListener('campusBrowser', onEvent)
      .then((handle) => {
        removeListener = () => handle.remove();
        return CampusBrowser.open({ url: `${base}/my/`, base, script: readerScript(base, eventIds), busyText: 'Leyendo tus cursos y actividades…' });
      })
      .catch(() => {
        settled = true;
        void removeListener?.();
        reject(new Error('No se pudo abrir la página del campus.'));
      });
  });
}
