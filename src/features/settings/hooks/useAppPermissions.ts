import { useCallback, useEffect, useState } from 'react';
import {
  APP_PERMISSIONS,
  checkAppPermission,
  openAppPermissionSettings,
  requestAppPermission,
  type AppPermissionId,
  type AppPermissionInfo,
  type AppPermissionStatus,
} from '../services/appPermissions';

export interface AppPermissionItem extends AppPermissionInfo {
  status: AppPermissionStatus;
}

/**
 * Estado de los permisos de la agenda. Se vuelve a leer al regresar a la app (el estudiante pudo
 * cambiarlos en los ajustes del sistema). Los que no aplican en esta plataforma no se devuelven.
 */
export function useAppPermissions() {
  const [statuses, setStatuses] = useState<Partial<Record<AppPermissionId, AppPermissionStatus>>>({});
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<AppPermissionId | null>(null);

  const refresh = useCallback(async () => {
    const entries = await Promise.all(APP_PERMISSIONS.map(async ({ id }) => [id, await checkAppPermission(id)] as const));
    setStatuses(Object.fromEntries(entries));
    setLoaded(true);
  }, []);

  useEffect(() => {
    // Primera lectura y al volver a la app (p. ej. desde los ajustes del sistema)
    const timer = window.setTimeout(() => void refresh(), 0);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [refresh]);

  const request = useCallback(async (id: AppPermissionId): Promise<AppPermissionStatus> => {
    setBusy(id);
    try {
      const status = await requestAppPermission(id);
      setStatuses((current) => ({ ...current, [id]: status }));
      // Con las notificaciones recién activadas, los avisos de clases y agenda se programan ya
      if (id === 'notifications' && status === 'granted') window.dispatchEvent(new CustomEvent('agenda_settings_updated'));
      return status;
    } finally {
      setBusy(null);
    }
  }, []);

  const openSettings = useCallback(async (id: AppPermissionId) => {
    try {
      await openAppPermissionSettings(id);
    } catch (err) {
      console.warn('Ajustes del sistema:', err);
    }
  }, []);

  const items: AppPermissionItem[] = APP_PERMISSIONS.flatMap((info) => {
    const status = statuses[info.id];
    return status && status !== 'unsupported' ? [{ ...info, status }] : [];
  });
  const pending = items.filter((item) => item.status !== 'granted' && item.status !== 'missing');
  const pendingCount = pending.length;
  const pendingRecommendedCount = pending.filter((item) => item.recommended).length;

  return { items, loaded, busy, pendingCount, pendingRecommendedCount, refresh, request, openSettings };
}
