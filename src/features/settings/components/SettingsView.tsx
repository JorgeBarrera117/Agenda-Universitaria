import React, { useState, useEffect } from 'react';
import { Save } from 'lucide-react';
import { useAppSettings } from '../hooks/useAppSettings';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { BackupSection } from './BackupSection';
import { CampusSettings } from '../../campus/components/CampusSettings';
import { BackupScheduleSettings } from './BackupScheduleSettings';
import { DeviceTransferCard } from '../../transfer/components/DeviceTransferCard';
import { GeneralSettings } from './GeneralSettings';
import { SecuritySettings } from '../../security/components/SecuritySettings';
import { isLockEnabled } from '../../security/services/appLockService';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { useExitTransition, MOTION_EXIT_MS } from '../../../shared/hooks/useExitTransition';
import { useAppPermissions } from '../hooks/useAppPermissions';
import { useNotificationSettingsActions } from '../hooks/useNotificationSettingsActions';
import { ScheduleSettings } from './ScheduleSettings';
import { NotificationSettings } from './NotificationSettings';
import { MediaSettings } from './MediaSettings';
import { AboutSettings } from './AboutSettings';
import { ChangelogList } from './ChangelogSettings';
import { getLastUpdateCheck, UPDATE_CHECK_EVENT, type UpdateCheckResult } from '../../../shared/services/updateService';
import { PageHeader, PAGE_HEADER_PRIMARY_BUTTON } from '../../../shared/components/PageHeader';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { StudentProfileForm, type ProfileFields } from './StudentProfileForm';
import type { AppSettings } from '../types';
import type { ShowToast } from '../../../shared/components/ContextualToast';
import { WeatherPanels } from '../../weather/components/WeatherPanels';
import { formatBytes } from '../../../shared/utils/formatBytes';
import {
  APPEARANCE_CHILDREN,
  SUBVIEW_TITLES,
  type SettingsCategory,
} from '../utils/settingsMeta';
import { WallpaperSettingsSection } from './WallpaperSettingsSection';
import { SettingsMainMenu } from './SettingsMainMenu';
import { AppearanceSettingsSection } from './AppearanceSettingsSection';
import { MenusSettingsSection } from './MenusSettingsSection';
import { PermissionsSettingsSection } from './PermissionsSettingsSection';

export type { SettingsCategory } from '../utils/settingsMeta';

interface SettingsViewProps {
  onBack: () => void;
  onShowToast: ShowToast;
  /** Sub-página con la que abrir Ajustes (p. ej. las novedades desde el aviso "Lo nuevo"). */
  initialSubView?: SettingsCategory;
  /** Campus virtual abierto para pegar el enlace. */
  campusStartsWithLink?: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onBack,
  onShowToast,
  initialSubView,
  campusStartsWithLink = false,
}) => {
  const { settings, updateSettings, storageEstimate, refreshStorageEstimate } = useAppSettings();
  // Permisos del sistema (también en la ventana del primer inicio)
  const permissions = useAppPermissions();
  const { subjects } = useSubjects();
  const { slots } = useSchedule();

  const [query, setQuery] = useState('');
  const [activeSubView, setActiveSubView] = useState<SettingsCategory | null>(initialSubView ?? null);
  // Último resultado de la comprobación de versiones (la del arranque o la manual de la subvista)
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(() => getLastUpdateCheck());
  useEffect(() => {
    const onChecked = (event: Event) => setUpdateResult((event as CustomEvent<UpdateCheckResult>).detail);
    window.addEventListener(UPDATE_CHECK_EVENT, onChecked);
    return () => window.removeEventListener(UPDATE_CHECK_EVENT, onChecked);
  }, []);
  const {
    permissionStatus,
    openPermissionSettings,
    isTestingNotification,
    handleToggleNotifications,
    handleToggleSpecificNotification,
    handleRequestPermission,
    handleTestNotification,
  } = useNotificationSettingsActions({ settings, subjects, slots, updateSettings, onShowToast });

  // Sincronización de estado durante render sin efectos en cascada
  const [prevSemesterName, setPrevSemesterName] = useState(settings.semesterName);
  const [semesterInput, setSemesterInput] = useState(settings.semesterName);
  if (settings.semesterName !== prevSemesterName) {
    setPrevSemesterName(settings.semesterName);
    setSemesterInput(settings.semesterName);
  }

  // Sincronizar almacenamiento de forma asíncrona y segura
  useEffect(() => {
    void refreshStorageEstimate();
  }, [refreshStorageEstimate]);

  // Volver de una subvista al menú con animación de salida (sin corte a 0 ms)
  const subViewExit = useExitTransition(MOTION_EXIT_MS.sheet);
  // Cada sub-página abre desde arriba (si no, hereda el desplazamiento de la anterior y el título queda oculto)
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeSubView]);
  const closeSubView = () => subViewExit.runExit(() => setActiveSubView(null));
  // Mi perfil: cambios sin guardar y el aviso antes de salir
  const [profileDirty, setProfileDirty] = useState(false);
  const [confirmLeaveProfile, setConfirmLeaveProfile] = useState(false);
  /**
   * Salir de la subpágina:
   * - Las novedades cuelgan de "Acerca de la agenda": volver lleva ahí.
   * - Si Ajustes se abrió directo en esta subpágina (la foto de la barra superior o el aviso de
   *   respaldo), volver regresa a donde estaba el estudiante, no al menú de Ajustes.
   */
  const leaveSubView = () => {
    if (activeSubView === 'changelog') setActiveSubView('about');
    else if (activeSubView && APPEARANCE_CHILDREN.has(activeSubView)) setActiveSubView('appearance');
    else if (initialSubView && activeSubView === initialSubView) onBack();
    else closeSubView();
  };
  const backFromSubView = () => {
    if (activeSubView === 'profile' && profileDirty) {
      setConfirmLeaveProfile(true);
      return;
    }
    leaveSubView();
  };

  // Interceptar botón "Atrás" de Android / Navegador
  useBackButton(() => {
    if (activeSubView !== null) {
      backFromSubView();
      return true;
    }
    // Con una búsqueda escrita, Atrás la borra antes de salir de Ajustes
    if (query) {
      setQuery('');
      return true;
    }
    onBack();
    return true;
  }, BACK_PRIORITY.SETTINGS);

  const handleSaveProfile = (profile: ProfileFields) => {
    updateSettings({ ...settings, ...profile });
    setProfileDirty(false);
    setConfirmLeaveProfile(false);
    leaveSubView();
    onShowToast(profile.studentName ? `Perfil guardado. ¡Hola, ${profile.studentName.split(/\s+/)[0]}!` : 'Perfil guardado.');
  };

  // Manejador de guardado de semestre
  const handleSaveSemester = () => {
    const trimmed = semesterInput.trim() || 'Semestre Actual';
    updateSettings({ ...settings, semesterName: trimmed });
    onShowToast(`Semestre: ${trimmed}`);
  };

  // Manejador de vista inicial de horario
  const handleViewModeChange = (defaultView: AppSettings['defaultScheduleView']) => {
    updateSettings({ ...settings, defaultScheduleView: defaultView });
    onShowToast(`El horario se abrirá: ${defaultView === 'weekly' ? 'por semana' : defaultView === 'daily' ? 'por día' : 'según el tamaño de la pantalla'}`);
  };

  // Manejador de días lectivos visibles
  const handleVisibleDaysChange = (visibleDays: AppSettings['visibleDays']) => {
    updateSettings({ ...settings, visibleDays });
    onShowToast(`Días visibles: ${visibleDays === 'mon-fri' ? 'lunes a viernes' : visibleDays === 'mon-sat' ? 'lunes a sábado' : 'toda la semana'}`);
  };

  // Manejador de calidad de imagen
  const handleImageQualityChange = (imageQuality: AppSettings['imageQuality']) => {
    updateSettings({ ...settings, imageQuality });
    onShowToast(`Calidad de capturas: ${imageQuality === 'balanced' ? 'Equilibrada (720p)' : 'Alta nitidez (1080p)'}`);
  };

  // El estado del bloqueo vive aparte de los ajustes: se relee al volver al menú principal
  const lockActive = activeSubView === null && isLockEnabled();

  return (
    <div className="glass-legible relative text-[var(--color-md-on-surface)] pb-16 m3-view-enter">
      {/* El menú de Ajustes ocupa en PC el mismo ancho (centrado) que los apartados (CONTENT_MAX_WIDTH_CLASS),
          con sus grupos en dos columnas.
          Las subpáginas (formularios) siguen en la columna de 768 px centrada: las filas no se estiran */}
      <div className={`w-full mx-auto pt-1 sm:pt-3 lg:pt-0 space-y-3 ${activeSubView === null ? 'max-w-3xl lg:max-w-[1760px]' : 'max-w-3xl'}`}>

        {/* =========================================================================
            VISTA 1: MENÚ PRINCIPAL COMPACTO DE AJUSTES (ESTILO TELEGRAM / WHATSAPP)
           ========================================================================= */}
        {activeSubView === null ? (
          <SettingsMainMenu
            settings={settings}
            query={query}
            onQueryChange={setQuery}
            lockActive={lockActive}
            permissionsLoaded={permissions.loaded}
            pendingPermissionsCount={permissions.pendingCount}
            pendingRecommendedCount={permissions.pendingRecommendedCount}
            updateResult={updateResult}
            onBack={onBack}
            onOpenSubView={setActiveSubView}
          />
        ) : (
          /* =========================================================================
             VISTA 2: SUB-PÁGINAS DEDICADAS (FOCALIZADAS, LIMPIAS Y COMPACTAS)
             ========================================================================= */
          <div className={`space-y-3 ${subViewExit.isClosing ? 'm3-sheet-exit' : 'm3-tab-enter-right'}`}>
            {/* Cabecera de la sub-página, fija al hacer scroll */}
            <PageHeader
              title={SUBVIEW_TITLES[activeSubView]}
              subtitle={activeSubView === 'changelog' ? 'Acerca de la agenda' : APPEARANCE_CHILDREN.has(activeSubView) ? 'Apariencia y tema' : 'Ajustes'}
              onBack={backFromSubView}
              backLabel={
                activeSubView === 'changelog'
                  ? 'Regresar a Acerca de la agenda'
                  : APPEARANCE_CHILDREN.has(activeSubView)
                    ? 'Regresar a Apariencia y tema'
                    : 'Regresar a Ajustes'
              }
              actions={
                activeSubView === 'profile' ? (
                  <button type="submit" form="student-profile-form" disabled={!profileDirty} className={PAGE_HEADER_PRIMARY_BUTTON}>
                    <Save className="h-4 w-4" aria-hidden="true" />
                    Guardar
                  </button>
                ) : undefined
              }
            />

            {/* ---------------- PERMISOS ---------------- */}
            {activeSubView === 'permissions' && <PermissionsSettingsSection permissions={permissions} />}

            {/* ---------------- SUB-VISTA 1: APARIENCIA, PALETA Y TARJETAS ---------------- */}
            {(activeSubView === 'appearance' || activeSubView === 'colors' || activeSubView === 'cards') && (
              <AppearanceSettingsSection
                subView={activeSubView}
                settings={settings}
                updateSettings={updateSettings}
                onOpenSubView={setActiveSubView}
                onShowToast={onShowToast}
              />
            )}

            {/* Papel tapiz: el sello de tu agenda (galería, temporada y ajustes finos) */}
            {activeSubView === 'wallpaper' && (
              <WallpaperSettingsSection
                settings={settings}
                updateSettings={updateSettings}
                onShowToast={onShowToast}
              />
            )}

            {/* ---------------- SUB-VISTA 2: SEMESTRE Y HORARIO ---------------- */}
            {activeSubView === 'profile' && (
              <StudentProfileForm
                initialValues={{
                  studentName: settings.studentName,
                  careerName: settings.careerName,
                  semesterGoal: settings.semesterGoal,
                  studentAvatarUrl: settings.studentAvatarUrl,
                  avatarAccessory: settings.avatarAccessory,
                  avatarBackdrop: settings.avatarBackdrop,
                  studentStatusMode: settings.studentStatusMode,
                  studentCustomStatus: settings.studentCustomStatus,
                }}
                onSave={handleSaveProfile}
                formId="student-profile-form"
                onDirtyChange={setProfileDirty}
              />
            )}

            {activeSubView === 'schedule' && (
              <ScheduleSettings
                settings={settings}
                slots={slots}
                activeSubjects={subjects.filter((subject) => !subject.isArchived).length}
                semesterInput={semesterInput}
                onSemesterInputChange={setSemesterInput}
                onSaveSemester={handleSaveSemester}
                onViewModeChange={handleViewModeChange}
                onVisibleDaysChange={handleVisibleDaysChange}
                onShowToast={onShowToast}
              />
            )}

            {/* ---------------- SUB-VISTA 3: NOTIFICACIONES ---------------- */}
            {activeSubView === 'notifications' && (
              <NotificationSettings
                settings={settings}
                subjects={subjects}
                slots={slots}
                permissionStatus={permissionStatus}
                onOpenPermissionSettings={openPermissionSettings}
                isTesting={isTestingNotification}
                onToggleNotifications={(enabled) => void handleToggleNotifications(enabled)}
                onToggleSpecific={(key) => void handleToggleSpecificNotification(key)}
                onRequestPermission={() => void handleRequestPermission()}
                onTestNotification={() => void handleTestNotification()}
                onUpdate={(partial) => updateSettings(partial)}
              />
            )}

            {/* ---------------- SUB-VISTA 4: FOTOGRAFÍAS Y PIZARRAS ---------------- */}
            {activeSubView === 'media' && (
              <MediaSettings imageQuality={settings.imageQuality} onImageQualityChange={handleImageQualityChange} />
            )}

            {/* ---------------- SUB-VISTA 5: DATOS Y RESPALDOS ---------------- */}
            {activeSubView === 'general' && <GeneralSettings />}

            {activeSubView === 'campus' && <CampusSettings onShowToast={onShowToast} startWithLink={campusStartsWithLink} />}

            {activeSubView === 'weather' && <WeatherPanels />}

            {activeSubView === 'security' && <SecuritySettings onShowToast={onShowToast} />}

            {/* Datos: primero el estado de tus copias (posición serial), después guardar y restaurar,
                y al final pasar los datos a otro dispositivo */}
            {activeSubView === 'backup' && (
              <BackupScheduleSettings
                usedLabel={typeof storageEstimate.usedMB === 'number' ? formatBytes(storageEstimate.usedMB * 1024 * 1024) : undefined}
              />
            )}
            {activeSubView === 'backup' && (
              <BackupSection
                onShowToast={onShowToast}
                refreshStorageEstimate={refreshStorageEstimate}
              />
            )}
            {activeSubView === 'backup' && <DeviceTransferCard onShowToast={onShowToast} />}

            {/* ---------------- SUB-VISTA 6: ACERCA DE LA AGENDA (con actualizaciones) ---------------- */}
            {activeSubView === 'about' && (
              <AboutSettings
                updateResult={updateResult}
                onUpdateResult={setUpdateResult}
                onOpenChangelog={() => setActiveSubView('changelog')}
                onShowToast={onShowToast}
              />
            )}

            {/* ---------------- SUB-VISTA 7: NOVEDADES DE LA VERSIÓN ---------------- */}
            {activeSubView === 'changelog' && <ChangelogList />}

            {/* Menús (ADR 040): el de arriba y el de abajo en una sola página, cada uno con su título */}
            {activeSubView === 'menus' && (
              <MenusSettingsSection settings={settings} updateSettings={updateSettings} />
            )}
          </div>
        )}
      </div>

      {/* Mi perfil: salir con cambios sin guardar */}
      <ConfirmDialog
        isOpen={confirmLeaveProfile}
        title="¿Salir sin guardar?"
        cancelLabel="Seguir editando"
        tone="primary"
        confirmLabel="Guardar y salir"
        confirmIcon={<Save className="h-4 w-4" aria-hidden="true" />}
        onConfirm={() => {
          const form = document.getElementById('student-profile-form');
          if (form instanceof HTMLFormElement) form.requestSubmit();
        }}
        onCancel={() => setConfirmLeaveProfile(false)}
        secondaryAction={{
          label: 'Salir sin guardar',
          onClick: () => {
            setConfirmLeaveProfile(false);
            setProfileDirty(false);
            leaveSubView();
          },
        }}
      >
        Cambiaste tu perfil y aún no lo guardaste. Si sales ahora, se perderán esos cambios.
      </ConfirmDialog>
    </div>
  );
};
