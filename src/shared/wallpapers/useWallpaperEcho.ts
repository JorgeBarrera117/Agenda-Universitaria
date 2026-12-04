import { useEffect, useMemo, useState } from 'react';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import { useSeason } from '../seasons/useSeason';
import { getPatternMask, getSeasonalMask, isPatternWallpaper, patternMaskSize } from './wallpaperPatterns';

/** Clave y evento de la foto propia de fondo (la guarda saveCustomWallpaperDataUrl en AppWallpaper). */
const CUSTOM_WALLPAPER_STORAGE_KEY = 'agenda_custom_wallpaper_v1';
const CUSTOM_WALLPAPER_EVENT = 'agenda_wallpaper_image_updated';

function readCustomWallpaper(): string | null {
  try {
    return localStorage.getItem(CUSTOM_WALLPAPER_STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * Foto propia del papel tapiz (DataURL) o null. Se actualiza al cambiarla en Ajustes o en otra
 * pestaña, sin volver a montar a quien la usa.
 */
export function useCustomWallpaperImage(): string | null {
  const [image, setImage] = useState<string | null>(readCustomWallpaper);

  useEffect(() => {
    const handleUpdate = (event: Event) => {
      const detail = (event as CustomEvent<string | null>).detail;
      setImage(detail !== undefined ? detail : readCustomWallpaper());
    };
    window.addEventListener(CUSTOM_WALLPAPER_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);
    return () => {
      window.removeEventListener(CUSTOM_WALLPAPER_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
    };
  }, []);

  return image;
}

/** Cómo repetir el papel tapiz dentro de una tarjeta destacada. */
export type WallpaperEcho =
  | { kind: 'photo'; image: string }
  | { kind: 'pattern'; mask: string; size: string };

/** Tamaño del dibujo dentro de la tarjeta: algo más grande que el del fondo, para que se reconozca. */
const ECHO_PATTERN_SCALE = 1.15;

/**
 * Eco del papel tapiz para la tarjeta destacada (ADR 021): solo con el acabado Suave, donde el papel
 * tapiz es el protagonista. Con foto propia devuelve la foto; con un patrón (o el de temporada),
 * su máscara para pintarla sobre el color principal. Con fondo liso o con otro acabado, null.
 */
export function useWallpaperEcho(): WallpaperEcho | null {
  const { settings } = useAppSettings();
  const customImage = useCustomWallpaperImage();
  const season = useSeason();
  const style = settings.wallpaperStyle || 'campus';
  const enabled = settings.cardSurfaceStyle === 'soft';

  return useMemo<WallpaperEcho | null>(() => {
    if (!enabled) return null;
    if (style === 'custom') return customImage ? { kind: 'photo', image: customImage } : null;
    if (!isPatternWallpaper(style)) return null;
    const mask = season ? getSeasonalMask(season) : getPatternMask(style);
    return { kind: 'pattern', mask: mask.dataUri, size: patternMaskSize(mask, ECHO_PATTERN_SCALE) };
  }, [enabled, style, customImage, season]);
}

/**
 * Velo sobre la foto: con 60 % de negro arriba y 72 % abajo, el texto blanco pasa de 4.5:1 aunque
 * la foto sea blanca.
 */
const PHOTO_SCRIM = 'linear-gradient(rgb(0 0 0 / 0.6), rgb(0 0 0 / 0.72))';

/**
 * Fondo y color de texto de una tarjeta destacada (ADR 021): sin eco, las clases de siempre
 * (`fallbackClassName`); con foto, la foto bajo el velo y texto blanco; con patrón, el color
 * principal (el dibujo lo pone WallpaperEchoLayer).
 */
export function echoSurface(
  echo: WallpaperEcho | null,
  fallbackClassName: string
): {
  className: string;
  style?: {
    backgroundImage: string;
    backgroundSize: string;
    backgroundPosition: string;
  };
} {
  if (!echo) return { className: fallbackClassName };
  if (echo.kind === 'photo') {
    return {
      className: 'text-white',
      style: {
        backgroundImage: `${PHOTO_SCRIM}, url("${echo.image}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      },
    };
  }
  return {
    className: 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]',
  };
}
