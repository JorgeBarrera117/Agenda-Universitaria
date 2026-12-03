import { useLiveQuery } from 'dexie-react-hooks';
import { campusRepository } from '../repositories/campusRepository';
import { campusDayUrl } from '../services/campusDownload';
import { groupActivities, type CampusActivity } from '../utils/campusActivities';

export interface CampusActivityInfo {
  activity: CampusActivity;
  /** Nombre del curso en el campus, si se identificó con la sesión del estudiante. */
  courseName?: string;
  /** La actividad en el campus o, si no se conoce, su día en el calendario del campus. */
  campusUrl: string | null;
}

/** Lo que mandó el campus para un evento de la agenda (undefined si no vino de allí). */
export function useCampusActivity(eventId: string): CampusActivityInfo | undefined {
  return useLiveQuery(async () => {
    const activity = groupActivities(await campusRepository.getEventsOf(eventId))[0];
    if (!activity) return undefined;
    const [course, connection] = await Promise.all([
      activity.course ? campusRepository.getCourse(activity.course) : undefined,
      campusRepository.getConnection(),
    ]);
    return {
      activity,
      courseName: course?.name,
      campusUrl: activity.url ?? (connection?.url ? campusDayUrl(connection.url, activity) : null),
    };
  }, [eventId]);
}
