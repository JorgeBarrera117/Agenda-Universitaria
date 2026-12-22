import type { WeatherState } from '../types';
import { degrees, forecastDay, RAIN_CHANCE_ALERT, weatherLabel } from './weather.ts';

/** Lo que dice la pieza del clima en la cabecera del Horario: el clima de ahora mismo. */
export function weatherNow(state: WeatherState, todayKey: string): { text: string; label: string; code: number } {
  if (!state.enabled) return { text: 'Ver el clima', label: 'Ver el clima de tu ciudad', code: 2 };
  if (!state.forecast) {
    const text = state.place || state.busy ? (state.busy ? 'Buscando el clima…' : 'Ver el clima') : 'Elige tu ciudad';
    return { text, label: `Clima: ${text}`, code: 2 };
  }
  const { currentTempC, currentCode } = state.forecast;
  const chance = forecastDay(state.forecast, todayKey)?.rainChance ?? 0;
  const now = `${degrees(currentTempC)} · ${weatherLabel(currentCode)}`;
  return {
    text: chance >= RAIN_CHANCE_ALERT ? `${degrees(currentTempC)} · lluvia ${chance} %` : now,
    label: `Clima de ahora: ${now}${chance >= RAIN_CHANCE_ALERT ? `, hoy ${chance} % de lluvia` : ''}. Ver el pronóstico`,
    code: currentCode,
  };
}

/** «Tu ubicación» o la ciudad sin la región ni el país, para espacios cortos. */
export const shortPlaceName = (name: string): string => name.split(',')[0];
