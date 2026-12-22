import type { ScheduleSlot } from '../../schedule/types';
import { isSlotVirtual } from '../../schedule/utils/slotModality.ts';
import type { TimeFormat } from '../../settings/types';
import type { Subject } from '../../subjects/types';
import { fromDateKey, toDateKey } from '../../../shared/utils/calendarDates.ts';
import { formatClockTime } from '../../../shared/utils/timeFormat.ts';
import type { WeatherDay, WeatherForecast, WeatherHour, WeatherPlace } from '../types';

/**
 * Lógica pura del clima (ADR 052), gemela de Weather.kt en la app nativa: leer Open-Meteo, poner
 * nombre a cada código y decidir si hace falta paraguas. Sin red ni almacenamiento: se prueba con
 * `npm run test:clima`.
 */

/** Desde esta probabilidad se dice que va a llover. */
export const RAIN_CHANCE_ALERT = 50;
/** Desde esta probabilidad la cápsula del día muestra el paraguas. */
export const RAIN_CHANCE_SHOWN = 30;
/** Un pronóstico más viejo ya no sirve para avisar. */
const USABLE_MS = 2 * 24 * 60 * 60_000;
const MAX_HOURS = 168;
const MAX_DAYS = 7;

export type WeatherKind = 'sun' | 'cloudSun' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm' | 'unknown';

/** Familia de un código WMO: de ella salen el ícono y el nombre. */
export function weatherKind(code: number): WeatherKind {
  if (code === 0 || code === 1) return 'sun';
  if (code === 2) return 'cloudSun';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95 && code <= 99) return 'storm';
  return 'unknown';
}

const KIND_LABEL: Record<WeatherKind, string> = {
  sun: 'Despejado',
  cloudSun: 'Parcialmente nublado',
  cloud: 'Nublado',
  fog: 'Niebla',
  drizzle: 'Llovizna',
  rain: 'Lluvia',
  snow: 'Nieve',
  storm: 'Tormenta',
  unknown: 'Sin datos',
};

export function weatherLabel(code: number): string {
  return code === 1 ? 'Mayormente despejado' : KIND_LABEL[weatherKind(code)];
}

export function isRainCode(code: number): boolean {
  const kind = weatherKind(code);
  return kind === 'drizzle' || kind === 'rain' || kind === 'storm';
}

/** «18°», o «–» sin dato. */
export function degrees(value: number | null | undefined): string {
  if (value === null || value === undefined) return '–';
  // `+ 0` evita «-0°»
  return `${Math.round(value) + 0}°`;
}

export function isRainyHour(hour: WeatherHour): boolean {
  if ((hour.rainChance ?? 0) >= RAIN_CHANCE_ALERT) return true;
  return isRainCode(hour.code) && (hour.rainChance ?? 100) >= RAIN_CHANCE_SHOWN;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Clave de la hora en curso: «AAAA-MM-DDTHH:00». */
export function hourKey(date: Date): string {
  return `${toDateKey(date)}T${pad(date.getHours())}:00`;
}

/** «HH:mm» de una hora del pronóstico. */
export const hourClock = (hour: WeatherHour): string => hour.time.slice(11, 16);

export function isUsable(forecast: WeatherForecast, nowMs: number): boolean {
  return nowMs - forecast.fetchedAt < USABLE_MS;
}

export function forecastDay(forecast: WeatherForecast | null | undefined, dateKey: string): WeatherDay | undefined {
  return forecast?.days.find((day) => day.date === dateKey);
}

/** Las próximas `count` horas, desde la que está en curso. */
export function hoursFrom(forecast: WeatherForecast, now: Date, count = 24): WeatherHour[] {
  const from = hourKey(now);
  return forecast.hours.filter((hour) => hour.time >= from).slice(0, count);
}

/** El pronóstico de la hora en que cae `time` («14:30» → 14:00). */
export function hourAt(forecast: WeatherForecast, dateKey: string, time: string): WeatherHour | undefined {
  const key = `${dateKey}T${time.slice(0, 2)}:00`;
  return forecast.hours.find((hour) => hour.time === key);
}

/** Primera y última hora con lluvia de un día, o null si no se espera. */
export function rainWindow(forecast: WeatherForecast, dateKey: string): { from: string; to: string } | null {
  const rainy = forecast.hours.filter((hour) => hour.time.startsWith(`${dateKey}T`) && isRainyHour(hour));
  if (rainy.length === 0) return null;
  return { from: hourClock(rainy[0]), to: hourClock(rainy[rainy.length - 1]) };
}

/** «Clima: Lluvia, de 15° a 31°, lo más caluroso hacia las 14:00. Lluvia probable de 13:00 a 17:00.» */
export function dayWeatherLine(day: WeatherDay, forecast: WeatherForecast, timeFormat: TimeFormat | undefined): string {
  const hottest = forecast.hours
    .filter((hour) => hour.time.startsWith(`${day.date}T`) && hour.tempC !== null)
    .reduce<WeatherHour | null>((best, hour) => (best === null || (hour.tempC ?? 0) > (best.tempC ?? 0) ? hour : best), null);
  const clock = (time: string) => formatClockTime(time, timeFormat);
  const range = day.minC !== null && day.maxC !== null ? `, de ${degrees(day.minC)} a ${degrees(day.maxC)}` : '';
  const heat = hottest ? `, lo más caluroso hacia las ${clock(hourClock(hottest))}` : '';
  const rain = rainWindow(forecast, day.date);
  let rainText = '';
  if (rain) {
    if (rain.from <= '02:00' && rain.to >= '21:00') rainText = ' Lluvia probable todo el día.';
    else if (rain.from === rain.to) rainText = ` ${sentence(`Lluvia probable hacia las ${clock(rain.from)}`)}`;
    else rainText = ` ${sentence(`Lluvia probable de ${clock(rain.from)} a ${clock(rain.to)}`)}`;
  }
  return `${sentence(`Clima: ${weatherLabel(day.code)}${range}${heat}`)}${rainText}`;
}

/** Cierra con punto, salvo si ya termina en uno («…hacia las 2:00 p. m.»). */
const sentence = (text: string): string => (text.endsWith('.') ? text : `${text}.`);

const toMinutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/**
 * El aviso de paraguas: si llueve desde una hora antes de una clase presencial hasta su final. Las
 * clases virtuales no cuentan. null si no hace falta.
 */
export function rainAdvice(
  slots: readonly ScheduleSlot[],
  subjects: readonly Subject[],
  dateKey: string,
  forecast: WeatherForecast,
  timeFormat: TimeFormat | undefined
): string | null {
  const weekday = ((fromDateKey(dateKey).getDay() + 6) % 7) + 1;
  const hits: { name: string; time: string }[] = [];
  const inPerson = slots
    .filter((slot) => slot.dayOfWeek === weekday && !isSlotVirtual(slot))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  for (const slot of inPerson) {
    const start = toMinutes(slot.startTime);
    const end = toMinutes(slot.endTime);
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    for (let minute = Math.max(0, Math.floor((start - 60) / 60) * 60); minute < end; minute += 60) {
      const hour = hourAt(forecast, dateKey, `${pad(minute / 60)}:00`);
      if (!hour || !isRainyHour(hour)) continue;
      hits.push({ name: subjects.find((s) => s.id === slot.subjectId)?.name ?? 'clase', time: hourClock(hour) });
      break;
    }
  }
  if (hits.length === 0) return null;
  const names = [...new Set(hits.map((hit) => hit.name))];
  if (names.length === 1) {
    return `Puede llover hacia las ${formatClockTime(hits[0].time, timeFormat)}, cuando tienes ${names[0]}: lleva paraguas.`;
  }
  const shown = names.slice(0, 3);
  const list = `${shown.slice(0, -1).join(', ')} y ${shown[shown.length - 1]}`;
  return `Puede llover a la hora de tus clases de ${list}: lleva paraguas.`;
}

/** Las frases del clima para el resumen de un día: el pronóstico y, si toca, el paraguas. */
export function daySummaryWeather(
  slots: readonly ScheduleSlot[],
  subjects: readonly Subject[],
  dateKey: string,
  forecast: WeatherForecast,
  adviseRain: boolean,
  timeFormat: TimeFormat | undefined
): { line: string | null; umbrella: string | null } {
  const day = forecastDay(forecast, dateKey);
  return {
    line: day ? dayWeatherLine(day, forecast, timeFormat) : null,
    umbrella: adviseRain ? rainAdvice(slots, subjects, dateKey, forecast, timeFormat) : null,
  };
}

/* ------------------------------------------------------------------------------------------------
 * Lectura de Open-Meteo: la respuesta es de un servicio ajeno, así que se valida campo por campo.
 * ---------------------------------------------------------------------------------------------- */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const asNumber = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const asChance = (value: unknown): number | null => {
  const number = asNumber(value);
  return number === null ? null : Math.min(100, Math.max(0, Math.round(number)));
};
const asCode = (value: unknown): number => asNumber(value) ?? -1;

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const HOUR_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function parseOpenMeteoForecast(raw: unknown, placeName: string, fetchedAt: number): WeatherForecast {
  if (!isRecord(raw)) throw new Error('Respuesta del clima no válida');
  const current = isRecord(raw.current) ? raw.current : {};
  const hourly = isRecord(raw.hourly) ? raw.hourly : {};
  const daily = isRecord(raw.daily) ? raw.daily : {};

  const hourTemps = asList(hourly.temperature_2m);
  const hourChances = asList(hourly.precipitation_probability);
  const hourCodes = asList(hourly.weather_code);
  const hours = asList(hourly.time)
    .slice(0, MAX_HOURS)
    .flatMap((time, i): WeatherHour[] =>
      typeof time === 'string' && HOUR_PATTERN.test(time)
        ? [{ time, tempC: asNumber(hourTemps[i]), rainChance: asChance(hourChances[i]), code: asCode(hourCodes[i]) }]
        : []
    );

  const maxs = asList(daily.temperature_2m_max);
  const mins = asList(daily.temperature_2m_min);
  const dayChances = asList(daily.precipitation_probability_max);
  const dayCodes = asList(daily.weather_code);
  const days = asList(daily.time)
    .slice(0, MAX_DAYS)
    .flatMap((date, i): WeatherDay[] =>
      typeof date === 'string' && DAY_PATTERN.test(date)
        ? [{ date, maxC: asNumber(maxs[i]), minC: asNumber(mins[i]), rainChance: asChance(dayChances[i]), code: asCode(dayCodes[i]) }]
        : []
    );
  if (days.length === 0) throw new Error('Respuesta del clima sin días');

  return {
    placeName,
    fetchedAt,
    currentTempC: asNumber(current.temperature_2m),
    currentCode: asCode(current.weather_code),
    hours,
    days,
  };
}

const roundCoordinate = (value: number): number => Math.round(value * 100) / 100;

export function roundPlace(place: WeatherPlace): WeatherPlace {
  return { ...place, latitude: roundCoordinate(place.latitude), longitude: roundCoordinate(place.longitude) };
}

export function isValidPlace(value: unknown): value is WeatherPlace {
  if (!isRecord(value)) return false;
  const latitude = asNumber(value.latitude);
  const longitude = asNumber(value.longitude);
  return (
    typeof value.name === 'string' &&
    latitude !== null &&
    longitude !== null &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

/** Ciudades del buscador: «Medellín, Antioquia, Colombia». */
export function parseOpenMeteoPlaces(raw: unknown): WeatherPlace[] {
  if (!isRecord(raw)) return [];
  return asList(raw.results).flatMap((item): WeatherPlace[] => {
    if (!isRecord(item) || typeof item.name !== 'string' || !item.name.trim()) return [];
    const parts = [item.name, item.admin1, item.country].filter((part): part is string => typeof part === 'string' && part.trim() !== '');
    const place = { name: [...new Set(parts)].join(', ').slice(0, 80), latitude: item.latitude, longitude: item.longitude };
    return isValidPlace(place) ? [roundPlace(place)] : [];
  });
}
