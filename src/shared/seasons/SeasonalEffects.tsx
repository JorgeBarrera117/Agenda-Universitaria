import React from 'react';
import { useAppSettings } from '../../features/settings/hooks/useAppSettings';
import { useSeason } from './useSeason';
import { isPerformanceModeOn } from '../utils/deviceProfile';
import { SeasonCanvas } from './SeasonCanvas';
import { createFireworksScene, createSnowScene } from './seasonScenes';

interface SeasonalEffectsProps {
  /** Hay un apunte o un formulario a pantalla completa: ahí el adorno distrae y se quita. */
  hidden?: boolean;
}

/**
 * Efecto animado de la temporada, en la capa del fondo: nieve en Navidad, fuegos artificiales y
 * chispas en Año Nuevo.
 * - No se monta con el Modo Ultra Fluidez ni con un apunte abierto.
 * - El CSS lo esconde si el sistema pide reducir el movimiento.
 */
export const SeasonalEffects: React.FC<SeasonalEffectsProps> = ({ hidden = false }) => {
  const season = useSeason();
  const { settings } = useAppSettings();
  if (hidden || !season || isPerformanceModeOn(settings)) return null;
  return season === 'christmas' ? (
    <SeasonCanvas key="christmas" createScene={createSnowScene} className="dark:text-white" />
  ) : (
    <SeasonCanvas key="newyear" createScene={createFireworksScene} />
  );
};
