import { useLiveQuery } from 'dexie-react-hooks';
import { campusRepository } from '../repositories/campusRepository';
import { groupActivities, type CampusActivity } from '../utils/campusActivities';

/** Lo que mandó el campus para un evento de la agenda (undefined si no vino de allí). */
export function useCampusActivity(eventId: string): CampusActivity | undefined {
  return useLiveQuery(async () => groupActivities(await campusRepository.getEventsOf(eventId))[0], [eventId]);
}
