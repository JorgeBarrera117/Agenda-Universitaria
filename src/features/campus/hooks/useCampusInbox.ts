import { useLiveQuery } from 'dexie-react-hooks';
import { campusRepository } from '../repositories/campusRepository';

export interface CampusInbox {
  /** El estudiante conectó su campus o importó un archivo: se ofrece la sección Campus. */
  hasCampus: boolean;
  unread: number;
}

const EMPTY: CampusInbox = { hasCampus: false, unread: 0 };

/** Lo mínimo de la bandeja del campus para el selector de la Agenda y el resumen del día. */
export function useCampusInbox(): CampusInbox {
  return useLiveQuery(
    async () => {
      const [connection, news, hasEvents] = await Promise.all([
        campusRepository.getConnection(),
        campusRepository.getNews(),
        campusRepository.hasEvents(),
      ]);
      const unread = news.filter((item) => !item.readAt);
      return {
        hasCampus: Boolean(connection?.url || connection?.lastImportAt || hasEvents),
        unread: unread.length,
      };
    },
    [],
    EMPTY
  );
}
