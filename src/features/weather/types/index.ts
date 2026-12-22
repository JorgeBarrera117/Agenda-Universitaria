/** El clima de la ciudad del estudiante (ADR 052). Los mismos datos que en la app nativa. */

/** El lugar del pronóstico: la ubicación aproximada del equipo o una ciudad buscada. */
export interface WeatherPlace {
  name: string;
  /** Redondeadas a 2 decimales (cerca de 1 km): nunca se guarda ni se envía la posición exacta. */
  latitude: number;
  longitude: number;
  fromDevice?: boolean;
}

export interface WeatherHour {
  /** Hora local del lugar: «AAAA-MM-DDTHH:mm». */
  time: string;
  tempC: number | null;
  /** Probabilidad de lluvia, 0-100. */
  rainChance: number | null;
  /** Código WMO. */
  code: number;
}

export interface WeatherDay {
  /** AAAA-MM-DD */
  date: string;
  maxC: number | null;
  minC: number | null;
  rainChance: number | null;
  code: number;
}

export interface WeatherForecast {
  placeName: string;
  /** Cuándo se descargó (milisegundos). */
  fetchedAt: number;
  currentTempC: number | null;
  currentCode: number;
  hours: WeatherHour[];
  days: WeatherDay[];
}

export interface WeatherState {
  enabled: boolean;
  /** Avisar en el resumen del día si va a llover a la hora de una clase presencial. */
  rainAdvice: boolean;
  place: WeatherPlace | null;
  forecast: WeatherForecast | null;
  busy: boolean;
  error: string | null;
}

/** Lo que necesitan los avisos: el pronóstico utilizable y si se avisa del paraguas. */
export interface WeatherForReminders {
  forecast: WeatherForecast;
  adviseRain: boolean;
}
