import React from 'react';
import { Image as ImageIcon, Layers, Palette, PanelTop } from 'lucide-react';
import { PALETTE_AREA_TONES, areaTonesName, type AreaToneSet } from '../../../shared/utils/areaTones';
import { applyTheme, paletteDisplayName } from '../../../shared/utils/theme';
import { withColorProfile, type ColorProfile } from '../colorProfiles';
import type { ShowToast, ToastAction } from '../../../shared/components/ContextualToast';
import type { AppSettings, CardSurfaceStyle, CustomPaletteSettings, MaterialColorTheme } from '../types';
import { CARD_SURFACE_OPTIONS, getWallpaperSummary, type SettingsCategory } from '../utils/settingsMeta';
import { AreaTonesSection, ColorProfileSection } from './ColorProfileSection';
import { SettingsGroup, SettingsRow, SettingsStack } from './SettingsPrimitives';
import { CardFinishSection, PerformanceModeSection, ThemeColorSection, ThemeModeSection } from './ThemeStudio';

interface AppearanceSettingsSectionProps {
  subView: 'appearance' | 'colors' | 'cards';
  settings: AppSettings;
  updateSettings: (next: Partial<AppSettings>) => void;
  onOpenSubView: (view: SettingsCategory) => void;
  onShowToast: ShowToast;
}

/**
 * Sub-páginas «Apariencia y tema», «Paleta y apartados» y «Tarjetas» de Ajustes (ADR 039 y 040).
 */
export const AppearanceSettingsSection: React.FC<AppearanceSettingsSectionProps> = ({
  subView,
  settings,
  updateSettings,
  onOpenSubView,
  onShowToast,
}) => {
  // Manejador de cambio de tema instantáneo (Modo Claro / Oscuro / Sistema)
  const handleThemeChange = (newTheme: AppSettings['theme']) => {
    applyTheme(newTheme, settings.colorPalette, settings.customPalette);
    updateSettings({ ...settings, theme: newTheme });
    onShowToast(`Tema cambiado a: ${newTheme === 'dark' ? 'Oscuro' : newTheme === 'light' ? 'Claro' : 'Automático'}`);
  };

  // Un perfil o una paleta cambian varios colores de golpe: «Deshacer» los devuelve todos juntos
  const undoColors: ToastAction = {
    label: 'Deshacer',
    onClick: () => {
      const { colorPalette, customPalette, areaTones, navBarColor, topBarColor } = settings;
      applyTheme(settings.theme, colorPalette, customPalette);
      updateSettings({ colorPalette, customPalette, areaTones, navBarColor, topBarColor });
    },
  };

  // Manejador de cambio de paleta dinámica Material You
  const handleColorPaletteChange = (newPalette: MaterialColorTheme) => {
    applyTheme(settings.theme, newPalette, settings.customPalette);
    // Elegir una paleta suelta pinta también los apartados con ella (ADR 041)
    updateSettings({ ...settings, colorPalette: newPalette, areaTones: PALETTE_AREA_TONES });
    onShowToast(`Paleta ${paletteDisplayName(newPalette)}: los apartados toman su color`, undoColors);
  };

  // Paleta propia creada en Temas: se guarda ya calculada y queda seleccionada
  const handleCustomPaletteApply = (customPalette: CustomPaletteSettings) => {
    applyTheme(settings.theme, 'custom', customPalette);
    updateSettings({ colorPalette: 'custom', customPalette, areaTones: PALETTE_AREA_TONES });
    onShowToast('Tu paleta está aplicada.', undoColors);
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
    onShowToast(`Perfil de colores: ${profile.name}`, undoColors);
  };

  const handleAreaTonesChange = (areaTones: AreaToneSet) => {
    updateSettings({ ...settings, areaTones });
    onShowToast(areaTones === PALETTE_AREA_TONES ? 'Los apartados toman el color de tu paleta' : `Colores de los apartados: ${areaTonesName(areaTones)}`);
  };

  const handleCardSurfaceChange = (cardSurfaceStyle: CardSurfaceStyle) => {
    updateSettings({ ...settings, cardSurfaceStyle });
    const option = CARD_SURFACE_OPTIONS.find((o) => o.id === cardSurfaceStyle);
    onShowToast(`Acabado de tarjetas: ${option?.label ?? cardSurfaceStyle}`);
  };

  if (subView === 'appearance') {
    return (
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
            onClick={() => onOpenSubView('colors')}
          />
          <SettingsRow
            icon={<ImageIcon className="h-4 w-4" />}
            title="Papel tapiz"
            subtitle={`${wallpaperSummary} · ${settings.wallpaperOpacity ?? 16} %`}
            onClick={() => onOpenSubView('wallpaper')}
          />
          <SettingsRow
            icon={<Layers className="h-4 w-4" />}
            title="Tarjetas"
            subtitle={CARD_SURFACE_OPTIONS.find((option) => option.id === (settings.cardSurfaceStyle ?? 'solid'))?.label ?? 'Elevada'}
            onClick={() => onOpenSubView('cards')}
          />
          <SettingsRow
            icon={<PanelTop className="h-4 w-4" />}
            title="Menús"
            subtitle={`Color ${settings.topBarColor || settings.navBarColor ? 'propio' : 'automático'} · ${settings.navBarShape === 'docked' ? 'acoplado abajo' : 'en cápsula'}`}
            onClick={() => onOpenSubView('menus')}
          />
        </SettingsGroup>

        {/* 4. Rendimiento, al final: no cambia colores */}
        <PerformanceModeSection settings={settings} onPerformanceModeChange={handlePerformanceModeChange} />
      </SettingsStack>
    );
  }

  if (subView === 'colors') {
    return (
      <SettingsStack>
        <ThemeColorSection
          settings={settings}
          onPaletteChange={handleColorPaletteChange}
          onCustomPaletteApply={handleCustomPaletteApply}
        />
        <AreaTonesSection settings={settings} onAreaTonesChange={handleAreaTonesChange} />
      </SettingsStack>
    );
  }

  return (
    <SettingsStack>
      <CardFinishSection settings={settings} onCardSurfaceChange={handleCardSurfaceChange} />
    </SettingsStack>
  );
};
