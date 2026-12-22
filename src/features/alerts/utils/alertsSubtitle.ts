import type { useAlertCenter } from '../hooks/useAlertCenter';
import { nextAlertLabel } from './alertCenter';

/** La cabecera de «Avisos» dice cómo está: apagado, sin permiso o cuándo suena el próximo. */
export function alertsSubtitle(center: ReturnType<typeof useAlertCenter>): string {
  const { status } = center.permission;
  if (!center.notificationsEnabled) return 'Notificaciones apagadas';
  if (status !== null && status !== 'granted') return 'Falta el permiso para avisar';
  return center.isLoading ? 'Próximos 7 días' : nextAlertLabel(center.groups, center.todayKey, center.settings.timeFormat);
}
