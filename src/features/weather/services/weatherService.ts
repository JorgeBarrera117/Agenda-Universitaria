import type { WeatherForecast, WeatherPlace } from '../types';
import { parseOpenMeteoForecast, parseOpenMeteoPlaces } from '../utils/weather';

/**
 * Pronóstico y ciudades de Open-Meteo (ADR 052): gratis, sin cuenta ni clave. Solo se envían la
 * latitud y longitud redondeadas o la ciudad escrita; nada de la agenda.
 */
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const PLACES_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const TIMEOUT_MS = 20_000;
/** La ubicación aproximada del equipo sirve si tiene menos de 30 minutos. */
const LOCATION_MAX_AGE_MS = 30 * 60_000;

async function getJson(base: string, params: Record<string, string>): Promise<unknown> {
  const response = await fetch(`${base}?${new URLSearchParams(params).toString()}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<unknown>;
}

export async function downloadForecast(place: WeatherPlace): Promise<WeatherForecast> {
  const raw = await getJson(FORECAST_URL, {
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: 'temperature_2m,weather_code',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '7',
  });
  return parseOpenMeteoForecast(raw, place.name, Date.now());
}

export async function searchPlaces(query: string): Promise<WeatherPlace[]> {
  const clean = query.trim().slice(0, 60);
  if (clean.length < 2) return [];
  return parseOpenMeteoPlaces(await getJson(PLACES_URL, { name: clean, count: '8', language: 'es', format: 'json' }));
}

export type LocateResult = { status: 'ok'; place: WeatherPlace } | { status: 'denied' } | { status: 'unavailable' };

/** Ubicación aproximada del equipo; el navegador pide el permiso la primera vez. */
export function locateDevice(): Promise<LocateResult> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) {
      resolve({ status: 'unavailable' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          status: 'ok',
          place: { name: 'Tu ubicación', latitude: coords.latitude, longitude: coords.longitude, fromDevice: true },
        }),
      (error) => resolve({ status: error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
      { enableHighAccuracy: false, maximumAge: LOCATION_MAX_AGE_MS, timeout: TIMEOUT_MS }
    );
  });
}
