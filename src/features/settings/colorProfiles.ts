import type { AppSettings, MaterialColorTheme } from './types';
import { DEFAULT_AREA_TONES, type PresetAreaToneSet } from '../../shared/utils/areaTones';

/**
 * Perfiles de colores: un solo toque fija la paleta, los tonos de los apartados y el color de los
 * menús de arriba y de abajo. Después cada parte se puede cambiar por separado; entonces el perfil
 * queda como «Personalizado». No tocan el papel tapiz (es el sello de cada agenda) ni el modo claro/oscuro.
 */
export type ColorProfileId = 'elegant' | 'vivid' | 'earth' | 'graphite';

export interface ColorProfile {
  id: ColorProfileId;
  name: string;
  description: string;
  palette: MaterialColorTheme;
  /** Solo los perfiles dan a cada apartado su color propio (ADR 041). */
  areaTones: PresetAreaToneSet;
  /** Sin valor: el tono automático que resalta sobre la paleta. */
  navBarColor?: string;
  topBarColor?: string;
}

export const COLOR_PROFILES: ColorProfile[] = [
  {
    id: 'elegant',
    name: 'Elegante',
    description: 'Papel claro con apartados profundos y sobrios.',
    palette: 'paper',
    areaTones: 'deep',
  },
  {
    id: 'vivid',
    name: 'Vivo',
    description: 'Pasteles alegres con apartados de color intenso.',
    palette: 'default',
    areaTones: 'vivid',
  },
  {
    id: 'earth',
    name: 'Tierra',
    description: 'Verde té, terracota y ocre; menú en verde bosque.',
    palette: 'matcha',
    areaTones: 'earth',
    navBarColor: '#1E3B2F',
  },
  {
    id: 'graphite',
    name: 'Grafito',
    description: 'Grises con un matiz apenas visible; menús en grafito.',
    palette: 'slate',
    areaTones: 'graphite',
    navBarColor: '#232326',
    topBarColor: '#232326',
  },
];

export const DEFAULT_COLOR_PROFILE: ColorProfileId = 'elegant';

const sameColor = (a?: string, b?: string) => (a ?? '').toUpperCase() === (b ?? '').toUpperCase();

/** El perfil cuyos cuatro ajustes coinciden con los actuales; si se cambió alguno, ninguno. */
export function activeColorProfile(settings: AppSettings): ColorProfile | undefined {
  const tones = settings.areaTones ?? DEFAULT_AREA_TONES;
  return COLOR_PROFILES.find(
    (profile) =>
      profile.palette === settings.colorPalette &&
      profile.areaTones === tones &&
      sameColor(profile.navBarColor, settings.navBarColor) &&
      sameColor(profile.topBarColor, settings.topBarColor),
  );
}

/** Los ajustes con el perfil aplicado. */
export function withColorProfile(settings: AppSettings, profile: ColorProfile): AppSettings {
  return {
    ...settings,
    colorPalette: profile.palette,
    areaTones: profile.areaTones,
    navBarColor: profile.navBarColor,
    topBarColor: profile.topBarColor,
  };
}
