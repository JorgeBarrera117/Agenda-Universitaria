import React, { useState, useEffect } from 'react';
import {
  Sun,
  Moon,
  Monitor,
  BellRing,
  LockKeyhole,
  Clock,
  Calendar,
  Camera,
  Database,
  GraduationCap,
  Info,
  Save,
  Sparkles,
  ShieldCheck,
  Palette,
  Image as ImageIcon,
  Layers,
  PanelTop,
} from 'lucide-react';
import { useAppSettings } from '../hooks/useAppSettings';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { NotificationService } from '../../../shared/services/notificationService';
import { BackupSection } from './BackupSection';
import { CampusSettings } from '../../campus/components/CampusSettings';
import { BackupScheduleSettings } from './BackupScheduleSettings';
import { DeviceTransferCard } from '../../transfer/components/DeviceTransferCard';
import { GeneralSettings } from './GeneralSettings';
import { SecuritySettings } from '../../security/components/SecuritySettings';
import { isLockEnabled } from '../../security/services/appLockService';
import { applyTheme, paletteDisplayName } from '../../../shared/utils/theme';
import { APP_INFO } from '../../../shared/constants/appInfo';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { useExitTransition, MOTION_EXIT_MS } from '../../../shared/hooks/useExitTransition';
import { SettingsCard, SettingsGroup, SettingsRow, SettingsSectionTitle, SettingsStack } from './SettingsPrimitives';
import { PermissionsList } from './PermissionsList';
import { useAppPermissions } from '../hooks/useAppPermissions';
import { ScheduleSettings } from './ScheduleSettings';
import { NotificationSettings } from './NotificationSettings';
import { MediaSettings } from './MediaSettings';
import { AboutSettings } from './AboutSettings';
import { ChangelogList } from './ChangelogSettings';
import { getLastUpdateCheck, UPDATE_CHECK_EVENT, type UpdateCheckResult } from '../../../shared/services/updateService';
import { PageHeader, PAGE_HEADER_PRIMARY_BUTTON } from '../../../shared/components/PageHeader';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { StudentCredential } from './StudentCredential';
import { CardFinishSection, NavBarColorSection, NavBarLayoutSection, PerformanceModeSection, ThemeColorSection, ThemeModeSection } from './ThemeStudio';
import { AreaTonesSection, ColorProfileSection } from './ColorProfileSection';
import { withColorProfile, type ColorProfile } from '../colorProfiles';
import { PALETTE_AREA_TONES, areaTonesName, type AreaToneSet } from '../../../shared/utils/areaTones';
import { StudentProfileForm, type ProfileFields } from './StudentProfileForm';
import type { AppSettings, CardSurfaceStyle, CustomPaletteSettings, MaterialColorTheme } from '../types';
import { useNavState } from '../../../shared/hooks/useNavState';
import {
  APPEARANCE_CHILDREN,
  CARD_SURFACE_OPTIONS,
  SUBVIEW_TITLES,
  getWallpaperSummary,
  type SettingsCategory,
} from '../utils/settingsMeta';
import { WallpaperSettingsSection } from './WallpaperSettingsSection';

export type { SettingsCategory } from '../utils/settingsMeta';

interface SettingsViewProps {
  onBack: () => void;
  onShowToast: (message: string) => void;
  /** Sub-página con la que abrir Ajustes (p. ej. las novedades desde el aviso "Lo nuevo"). */
  initialSubView?: SettingsCategory;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onBack,
  onShowToast,
  initialSubView,
}) => {
  const { settings, updateSettings, storageEstimate, refreshStorageEstimate } = useAppSettings();
  // Permisos del sistema (también en la ventana del primer inicio)
  const permissions = useAppPermissions();
  const { subjects } = useSubjects();
  const { slots } = useSchedule();

  const [activeSubView, setActiveSubView, setActiveSubViewNow] = useNavState<SettingsCategory | null>(initialSubView ?? null);
  // Último resultado de la comprobación de versiones (la del arranque o la manual de la subvista)
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(() => getLastUpdateCheck());
  useEffect(() => {
    const onChecked = (event: Event) => setUpdateResult((event as CustomEvent<UpdateCheckResult>).detail);
    window.addEventListener(UPDATE_CHECK_EVENT, onChecked);
    return () => window.removeEventListener(UPDATE_CHECK_EVENT, onChecked);
  }, []);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isTestingNotification, setIsTestingNotification] = useState(false);

  // Sincronización de estado durante render sin efectos en cascada
  const [prevSemesterName, setPrevSemesterName] = useState(settings.semesterName);
  const [semesterInput, setSemesterInput] = useState(settings.semesterName);
  if (settings.semesterName !== prevSemesterName) {
    setPrevSemesterName(settings.semesterName);
    setSemesterInput(settings.semesterName);
  }

  // Sincronizar permisos y almacenamiento de forma asíncrona y segura
  useEffect(() => {
    void refreshStorageEstimate();
    void NotificationService.checkPermissions().then(setHasPermission);
  }, [refreshStorageEstimate]);

  // Volver de una subvista al menú con animación de salida (sin corte a 0 ms)
  const subViewExit = useExitTransition(MOTION_EXIT_MS.sheet);
  // Cada sub-página abre desde arriba (si no, hereda el desplazamiento de la anterior y el título queda oculto)
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeSubView]);
  const closeSubView = () => subViewExit.runExit(() => setActiveSubViewNow(null));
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
    onBack();
    return true;
  }, BACK_PRIORITY.SETTINGS);

  // Manejador de cambio de tema instantáneo (Modo Claro / Oscuro / Sistema)
  const handleThemeChange = (newTheme: AppSettings['theme']) => {
    applyTheme(newTheme, settings.colorPalette, settings.customPalette);
    updateSettings({ ...settings, theme: newTheme });
    onShowToast(`Tema cambiado a: ${newTheme === 'dark' ? 'Oscuro' : newTheme === 'light' ? 'Claro' : 'Automático'}`);
  };

  // Manejador de cambio de paleta dinámica Material You
  const handleColorPaletteChange = (newPalette: MaterialColorTheme) => {
    applyTheme(settings.theme, newPalette, settings.customPalette);
    // Elegir una paleta suelta pinta también los apartados con ella (ADR 041)
    updateSettings({ ...settings, colorPalette: newPalette, areaTones: PALETTE_AREA_TONES });
    onShowToast(`Paleta ${paletteDisplayName(newPalette)}: los apartados toman su color`);
  };

  // Paleta propia creada en Temas: se guarda ya calculada y queda seleccionada
  const handleCustomPaletteApply = (customPalette: CustomPaletteSettings) => {
    applyTheme(settings.theme, 'custom', customPalette);
    updateSettings({ colorPalette: 'custom', customPalette, areaTones: PALETTE_AREA_TONES });
    onShowToast('Tu paleta está aplicada.');
  };

  // Resumen del papel tapiz para su fila en Apariencia
  const wallpaperSummary = getWallpaperSummary(settings);

  const handlePerformanceModeChange = (performanceMode: boolean) => {
    updateSettings({ ...settings, performanceMode, performanceModeChosen: true });
    onShowToast(performanceMode ? 'Modo Ultra Fluidez activado.' : 'Modo Ultra Fluidez desactivado.');
  };

  // Perfil de colores: paleta, tonos de los apartados y color de los menús de una vez
  const handleColorProfileChange = (profile: ColorProfile) => {
    applyTheme(settings.theme, profile.palette, settings.customPalette);
    updateSettings(withColorProfile(settings, profile));
    onShowToast(`Perfil de colores: ${profile.name}`);
  };

  const handleAreaTonesChange = (areaTones: AreaToneSet) => {
    updateSettings({ ...settings, areaTones });
    onShowToast(areaTones === PALETTE_AREA_TONES ? 'Los apartados toman el color de tu paleta' : `Colores de los apartados: ${areaTonesName(areaTones)}`);
  };

  const handleNavBarColorChange = (navBarColor: string | undefined) => {
    updateSettings({ ...settings, navBarColor });
    onShowToast(navBarColor ? 'Menú de abajo: color propio' : 'Menú de abajo: color automático');
  };

  const handleTopBarColorChange = (topBarColor: string | undefined) => {
    updateSettings({ ...settings, topBarColor });
    onShowToast(topBarColor ? 'Menú de arriba: color propio' : 'Menú de arriba: color automático');
  };

  const handleCardSurfaceChange = (cardSurfaceStyle: CardSurfaceStyle) => {
    updateSettings({ ...settings, cardSurfaceStyle });
    const option = CARD_SURFACE_OPTIONS.find((o) => o.id === cardSurfaceStyle);
    onShowToast(`Acabado de tarjetas: ${option?.label ?? cardSurfaceStyle}`);
  };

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
    onShowToast('Periodo académico actualizado.');
  };

  // Manejador de vista inicial de horario
  const handleViewModeChange = (defaultView: AppSettings['defaultScheduleView']) => {
    updateSettings({ ...settings, defaultScheduleView: defaultView });
    onShowToast(`Vista inicial de horario: ${defaultView === 'weekly' ? 'Semanal' : 'Por día'}`);
  };

  // Manejador de días lectivos visibles
  const handleVisibleDaysChange = (visibleDays: AppSettings['visibleDays']) => {
    updateSettings({ ...settings, visibleDays });
    onShowToast('Días de cursada actualizados.');
  };

  // Manejador de switch de notificaciones
  const handleToggleNotifications = async (enabled: boolean) => {
    const updated = { ...settings, notificationsEnabled: enabled };
    updateSettings(updated);

    if (enabled) {
      const granted = await NotificationService.checkPermissions();
      if (!granted) {
        const req = await NotificationService.requestPermissions();
        setHasPermission(req);
        if (!req) {
          onShowToast('Permisos de notificación no otorgados en el sistema.');
          return;
        }
      }
      const res = await NotificationService.syncScheduleNotifications(slots, subjects, updated);
      onShowToast(res.scheduledCount > 0 ? `${res.scheduledCount} recordatorios programados en este dispositivo.` : 'Recordatorios activados.');
    } else {
      await NotificationService.syncScheduleNotifications(slots, subjects, updated);
      onShowToast('Recordatorios desactivados.');
    }
  };

  // Alternar opciones específicas de notificación
  const handleToggleSpecificNotification = async (key: 'notify15MinBefore' | 'notifyAtClassStart' | 'notificationSound') => {
    const updated = { ...settings, [key]: !settings[key] };
    updateSettings(updated);
    if (updated.notificationsEnabled) {
      await NotificationService.syncScheduleNotifications(slots, subjects, updated);
    }
  };

  // Solicitar permisos de notificación
  const handleRequestPermission = async () => {
    const granted = await NotificationService.requestPermissions();
    setHasPermission(granted);
    if (granted) {
      onShowToast('¡Permisos concedidos con éxito!');
      await NotificationService.sendTestNotification(settings);
    } else {
      onShowToast('Permiso de notificaciones denegado en el sistema.');
    }
  };

  // Probar notificación
  const handleTestNotification = async () => {
    setIsTestingNotification(true);
    try {
      const sent = await NotificationService.sendTestNotification(settings);
      if (sent) {
        onShowToast('Notificación de prueba enviada a tu dispositivo.');
      } else {
        onShowToast('Debes conceder permisos de notificación en este dispositivo.');
      }
    } finally {
      setIsTestingNotification(false);
    }
  };

  // Manejador de calidad de imagen
  const handleImageQualityChange = (imageQuality: AppSettings['imageQuality']) => {
    updateSettings({ ...settings, imageQuality });
    onShowToast(`Calidad de capturas: ${imageQuality === 'balanced' ? 'Equilibrada (720p)' : 'Alta nitidez (1080p)'}`);
  };

  // Etiqueta legible de tema
  const themeLabel =
    settings.theme === 'dark' ? 'Oscuro' : settings.theme === 'light' ? 'Claro' : 'Automático';

  // El estado del bloqueo vive aparte de los ajustes: se relee al volver al menú principal
  const lockActive = activeSubView === null && isLockEnabled();

  const visibleDaysLabel =
    settings.visibleDays === 'mon-fri' ? 'Lun - Vie' : settings.visibleDays === 'mon-sat' ? 'Lun - Sáb' : 'Toda la semana';

  return (
    <div className="glass-legible relative min-h-screen text-[var(--color-md-on-surface)] pb-16 m3-view-enter">
      {/* El menú de Ajustes ocupa en PC el mismo ancho (centrado) que los apartados (CONTENT_MAX_WIDTH_CLASS),
          con sus grupos en dos columnas.
          Las subpáginas (formularios) siguen en la columna de 768 px centrada: las filas no se estiran */}
      <div className={`w-full mx-auto pt-1 sm:pt-3 lg:pt-0 space-y-3 ${activeSubView === null ? 'max-w-3xl lg:max-w-[1760px]' : 'max-w-3xl'}`}>

        {/* =========================================================================
            VISTA 1: MENÚ PRINCIPAL COMPACTO DE AJUSTES (ESTILO TELEGRAM / WHATSAPP)
           ========================================================================= */}
        {activeSubView === null ? (
          <div className="space-y-3 m3-tab-enter-left">
            {/* Cabecera fija al hacer scroll */}
            <PageHeader
              titleAs="h1"
              title="Ajustes"
              subtitle="Todo se guarda en este dispositivo"
              onBack={onBack}
              backLabel="Volver"
            />

            {/* Tarjeta "Mi perfil": abre el perfil (foto, nombre, carrera, meta y estado) */}
            <StudentCredential
              settings={settings}
              appVersion={APP_INFO.version}
              onEdit={() => setActiveSubView('profile')}
            />

            {/* Grupos por lo que el estudiante quiere hacer (región común); lo más usado arriba en cada
                uno (Pareto) y el resumen de cada fila dice su estado actual (reconocer, no recordar).
                En PC, dos columnas parejas */}
            <div className="space-y-3 lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-3 lg:space-y-0">
              <SettingsGroup title="Tu semestre">
                <SettingsRow
                  icon={<Calendar className="h-4 w-4" />}
                  title="Semestre y horario"
                  subtitle={settings.semesterName || 'Ponle nombre a tu periodo'}
                  value={visibleDaysLabel}
                  onClick={() => setActiveSubView('schedule')}
                />
                <SettingsRow
                  icon={<BellRing className="h-4 w-4" />}
                  title="Notificaciones y avisos"
                  subtitle="Recordatorios de tus clases"
                  value={settings.notificationsEnabled ? 'Activas' : 'Desactivadas'}
                  valueTone={settings.notificationsEnabled ? 'active' : 'neutral'}
                  onClick={() => setActiveSubView('notifications')}
                />
                <SettingsRow
                  icon={<GraduationCap className="h-4 w-4" />}
                  title="Campus virtual"
                  subtitle="Tareas y exámenes de Moodle"
                  onClick={() => setActiveSubView('campus')}
                />
              </SettingsGroup>

              <SettingsGroup title="Personalizar">
                <SettingsRow
                  icon={settings.theme === 'dark' ? <Moon className="h-4 w-4" /> : settings.theme === 'light' ? <Sun className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
                  title="Apariencia y tema"
                  subtitle={`${themeLabel} · ${paletteDisplayName(settings.colorPalette || 'default')}`}
                  onClick={() => setActiveSubView('appearance')}
                />
                <SettingsRow
                  icon={<Clock className="h-4 w-4" />}
                  title="General"
                  subtitle={window.electronAPI?.getLaunchAtLogin ? 'Texto, hora e inicio con Windows' : 'Tamaño del texto y formato de hora'}
                  value={settings.timeFormat === '12h' ? '12 h' : '24 h'}
                  onClick={() => setActiveSubView('general')}
                />
                <SettingsRow
                  icon={<Camera className="h-4 w-4" />}
                  title="Fotografías y pizarras"
                  subtitle="Calidad de las capturas"
                  value={settings.imageQuality === 'balanced' ? '720p' : '1080p'}
                  onClick={() => setActiveSubView('media')}
                />
              </SettingsGroup>

              <SettingsGroup title="Datos y seguridad">
                <SettingsRow
                  icon={<Database className="h-4 w-4" />}
                  title="Datos y copias de seguridad"
                  subtitle="Respaldo y pasar a otro dispositivo"
                  value={typeof storageEstimate.usedMB === 'number' ? `${storageEstimate.usedMB.toFixed(1)} MB` : 'Local'}
                  onClick={() => setActiveSubView('backup')}
                />
                <SettingsRow
                  icon={<LockKeyhole className="h-4 w-4" />}
                  title="Bloqueo de la app"
                  subtitle="PIN o huella al abrir"
                  value={lockActive ? 'Activo' : 'Apagado'}
                  valueTone={lockActive ? 'active' : 'neutral'}
                  onClick={() => setActiveSubView('security')}
                />
                {/* Un permiso sin activar pide atención: se marca, no se deja como texto gris */}
                <SettingsRow
                  icon={<ShieldCheck className="h-4 w-4" />}
                  title="Permisos"
                  subtitle="Cámara, micrófono y avisos"
                  value={!permissions.loaded ? '…' : permissions.pendingCount === 0 ? 'Todo activado' : `${permissions.pendingCount} sin activar`}
                  valueTone={!permissions.loaded ? 'neutral' : permissions.pendingCount === 0 ? 'active' : 'attention'}
                  onClick={() => setActiveSubView('permissions')}
                />
              </SettingsGroup>

              <SettingsGroup title="La agenda">
                {/* Las actualizaciones viven dentro de "Acerca de": si hay una versión nueva (p. ej.
                    porque se pospuso el aviso), la fila lo indica con la insignia */}
                <SettingsRow
                  icon={updateResult?.status === 'available' ? <Sparkles className="h-4 w-4" /> : <Info className="h-4 w-4" />}
                  title="Acerca de la agenda"
                  subtitle={
                    updateResult?.status === 'available'
                      ? `Nueva versión ${updateResult.info.latestVersion} disponible`
                      : 'Novedades y actualizaciones'
                  }
                  value={updateResult?.status === 'available' ? 'Nueva' : `v${APP_INFO.version}`}
                  valueTone={updateResult?.status === 'available' ? 'active' : 'neutral'}
                  onClick={() => setActiveSubView('about')}
                />
              </SettingsGroup>
            </div>
          </div>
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
            {activeSubView === 'permissions' && (
              <SettingsCard>
                <p className="text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">
                  Lo que la agenda puede usar de tu dispositivo. Todo se queda en él: nada se envía a internet.
                </p>
                <PermissionsList
                  items={permissions.items}
                  busy={permissions.busy}
                  onRequest={(id) => void permissions.request(id)}
                  onOpenSettings={(id) => void permissions.openSettings(id)}
                />
              </SettingsCard>
            )}

            {/* ---------------- SUB-VISTA 1: APARIENCIA ---------------- */}
            {activeSubView === 'appearance' && (
              <SettingsStack>
                {/* ADR 040: lo que se toca a diario arriba y lo fino en sub-páginas. 1. Modo, siempre primero */}
                <ThemeModeSection value={settings.theme} onChange={handleThemeChange} />

                {/* 2. Perfil de colores: todo de una vez (Elegante por defecto), ADR 039 */}
                <ColorProfileSection
                  settings={settings}
                  isDark={typeof document !== 'undefined' && document.documentElement.classList.contains('dark')}
                  onProfileChange={handleColorProfileChange}
                />

                {/* 3. Cada parte por separado, con su valor actual a la vista */}
                <SettingsGroup title="Personalizar">
                  <SettingsRow
                    icon={<Palette className="h-4 w-4" />}
                    title="Paleta y apartados"
                    subtitle={`${paletteDisplayName(settings.colorPalette || 'default')} · apartados ${areaTonesName(settings.areaTones).toLowerCase()}`}
                    onClick={() => setActiveSubView('colors')}
                  />
                  <SettingsRow
                    icon={<ImageIcon className="h-4 w-4" />}
                    title="Papel tapiz"
                    subtitle={`${wallpaperSummary} · ${settings.wallpaperOpacity ?? 16} %`}
                    onClick={() => setActiveSubView('wallpaper')}
                  />
                  <SettingsRow
                    icon={<Layers className="h-4 w-4" />}
                    title="Tarjetas"
                    subtitle={CARD_SURFACE_OPTIONS.find((option) => option.id === (settings.cardSurfaceStyle ?? 'solid'))?.label ?? 'Elevada'}
                    onClick={() => setActiveSubView('cards')}
                  />
                  <SettingsRow
                    icon={<PanelTop className="h-4 w-4" />}
                    title="Menús"
                    subtitle={`Superior: ${settings.topBarColor ? 'color propio' : 'automático'} · inferior: ${settings.navBarShape === 'docked' ? 'acoplado' : 'en cápsula'}, botón ${settings.navActionInBar ? 'dentro' : 'flotante'}`}
                    onClick={() => setActiveSubView('menus')}
                  />
                </SettingsGroup>

                {/* 4. Rendimiento, al final: no cambia colores */}
                <PerformanceModeSection settings={settings} onPerformanceModeChange={handlePerformanceModeChange} />
              </SettingsStack>
            )}

            {/* Paleta y apartados: la paleta (con «Crea tu paleta») y los tonos de los apartados */}
            {activeSubView === 'colors' && (
              <SettingsStack>
                <ThemeColorSection
                  settings={settings}
                  onPaletteChange={handleColorPaletteChange}
                  onCustomPaletteApply={handleCustomPaletteApply}
                />
                <AreaTonesSection settings={settings} onAreaTonesChange={handleAreaTonesChange} />
              </SettingsStack>
            )}

            {/* Tarjetas: su acabado sobre el papel tapiz */}
            {activeSubView === 'cards' && (
              <SettingsStack>
                <CardFinishSection settings={settings} onCardSurfaceChange={handleCardSurfaceChange} />
              </SettingsStack>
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
                hasPermission={hasPermission}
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

            {activeSubView === 'campus' && <CampusSettings onShowToast={onShowToast} />}

            {activeSubView === 'security' && <SecuritySettings onShowToast={onShowToast} />}

            {/* Datos: primero el estado de tus copias (posición serial), después guardar y restaurar,
                y al final pasar los datos a otro dispositivo */}
            {activeSubView === 'backup' && <BackupScheduleSettings />}
            {activeSubView === 'backup' && (
              <BackupSection
                onShowToast={onShowToast}
                storageEstimate={storageEstimate}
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
              <SettingsStack>
                <SettingsSectionTitle>Menú superior</SettingsSectionTitle>
                <NavBarColorSection
                  value={settings.topBarColor}
                  onChange={handleTopBarColorChange}
                  title="Color del menú superior"
                  subtitle="La barra de arriba, con tu nombre y la fecha. «Automático» usa un tono de tu paleta que resalta sobre el fondo."
                  ariaLabel="Color de la barra de arriba"
                  pickerTitle="Color de la barra de arriba"
                />

                <SettingsSectionTitle className="mt-2">Menú inferior</SettingsSectionTitle>
                <NavBarLayoutSection
                  shape={settings.navBarShape ?? 'capsule'}
                  onShapeChange={(navBarShape) => {
                    updateSettings({ ...settings, navBarShape });
                    onShowToast(navBarShape === 'docked' ? 'Menú de abajo: acoplado' : 'Menú de abajo: en cápsula');
                  }}
                  actionInBar={settings.navActionInBar ?? false}
                  onActionInBarChange={(navActionInBar) => {
                    updateSettings({ ...settings, navActionInBar });
                    onShowToast(navActionInBar ? 'Botón de crear: dentro del menú' : 'Botón de crear: flotante');
                  }}
                />
                <NavBarColorSection value={settings.navBarColor} onChange={handleNavBarColorChange} title="Color del menú inferior" />
              </SettingsStack>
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
