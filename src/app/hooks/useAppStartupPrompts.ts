import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangelogEntry } from '../../shared/constants/changelog';
import type { UpdateInfo } from '../../shared/services/updateService';
import type { AppSettings } from '../../features/settings/types';
import type { SettingsCategory } from '../../features/settings/components/SettingsView';
import type { ToastAction } from '../../shared/components/ContextualToast';
import { isComputer, isPerformanceModeAuto } from '../../shared/utils/deviceProfile';

/** Cada cuánto se vuelve a buscar una versión nueva al regresar a la agenda. */
const UPDATE_RECHECK_MS = 6 * 60 * 60 * 1000;
/** Ya se avisó de que el Modo Ultra Fluidez se encendió solo. */
const LIGHT_MODE_NOTICE_KEY = 'agenda_light_mode_notice_v1';

interface UseAppStartupPromptsOptions {
  settings: AppSettings;
  showToast: (message: string, action?: ToastAction) => void;
  openSettingsCategory: (category: SettingsCategory) => void;
}

/**
 * Coordina los avisos diferidos al abrir la app (permisos en el primer inicio, novedades tras
 * actualizar, nueva versión disponible y copia de seguridad semanal / recordatorio).
 */
export function useAppStartupPrompts({ settings, showToast, openSettingsCategory }: UseAppStartupPromptsOptions) {
  const [whatsNew, setWhatsNew] = useState<ChangelogEntry[]>([]);
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void import('../../shared/services/whatsNewService').then(({ getUnseenChangelog }) => {
        const entries = getUnseenChangelog();
        if (!cancelled && entries.length > 0) setWhatsNew(entries);
      });
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  const closeWhatsNew = useCallback(() => setWhatsNew([]), []);

  const [showPermissionsIntro, setShowPermissionsIntro] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void import('../../features/settings/services/appPermissions').then(({ shouldOfferPermissionsIntro }) => {
        if (!cancelled && shouldOfferPermissionsIntro()) setShowPermissionsIntro(true);
      });
    }, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  const closePermissionsIntro = useCallback(() => {
    setShowPermissionsIntro(false);
    void import('../../features/settings/services/appPermissions').then(({ markPermissionsIntroDone }) => markPermissionsIntroDone());
  }, []);

  const openChangelogFromWhatsNew = useCallback(() => {
    setWhatsNew([]);
    openSettingsCategory('changelog');
  }, [openSettingsCategory]);

  const [pendingUpdate, setPendingUpdate] = useState<UpdateInfo | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!navigator.onLine) return;
      void import('../../shared/services/updateService').then(async (updates) => {
        const result = await updates.checkForUpdates();
        if (
          result.status === 'available' &&
          updates.updateUrlFor(result.info) &&
          !updates.isUpdateDismissedToday(result.info.latestVersion)
        ) {
          setPendingUpdate(result.info);
        }
      });
    }, 3000);
    // En Windows la agenda pasa días abierta junto al reloj: al volver se comprueba de nuevo y lo que
    // haya aparece en la campana, sin interrumpir con la ventana
    let lastCheck = Date.now();
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - lastCheck < UPDATE_RECHECK_MS) return;
      lastCheck = Date.now();
      void import('../../shared/services/updateService').then((updates) => updates.checkForUpdates());
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // El Modo Ultra Fluidez se encendió solo en una computadora modesta: se dice una vez, porque cambia
  // el aspecto de la app. Espera a que se cierren «Lo nuevo» o los permisos para que se alcance a leer
  const lightModeAuto = isPerformanceModeAuto(settings) && isComputer();
  useEffect(() => {
    if (!lightModeAuto || localStorage.getItem(LIGHT_MODE_NOTICE_KEY)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || document.querySelector('[aria-modal="true"]')) return;
      window.clearInterval(timer);
      localStorage.setItem(LIGHT_MODE_NOTICE_KEY, '1');
      showToast('Activamos el Modo Ultra Fluidez para que la agenda vaya más rápida en este equipo.', {
        label: 'Ver',
        onClick: () => openSettingsCategory('appearance'),
      });
    }, 3000);
    return () => window.clearInterval(timer);
  }, [lightModeAuto, showToast, openSettingsCategory]);

  const [backupReminder, setBackupReminder] = useState<{ daysWithoutBackup: number | null } | null>(null);
  const backupSettingsRef = useRef(settings);
  useEffect(() => {
    backupSettingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void import('../../shared/services/backupScheduleService').then(async (backup) => {
        const current = backupSettingsRef.current;
        try {
          const saved = await backup.runAutoBackupIfDue(current);
          if (saved) {
            showToast(`Copia de seguridad semanal guardada en ${saved.location}.`);
            return;
          }
        } catch (err) {
          console.warn('No se pudo hacer la copia automática:', err);
        }
        const reminder = await backup.getBackupReminder(current);
        if (reminder) setBackupReminder(reminder);
      });
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [showToast]);

  const closeBackupReminder = useCallback(() => {
    void import('../../shared/services/backupScheduleService').then((backup) => backup.markBackupReminderShown());
    setBackupReminder(null);
  }, []);

  const openBackupFromReminder = useCallback(() => {
    closeBackupReminder();
    openSettingsCategory('backup');
  }, [closeBackupReminder, openSettingsCategory]);

  const closeUpdateForToday = useCallback(() => {
    if (pendingUpdate) {
      const version = pendingUpdate.latestVersion;
      void import('../../shared/services/updateService').then((updates) => updates.dismissUpdateForToday(version));
    }
    setPendingUpdate(null);
  }, [pendingUpdate]);

  const downloadPendingUpdate = useCallback(() => {
    if (!pendingUpdate) return;
    const info = pendingUpdate;
    closeUpdateForToday();
    void import('../../shared/services/updateService').then(async (updates) => {
      const url = updates.updateUrlFor(info);
      if (!url) return;
      try {
        await updates.openDownloadUrl(url);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'No se pudo abrir la descarga.');
      }
    });
  }, [pendingUpdate, closeUpdateForToday, showToast]);

  return {
    whatsNew,
    closeWhatsNew,
    showPermissionsIntro,
    closePermissionsIntro,
    openChangelogFromWhatsNew,
    pendingUpdate,
    closeUpdateForToday,
    downloadPendingUpdate,
    backupReminder,
    closeBackupReminder,
    openBackupFromReminder,
  };
}
