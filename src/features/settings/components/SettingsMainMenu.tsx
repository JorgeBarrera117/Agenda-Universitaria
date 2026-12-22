import React from 'react';
import {
  BellRing,
  Calendar,
  Camera,
  Clock,
  CloudSun,
  Database,
  GraduationCap,
  Info,
  LockKeyhole,
  Monitor,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { PageHeader } from '../../../shared/components/PageHeader';
import { APP_INFO } from '../../../shared/constants/appInfo';
import type { UpdateCheckResult } from '../../../shared/services/updateService';
import { paletteDisplayName } from '../../../shared/utils/theme';
import { useWeather } from '../../weather/state/weatherStore';
import { shortPlaceName } from '../../weather/utils/weatherSummary';
import { useNotificationPermission } from '../hooks/useNotificationPermission';
import type { AppSettings } from '../types';
import type { SettingsCategory } from '../utils/settingsMeta';
import { SettingsGroup, SettingsRow } from './SettingsPrimitives';
import { StudentCredential } from './StudentCredential';
import { formatBytes } from '../../../shared/utils/formatBytes';

interface SettingsMainMenuProps {
  settings: AppSettings;
  storageUsedMB?: number;
  lockActive: boolean;
  permissionsLoaded: boolean;
  pendingPermissionsCount: number;
  updateResult: UpdateCheckResult | null;
  onBack: () => void;
  onOpenSubView: (view: SettingsCategory) => void;
}

/**
 * Menú principal de Ajustes: cabecera fija, tarjeta de perfil y los cuatro grupos temáticos.
 */
export const SettingsMainMenu: React.FC<SettingsMainMenuProps> = ({
  settings,
  storageUsedMB,
  lockActive,
  permissionsLoaded,
  pendingPermissionsCount,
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

      {/* Tarjeta "Mi perfil": abre el perfil (foto, nombre, carrera, meta y estado) */}
      <StudentCredential
        settings={settings}
        appVersion={APP_INFO.version}
        onEdit={() => onOpenSubView('profile')}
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
            onClick={() => onOpenSubView('schedule')}
          />
          <SettingsRow
            icon={<BellRing className="h-4 w-4" />}
            title="Notificaciones y avisos"
            subtitle="Clases, agenda y resumen del día"
            value={!settings.notificationsEnabled ? 'Apagadas' : notificationsAllowed ? 'Encendidas' : 'Sin permiso'}
            valueTone={!settings.notificationsEnabled ? 'neutral' : notificationsAllowed ? 'active' : 'attention'}
            onClick={() => onOpenSubView('notifications')}
          />
          <SettingsRow
            icon={<GraduationCap className="h-4 w-4" />}
            title="Campus virtual"
            subtitle="Tareas y exámenes de Moodle"
            onClick={() => onOpenSubView('campus')}
          />
          <SettingsRow
            icon={<CloudSun className="h-4 w-4" />}
            title="Clima"
            subtitle="Pronóstico y aviso de paraguas"
            value={weather.enabled ? (weather.place ? shortPlaceName(weather.place.name) : 'Activo') : 'Apagado'}
            valueTone={weather.enabled ? 'active' : 'neutral'}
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
            subtitle="Respaldo y pasar a otro dispositivo"
            value={typeof storageUsedMB === 'number' ? formatBytes(storageUsedMB * 1024 * 1024) : 'Local'}
            onClick={() => onOpenSubView('backup')}
          />
          <SettingsRow
            icon={<LockKeyhole className="h-4 w-4" />}
            title="Bloqueo de la app"
            subtitle="PIN o huella al abrir"
            value={lockActive ? 'Activo' : 'Apagado'}
            valueTone={lockActive ? 'active' : 'neutral'}
            onClick={() => onOpenSubView('security')}
          />
        </SettingsGroup>

        <SettingsGroup title="La agenda">
          {/* Un permiso sin activar pide atención: se marca, no se deja como texto gris */}
          <SettingsRow
            icon={<ShieldCheck className="h-4 w-4" />}
            title="Permisos"
            subtitle="Cámara, micrófono y avisos"
            value={!permissionsLoaded ? '…' : pendingPermissionsCount === 0 ? 'Todo activado' : `${pendingPermissionsCount} sin activar`}
            valueTone={!permissionsLoaded ? 'neutral' : pendingPermissionsCount === 0 ? 'active' : 'attention'}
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
    </div>
  );
};
