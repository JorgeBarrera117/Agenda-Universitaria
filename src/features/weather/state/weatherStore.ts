import { useSyncExternalStore } from 'react';
import { getBoolPref, getStringPref, removePref, setBoolPref, setStringPref } from '../../../shared/utils/uiPreferences';
import { downloadForecast, locateDevice } from '../services/weatherService';
import type { WeatherForReminders, WeatherForecast, WeatherPlace, WeatherState } from '../types';
import { isUsable, isValidPlace, roundPlace } from '../utils/weather';

/**
 * El clima en este equipo (ADR 052): una sola instancia para toda la app. Lo elegido y el último
 * pronóstico viven en localStorage, no en la base ni en las copias: la ubicación es de este equipo.
 */
const KEY_ENABLED = 'clima.activo';
const KEY_RAIN = 'clima.paraguas';
const KEY_PLACE = 'clima.lugar';
const KEY_FORECAST = 'clima.pronostico';

/** Con la app a la vista, el clima se renueva cada 30 minutos (Open-Meteo lo actualiza cada 15). */
const FRESH_MS = 30 * 60_000;
/** Escondida (escritorio, en la bandeja), cada 6 horas: basta para el resumen del día. */
const BACKGROUND_FRESH_MS = 6 * 60 * 60_000;
const TICK_MS = 5 * 60_000;

function readJson<T>(key: string, isValid: (value: unknown) => value is T): T | null {
  const raw = getStringPref(key);
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return isValid(value) ? value : null;
  } catch {
    return null;
  }
}

const isForecast = (value: unknown): value is WeatherForecast => {
  if (typeof value !== 'object' || value === null) return false;
  const forecast = value as Partial<WeatherForecast>;
  return typeof forecast.fetchedAt === 'number' && Array.isArray(forecast.hours) && Array.isArray(forecast.days);
};

let state: WeatherState = {
  enabled: getBoolPref(KEY_ENABLED, false),
  rainAdvice: getBoolPref(KEY_RAIN, true),
  place: readJson(KEY_PLACE, isValidPlace),
  forecast: readJson(KEY_FORECAST, isForecast),
  busy: false,
  error: null,
};

const listeners = new Set<() => void>();

function patch(next: Partial<WeatherState>): void {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Cambia al elegir otro lugar o apagar el clima: una descarga anterior ya no debe escribir nada. */
let generation = 0;
let downloading: number | null = null;

async function refresh(force = false): Promise<void> {
  const { enabled, place, forecast } = state;
  if (!enabled || !place) return;
  if (!force && forecast && Date.now() - forecast.fetchedAt < FRESH_MS) return;
  if (downloading === generation) return;
  const mine = generation;
  downloading = mine;
  patch({ busy: true, error: null });
  try {
    const next = await downloadForecast(place);
    if (mine !== generation) return;
    setStringPref(KEY_FORECAST, JSON.stringify(next));
    patch({ forecast: next, busy: false });
  } catch {
    if (mine !== generation) return;
    patch({
      busy: false,
      error: state.forecast
        ? 'No se pudo actualizar el clima. Se muestra el último guardado.'
        : 'No se pudo traer el clima. Revisa tu conexión.',
    });
  } finally {
    if (downloading === mine) downloading = null;
  }
}

export const weatherStore = {
  refresh,

  setEnabled(enabled: boolean): void {
    generation += 1;
    setBoolPref(KEY_ENABLED, enabled);
    patch({ enabled, busy: false, error: null });
    if (enabled) void refresh();
  },

  setRainAdvice(rainAdvice: boolean): void {
    setBoolPref(KEY_RAIN, rainAdvice);
    patch({ rainAdvice });
  },

  choosePlace(place: WeatherPlace): void {
    generation += 1;
    const rounded = roundPlace(place);
    setStringPref(KEY_PLACE, JSON.stringify(rounded));
    removePref(KEY_FORECAST);
    patch({ place: rounded, forecast: null, busy: false, error: null });
    void refresh(true);
  },

  async useDeviceLocation(): Promise<void> {
    generation += 1;
    const mine = generation;
    patch({ busy: true, error: null });
    const result = await locateDevice();
    if (mine !== generation) return;
    if (result.status === 'ok') {
      this.choosePlace(result.place);
      return;
    }
    patch({
      busy: false,
      error:
        result.status === 'denied'
          ? 'La ubicación está bloqueada. Permítela en tu equipo o escribe tu ciudad.'
          : 'No se pudo saber dónde estás. Activa la ubicación del equipo o escribe tu ciudad.',
    });
  },
};

/** Mantiene el clima al día mientras la app está abierta. Devuelve la función para parar. */
export function startWeatherUpdates(): () => void {
  const tick = () => {
    const hidden = document.visibilityState === 'hidden';
    const age = Date.now() - (state.forecast?.fetchedAt ?? 0);
    if (!hidden || (window.electronAPI && age >= BACKGROUND_FRESH_MS)) void refresh();
  };
  tick();
  const timer = window.setInterval(tick, TICK_MS);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('online', tick);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', tick);
    window.removeEventListener('online', tick);
  };
}

export function useWeather(): WeatherState {
  return useSyncExternalStore(subscribe, () => state);
}

/** Para los avisos: null con el clima apagado o un pronóstico demasiado viejo. */
export function forReminders(current: Pick<WeatherState, 'enabled' | 'forecast' | 'rainAdvice'>): WeatherForReminders | null {
  if (!current.enabled || !current.forecast || !isUsable(current.forecast, Date.now())) return null;
  return { forecast: current.forecast, adviseRain: current.rainAdvice };
}
