import React from 'react';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun, type LucideIcon } from 'lucide-react';
import { weatherKind, type WeatherKind } from '../utils/weather';

const KIND_ICON: Record<WeatherKind, LucideIcon> = {
  sun: Sun,
  cloudSun: CloudSun,
  cloud: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
  unknown: Cloud,
};

/** Ícono de un código del pronóstico. Es decorativo: el texto de al lado dice el clima. */
export const WeatherIcon: React.FC<{ code: number; className?: string }> = ({ code, className }) => {
  const Icon = KIND_ICON[weatherKind(code)];
  return <Icon className={className} aria-hidden="true" />;
};
