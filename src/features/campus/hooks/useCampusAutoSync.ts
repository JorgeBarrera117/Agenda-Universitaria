import { useEffect, useRef } from 'react';
import { toDateKey } from '../../../shared/utils/calendarDates';
import { campusRepository } from '../repositories/campusRepository';
import { downloadCampusCalendar, isCampusLinkSupported } from '../services/campusDownload';
import { toCampusEvent } from '../utils/campusActivities';
import { parseIcs } from '../utils/icsParser';
import { updateCampusBackgroundWatch } from '../services/campusBackgroundWatch';

/**
 * Fase 3 del ADR 019: con el enlace guardado, el campus se actualiza solo al abrir la app, al
 * volver a ella y cada hora mientras está abierta (en Windows también oculta en la bandeja).
 * Solo trae el calendario: el enunciado y los archivos siguen necesitando iniciar sesión.
 */

/** No se repite si la última actualización fue hace menos de esto (al volver a la app). */
const MIN_GAP_MS = 10 * 60 * 1000;
const EVERY_MS = 60 * 60 * 1000;
/** Avisos de Windows por actividades nuevas, como mucho (si son más, uno que las resume). */
const MAX_NOTICES = 3;

let isSyncing = false;

export interface CampusAutoSyncResult {
  created: { id: string; title: string }[];
  updated: number;
  /** Actividades que cambiaron de fecha, se retiraron o volvieron. */
  changes: number;
}

/** Actualiza el campus si toca. null = no se intentó (sin enlace, muy reciente u otra en curso). */
export async function syncCampusNow(force: boolean): Promise<CampusAutoSyncResult | null> {
  if (isSyncing || !isCampusLinkSupported()) return null;
  // Se marca antes de esperar nada: dos llamadas seguidas (al abrir) no descargan dos veces
  isSyncing = true;
  try {
    const connection = await campusRepository.getConnection();
    if (!connection?.url) return null;
    const last = connection.lastImportAt ? Date.parse(connection.lastImportAt) : 0;
    if (!force && Date.now() - last < MIN_GAP_MS) return null;
    let events;
    try {
      events = parseIcs(await downloadCampusCalendar(connection.url)).map(toCampusEvent);
    } catch (cause) {
      // Si lleva más de un día así, Ajustes y la campana lo dicen (campusAuto.ts)
      await campusRepository.markFailed(connection.url);
      throw cause;
    }
    const result = await campusRepository.importEvents(events, new Map(), 'link', toDateKey(new Date()), connection.url);
    return { created: result.createdEvents, updated: result.updated, changes: result.changes };
  } finally {
    isSyncing = false;
  }
}

interface CampusAutoSyncOptions {
  /** Aviso dentro de la app (si está a la vista). */
  onToast: (message: string) => void;
}

export function useCampusAutoSync({ onToast }: CampusAutoSyncOptions): void {
  const toastRef = useRef(onToast);
  useEffect(() => {
    toastRef.current = onToast;
  }, [onToast]);

  useEffect(() => {
    const run = async (force: boolean) => {
      let result: CampusAutoSyncResult | null = null;
      try {
        result = await syncCampusNow(force);
      } catch {
        // Sin internet o enlace vencido: se intenta en la próxima; el estudiante puede actualizar a mano en Ajustes
        return;
      }
      // Android: la revisión con la app cerrada conoce lo recién importado y no lo avisa otra vez
      void updateCampusBackgroundWatch();
      const created = result?.created ?? [];
      const changes = result?.changes ?? 0;
      if (created.length === 0) {
        // Fechas cambiadas o actividades retiradas: están en la bandeja del campus (ADR 048)
        if (changes > 0 && document.visibilityState === 'visible') {
          toastRef.current(changes === 1 ? 'Campus: hubo 1 cambio. Míralo en Agenda → Campus.' : `Campus: hubo ${changes} cambios. Míralos en Agenda → Campus.`);
        }
        return;
      }
      const desktop = window.electronAPI;
      if (document.visibilityState === 'hidden' && desktop?.showNotification) {
        // Windows con la ventana oculta: un aviso por actividad nueva (tocarlo abre su ficha)
        const notices = created.length > MAX_NOTICES ? [{ id: undefined, title: `${created.length} actividades nuevas en el campus` }] : created;
        for (const item of notices) {
          void desktop.showNotification({ title: item.id ? 'Nueva actividad del campus' : 'Campus virtual', body: item.title, eventId: item.id });
        }
        return;
      }
      toastRef.current(
        created.length === 1 ? `Campus: nueva actividad «${created[0].title}».` : `Campus: ${created.length} actividades nuevas en tu agenda.`
      );
    };

    void run(false);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run(false);
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => void run(true), EVERY_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, []);
}
