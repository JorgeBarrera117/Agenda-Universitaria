import { WALLPAPER_PATTERNS, isPatternWallpaper } from '../../../shared/wallpapers/wallpaperPatterns';
import type { AppSettings, CardSurfaceStyle } from '../types';

export type SettingsCategory =
  | 'appearance'
  | 'schedule'
  | 'notifications'
  | 'media'
  | 'backup'
  | 'about'
  | 'changelog'
  | 'profile'
  | 'general'
  | 'security'
  | 'permissions'
  | 'campus'
  | 'weather'
  | 'colors'
  | 'wallpaper'
  | 'cards'
  | 'menus';

/** Sub-páginas que cuelgan de «Apariencia y tema» (ADR 040): Atrás vuelve a Apariencia. */
export const APPEARANCE_CHILDREN: ReadonlySet<SettingsCategory> = new Set(['colors', 'wallpaper', 'cards', 'menus']);

export const SUBVIEW_TITLES: Record<SettingsCategory, string> = {
  appearance: 'Apariencia y tema',
  schedule: 'Semestre y horario',
  notifications: 'Notificaciones y avisos',
  media: 'Fotografías y pizarras',
  backup: 'Datos y copias de seguridad',
  about: 'Acerca de la agenda',
  changelog: 'Novedades de la versión',
  profile: 'Mi perfil',
  general: 'General',
  security: 'Bloqueo de la app',
  permissions: 'Permisos',
  campus: 'Campus virtual',
  weather: 'Clima',
  colors: 'Paleta y apartados',
  wallpaper: 'Papel tapiz',
  cards: 'Tarjetas',
  menus: 'Menús',
};

export const CARD_SURFACE_OPTIONS: { id: CardSurfaceStyle; label: string; description: string }[] = [
  { id: 'solid', label: 'Elevada', description: 'Sin borde, con sombra suave' },
  { id: 'glass', label: 'Cristal', description: 'Translúcido sobre el papel tapiz' },
  { id: 'bordered', label: 'Con borde', description: 'Plana, con contorno marcado' },
  { id: 'soft', label: 'Suave', description: 'Redondeada, con barra inferior flotante' },
];

export function getWallpaperSummary(settings: AppSettings): string {
  const currentWallpaper = settings.wallpaperStyle || 'campus';
  return currentWallpaper === 'custom'
    ? 'Tu foto'
    : isPatternWallpaper(currentWallpaper)
      ? WALLPAPER_PATTERNS[currentWallpaper].label
      : settings.wallpaperSolidColor
        ? 'Color liso'
        : 'Sin dibujo';
}
