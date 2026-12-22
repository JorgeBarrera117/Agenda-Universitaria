import React from 'react';
import { Umbrella } from 'lucide-react';
import { useWeather } from '../state/weatherStore';
import { degrees, forecastDay, RAIN_CHANCE_SHOWN, weatherLabel } from '../utils/weather';
import { WeatherIcon } from './WeatherIcon';

interface WeatherDayBadgeProps {
  dateKey: string;
  dayName: string;
  onOpen: () => void;
  className?: string;
}

/**
 * El pronóstico de un día, «26°/34°», y el paraguas si puede llover. Va en la cápsula del día y en las
 * columnas de la semana. Sin pronóstico para ese día (pasado, lejano o clima apagado) no dibuja nada.
 */
export const WeatherDayBadge: React.FC<WeatherDayBadgeProps> = ({ dateKey, dayName, onOpen, className = '' }) => {
  const { enabled, forecast } = useWeather();
  const day = enabled ? forecastDay(forecast, dateKey) : undefined;
  if (!day) return null;
  const chance = day.rainChance ?? 0;
  const showRain = chance >= RAIN_CHANCE_SHOWN;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Clima del ${dayName.toLowerCase()}: ${weatherLabel(day.code)}, de ${degrees(day.minC)} a ${degrees(day.maxC)}${
        showRain ? `, ${chance} % de lluvia` : ''
      }. Ver el pronóstico`}
      className={`hit-44 inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold tabular-nums text-[var(--color-md-on-surface)] transition-opacity duration-150 hover:opacity-75 ${className}`}
    >
      <WeatherIcon code={day.code} className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" />
      {degrees(day.minC)}/{degrees(day.maxC)}
      {showRain && (
        <>
          <Umbrella className="ml-1 h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
          {chance} %
        </>
      )}
    </button>
  );
};
