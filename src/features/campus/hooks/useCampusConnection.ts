import { useLiveQuery } from 'dexie-react-hooks';
import { campusRepository } from '../repositories/campusRepository';

export interface CampusConnectionInfo {
  connected: boolean;
  /** Cuándo se actualizó por última vez (ISO); sin valor, nunca se ha conectado. */
  lastImportAt?: string;
}

/** Si el campus está conectado, para el menú de Ajustes. `undefined` mientras se lee. */
export function useCampusConnection(): CampusConnectionInfo | undefined {
  return useLiveQuery(async () => {
    const connection = await campusRepository.getConnection();
    return { connected: Boolean(connection?.url || connection?.lastImportAt), lastImportAt: connection?.lastImportAt };
  }, []);
}
