const CUSTOM_WALLPAPER_STORAGE_KEY = 'agenda_custom_wallpaper_v1';
/** Se lanza al cambiar la foto propia de fondo (la escucha useCustomWallpaperImage). */
export const CUSTOM_WALLPAPER_EVENT = 'agenda_wallpaper_image_updated';

/**
 * Helper para guardar o eliminar la foto de papel tapiz personalizada en almacenamiento local
 * y notificar en tiempo real al motor de fondo.
 */
export function saveCustomWallpaperDataUrl(dataUrl: string | null) {
  try {
    if (dataUrl) {
      localStorage.setItem(CUSTOM_WALLPAPER_STORAGE_KEY, dataUrl);
    } else {
      localStorage.removeItem(CUSTOM_WALLPAPER_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent(CUSTOM_WALLPAPER_EVENT, { detail: dataUrl }));
  } catch (e) {
    console.warn('No se pudo guardar el papel tapiz personalizado:', e);
  }
}

export function getCustomWallpaperDataUrl(): string | null {
  try {
    return localStorage.getItem(CUSTOM_WALLPAPER_STORAGE_KEY);
  } catch {
    return null;
  }
}
