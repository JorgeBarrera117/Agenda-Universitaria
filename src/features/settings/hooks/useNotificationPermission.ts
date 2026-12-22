import { useCallback, useEffect, useState } from 'react';
import { checkAppPermission, openAppPermissionSettings, requestAppPermission, type AppPermissionStatus } from '../services/appPermissions';

/**
 * Permiso de notificaciones de este equipo, para la campana y Ajustes. Se vuelve a leer al regresar a
 * la app (se pudo cambiar en el navegador o en los ajustes del sistema) y cuando otra pantalla lo pide.
 * null: todavía no se sabe.
 */
export function useNotificationPermission() {
  const [status, setStatus] = useState<AppPermissionStatus | null>(null);

  const refresh = useCallback(async () => {
    const current = await checkAppPermission('notifications');
    setStatus(current);
    return current;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    const onReturn = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    window.addEventListener('agenda_settings_updated', onReturn);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('agenda_settings_updated', onReturn);
    };
  }, [refresh]);

  /** Lo pide si se puede. true: quedó concedido. */
  const request = useCallback(async (): Promise<boolean> => {
    const current = await requestAppPermission('notifications');
    setStatus(current);
    // Los avisos se programan ya y las demás pantallas vuelven a mirar el permiso
    if (current === 'granted') window.dispatchEvent(new CustomEvent('agenda_settings_updated'));
    return current === 'granted';
  }, []);

  const openSettings = useCallback(() => {
    void openAppPermissionSettings('notifications').catch(console.warn);
  }, []);

  return { status, refresh, request, openSettings };
}
