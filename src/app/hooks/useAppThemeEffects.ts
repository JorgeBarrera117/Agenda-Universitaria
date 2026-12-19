import { useEffect, useLayoutEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { applyAreaTones } from '../../shared/utils/areaTones';
import {
  applyCardSurface,
  applyNavBarColor,
  applyPerformanceMode,
  applyTextScale,
  applyTheme,
  applyTopBarColor,
  paletteLightPrimary,
  setupSystemThemeListener,
} from '../../shared/utils/theme';
import { startSystemBarColorSync } from '../../shared/plugins/systemBarColors';
import { useScrolledAttribute } from '../../shared/hooks/useScrolledAttribute';
import { isPerformanceModeOn } from '../../shared/utils/deviceProfile';
import type { AppSettings } from '../../features/settings/types';

/**
 * Sincroniza apariencia global (tema, paleta Material You, acabado de tarjetas, barras, tonos de
 * apartado, tamaño de texto, Ultra Fluidez, plataforma y franjas del sistema en Android).
 */
export function useAppThemeEffects(settings: AppSettings): void {
  useEffect(() => {
    applyTheme(settings.theme, settings.colorPalette, settings.customPalette);
    return setupSystemThemeListener(settings.theme, settings.colorPalette, undefined, settings.customPalette);
  }, [settings.theme, settings.colorPalette, settings.customPalette]);

  useLayoutEffect(() => {
    applyCardSurface(settings.cardSurfaceStyle);
  }, [settings.cardSurfaceStyle]);

  useLayoutEffect(() => {
    applyNavBarColor(settings.navBarColor);
  }, [settings.navBarColor]);

  useLayoutEffect(() => {
    applyTopBarColor(settings.topBarColor);
  }, [settings.topBarColor]);

  useLayoutEffect(() => {
    applyAreaTones(settings.areaTones, paletteLightPrimary(settings.colorPalette || 'default', settings.customPalette));
  }, [settings.areaTones, settings.colorPalette, settings.customPalette]);

  useScrolledAttribute();

  useEffect(() => startSystemBarColorSync(), []);

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-platform', Capacitor.getPlatform());
  }, []);

  useLayoutEffect(() => {
    applyTextScale(settings.textScale);
  }, [settings.textScale]);

  useLayoutEffect(() => {
    applyPerformanceMode(isPerformanceModeOn(settings));
  }, [settings]);
}
