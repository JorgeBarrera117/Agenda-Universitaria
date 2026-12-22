import { useLiveQuery } from 'dexie-react-hooks';
import { campusRepository } from '../repositories/campusRepository';
import { isCampusLinkSupported } from '../services/campusDownload';
import { campusAutoState, type CampusAutoState } from '../utils/campusAuto';

export interface CampusConnectionInfo {
  /** Si se actualiza solo, le falta el enlace, falla o nunca se usó. */
  state: CampusAutoState;
  /** Cuándo se actualizó por última vez (ISO); sin valor, nunca se ha conectado. */
  lastImportAt?: string;
}

/** Cómo está el campus, para el menú de Ajustes. `undefined` mientras se lee. */
export function useCampusConnection(): CampusConnectionInfo | undefined {
  return useLiveQuery(async () => {
    const [connection, hasActivities] = await Promise.all([campusRepository.getConnection(), campusRepository.hasEvents()]);
    return { state: campusAutoState({ connection, hasActivities, linkSupported: isCampusLinkSupported() }), lastImportAt: connection?.lastImportAt };
  }, []);
}
