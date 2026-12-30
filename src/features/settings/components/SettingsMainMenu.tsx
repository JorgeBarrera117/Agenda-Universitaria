import React from 'react';
import {
  BellRing,
  Calendar,
  Camera,
  Clock,
  CloudSun,
  Database,
  GraduationCap,
  Image as ImageIcon,
  Info,
  Layers,
  LockKeyhole,
  Monitor,
  Moon,
  Palette,
  PanelTop,
  SearchX,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { EmptyState } from '../../../shared/components/EmptyState';
import { PageHeader } from '../../../shared/components/PageHeader';
import { SearchField } from '../../../shared/components/SearchField';
import { APP_INFO } from '../../../shared/constants/appInfo';
import { BACKUP_REMINDER_AFTER_DAYS, daysSince, describeDaysAgo, getLastBackupAt } from '../../../shared/services/backupScheduleService';
import type { UpdateCheckResult } from '../../../shared/services/updateService';
import { paletteDisplayName } from '../../../shared/utils/theme';
import type { CampusAutoState } from '../../campus/utils/campusAuto';
import { useCampusConnection } from '../../campus/hooks/useCampusConnection';
import { useWeather } from '../../weather/state/weatherStore';
import { shortPlaceName } from '../../weather/utils/weatherSummary';
import { useNotificationPermission } from '../hooks/useNotificationPermission';
import type { AppSettings } from '../types';
import { APPEARANCE_CHILDREN, SUBVIEW_TITLES, type SettingsCategory } from '../utils/settingsMeta';
import { searchSettings } from '../utils/settingsSearch';
import { permissionsValue } from '../utils/permissionsSummary';
import { SettingsGroup, SettingsRow } from './SettingsPrimitives';
import { StudentCredential } from './StudentCredential';

interface SettingsMainMenuProps {
  settings: AppSettings;
  /** Lo escrito en el buscador: se conserva al volver de una página encontrada. */
  query: string;
  onQueryChange: (query: string) => void;
  lockActive: boolean;
  permissionsLoaded: boolean;
  pendingPermissionsCount: number;
  /** De los pendientes, los recomendados: solo estos piden atención. */
  pendingRecommendedCount: number;
  updateResult: UpdateCheckResult | null;
  onBack: () => void;
  onOpenSubView: (view: SettingsCategory) => void;
}

const VIEW_ICONS: Record<SettingsCategory, LucideIcon> = {
  profile: UserRound,
  schedule: Calendar,
  notifications: BellRing,
  campus: GraduationCap,
  weather: CloudSun,
  appearance: Monitor,
  colors: Palette,
  wallpaper: ImageIcon,
  cards: Layers,
  menus: PanelTop,
  general: Clock,
  media: Camera,
  backup: Database,
  security: LockKeyhole,
  permissions: ShieldCheck,
  about: Info,
  changelog: Info,
};

/**
 * El campus en la portada: dice si se actualiza solo, no solo si alguna vez se usó. Como en toda la
 * portada, lo que está bien va sin resaltar: el color queda para lo que pide hacer algo.
 */
const CAMPUS_VALUE: Record<CampusAutoState, { label: string; tone: 'neutral' | 'attention' }> = {
  unused: { label: 'Sin conectar', tone: 'neutral' },
  working: { label: 'Conectado', tone: 'neutral' },
  noLink: { label: 'Falta el enlace', tone: 'attention' },
  failing: { label: 'Revisar', tone: 'attention' },
  manual: { label: 'Con archivo', tone: 'neutral' },
};

/**
 * Menú principal de Ajustes: cabecera fija, buscador, tarjeta de perfil y los cuatro grupos temáticos.
 */
export const SettingsMainMenu: React.FC<SettingsMainMenuProps> = ({
  settings,
  query,
  onQueryChange,
  lockActive,
  permissionsLoaded,
  pendingPermissionsCount,
  pendingRecommendedCount,
  updateResult,
  onBack,
  onOpenSubView,
}) => {
  const weather = useWeather();
  const { status: notificationStatus } = useNotificationPermission();
  const notificationsAllowed = notificationStatus === null || notificationStatus === 'granted';
  // Etiqueta legible de tema
  const themeLabel =
    settings.theme === 'dark' ? 'Oscuro' : settings.theme === 'light' ? 'Claro' : 'Automático';

  const campus = useCampusConnection();
  // Los datos viven solo aquí: sin copia (o con una vieja) la fila lo dice, sin tener que entrar
  const lastBackup = getLastBackupAt();
  const backupIsOld = !lastBackup || daysSince(lastBackup) > BACKUP_REMINDER_AFTER_DAYS;
  const results = searchSettings(query, { desktop: Boolean(window.electronAPI) });
  const isSearching = query.trim() !== '';

  const visibleDaysLabel =
    settings.visibleDays === 'mon-fri' ? 'Lun - Vie' : settings.visibleDays === 'mon-sat' ? 'Lun - Sáb' : 'Toda la semana';

  return (
    <div className="space-y-3 m3-tab-enter-left">
      {/* Cabecera fija al hacer scroll */}
      <PageHeader
        titleAs="h1"
        title="Ajustes"
        subtitle="Todo se guarda en este dispositivo"
        onBack={onBack}
        backLabel="Volver"
      />

      <SearchField value={query} onChange={onQueryChange} placeholder="Buscar en Ajustes" className="lg:max-w-md" />

      {isSearching &&
        (results.length > 0 ? (
          <div className="mx-auto max-w-3xl lg:mx-0" aria-live="polite">
            <SettingsGroup title={results.length === 1 ? '1 opción' : `${results.length} opciones`}>
              {results.map((item) => {
                const Icon = VIEW_ICONS[item.view];
                return (
                  <SettingsRow
                    key={item.title}
                    icon={<Icon className="h-4 w-4" />}
                    title={item.title}
                    subtitle={`En ${APPEARANCE_CHILDREN.has(item.view) ? `${SUBVIEW_TITLES.appearance} › ` : ''}${SUBVIEW_TITLES[item.view]}`}
                    onClick={() => onOpenSubView(item.view)}
                  />
                );
              })}
            </SettingsGroup>
          </div>
        ) : (
          <EmptyState
            icon={<SearchX />}
            title={`No hay opciones con «${query.trim()}»`}
            description="Prueba con otra palabra, como «letra», «fondo» o «copia»."
            action={
              <Button variant="secondary" size="sm" icon={<X className="h-4 w-4" aria-hidden="true" />} onClick={() => onQueryChange('')}>
                Borrar la búsqueda
              </Button>
            }
          />
        ))}

      {!isSearching && (
        <>
      {/* Tarjeta "Mi perfil": abre el perfil (foto, nombre, carrera, meta y estado) */}
      <StudentCredential settings={settings} onEdit={() => onOpenSubView('profile')} />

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
            onClick={() => onOpenSubView('schedule')}
          />
          <SettingsRow
            icon={<BellRing className="h-4 w-4" />}
            title="Notificaciones y avisos"
            subtitle="Clases, agenda y resumen del día"
            value={!settings.notificationsEnabled ? 'Apagadas' : notificationsAllowed ? 'Encendidas' : 'Sin permiso'}
            valueTone={settings.notificationsEnabled && !notificationsAllowed ? 'attention' : 'neutral'}
            onClick={() => onOpenSubView('notifications')}
          />
          <SettingsRow
            icon={<GraduationCap className="h-4 w-4" />}
            title="Campus virtual"
            subtitle={campus?.state === 'noLink' ? 'No se actualiza solo' : campus?.lastImportAt ? `Actualizado ${describeDaysAgo(new Date(campus.lastImportAt))}` : 'Tareas y exámenes de Moodle'}
            value={campus && CAMPUS_VALUE[campus.state].label}
            valueTone={campus ? CAMPUS_VALUE[campus.state].tone : 'neutral'}
            onClick={() => onOpenSubView('campus')}
          />
          <SettingsRow
            icon={<CloudSun className="h-4 w-4" />}
            title="Clima"
            subtitle="Pronóstico y aviso de paraguas"
            value={weather.enabled ? (weather.place ? shortPlaceName(weather.place.name) : 'Activo') : 'Apagado'}
            onClick={() => onOpenSubView('weather')}
          />
        </SettingsGroup>

        <SettingsGroup title="Personalizar">
          <SettingsRow
            icon={settings.theme === 'dark' ? <Moon className="h-4 w-4" /> : settings.theme === 'light' ? <Sun className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
            title="Apariencia y tema"
            subtitle={`${themeLabel} · ${paletteDisplayName(settings.colorPalette || 'default')}`}
            onClick={() => onOpenSubView('appearance')}
          />
          <SettingsRow
            icon={<Clock className="h-4 w-4" />}
            title="General"
            subtitle={window.electronAPI?.getLaunchAtLogin ? 'Texto, hora e inicio con Windows' : 'Tamaño del texto y formato de hora'}
            value={settings.timeFormat === '12h' ? '12 h' : '24 h'}
            onClick={() => onOpenSubView('general')}
          />
          <SettingsRow
            icon={<Camera className="h-4 w-4" />}
            title="Fotografías y pizarras"
            subtitle="Calidad de las capturas"
            value={settings.imageQuality === 'balanced' ? '720p' : '1080p'}
            onClick={() => onOpenSubView('media')}
          />
        </SettingsGroup>

        <SettingsGroup title="Datos y seguridad">
          <SettingsRow
            icon={<Database className="h-4 w-4" />}
            title="Datos y copias de seguridad"
            subtitle={lastBackup ? `Última copia: ${describeDaysAgo(lastBackup)}` : 'Aún no has guardado ninguna copia'}
            value={!lastBackup ? 'Sin copia' : backupIsOld ? 'Toca otra copia' : 'Al día'}
            valueTone={backupIsOld ? 'attention' : 'neutral'}
            onClick={() => onOpenSubView('backup')}
          />
          <SettingsRow
            icon={<LockKeyhole className="h-4 w-4" />}
            title="Bloqueo de la app"
            subtitle="PIN o huella al abrir"
            value={lockActive ? 'Activo' : 'Apagado'}
            onClick={() => onOpenSubView('security')}
          />
        </SettingsGroup>

        <SettingsGroup title="La agenda">
          {/* Un permiso sin activar pide atención: se marca, no se deja como texto gris */}
          <SettingsRow
            icon={<ShieldCheck className="h-4 w-4" />}
            title="Permisos"
            subtitle="Cámara, micrófono y avisos"
            value={!permissionsLoaded ? '…' : permissionsValue(pendingPermissionsCount, pendingRecommendedCount)}
            valueTone={permissionsLoaded && pendingRecommendedCount > 0 ? 'attention' : 'neutral'}
            onClick={() => onOpenSubView('permissions')}
          />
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
            onClick={() => onOpenSubView('about')}
          />
        </SettingsGroup>
      </div>
        </>
      )}
    </div>
  );
};
