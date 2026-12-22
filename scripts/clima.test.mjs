/**
 * Pruebas del clima (ADR 052): lectura de Open-Meteo, el aviso de paraguas y el resumen del día.
 * Son los mismos casos que WeatherTest.kt en la app nativa. Datos inventados.
 *   npm run test:clima
 */
process.env.TZ = 'America/Guayaquil';
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const weather = await import('../src/features/weather/utils/weather.ts');
const { weatherNow } = await import('../src/features/weather/utils/weatherSummary.ts');

const TUESDAY = '2026-12-22';
const subjects = [
  { id: 'c', name: 'Cálculo', color: '#00639B' },
  { id: 'f', name: 'Física', color: '#00639B' },
];
const slot = (id, subjectId, extra = {}) => ({ id, subjectId, dayOfWeek: 2, startTime: '14:00', endTime: '16:00', ...extra });
const forecast = (rainy = {}, temps = {}) => ({
  placeName: 'Bogotá',
  fetchedAt: 0,
  currentTempC: 17,
  currentCode: 3,
  hours: Array.from({ length: 24 }, (_, h) => {
    const clock = `${String(h).padStart(2, '0')}:00`;
    return { time: `${TUESDAY}T${clock}`, tempC: temps[clock] ?? 15, rainChance: rainy[clock] ?? 5, code: 3 };
  }),
  days: [{ date: TUESDAY, maxC: 31, minC: 15, rainChance: 80, code: 61 }],
});

test('lee el pronóstico de Open-Meteo', () => {
  const parsed = weather.parseOpenMeteoForecast(
    {
      current: { temperature_2m: 17.6, weather_code: 61 },
      hourly: {
        time: ['2026-12-22T10:00', '2026-12-22T11:00', 'basura'],
        temperature_2m: [17.6, 18.1],
        precipitation_probability: [80, null],
        weather_code: [61, 3],
      },
      daily: { time: [TUESDAY], weather_code: [63], temperature_2m_max: [21.4], temperature_2m_min: [9.8], precipitation_probability_max: [85] },
    },
    'Bogotá',
    42
  );
  assert.equal(parsed.currentTempC, 17.6);
  assert.equal(parsed.hours.length, 2);
  assert.equal(parsed.hours[0].rainChance, 80);
  assert.equal(parsed.hours[1].rainChance, null);
  assert.equal(weather.forecastDay(parsed, TUESDAY).rainChance, 85);
  assert.equal(weather.weatherLabel(63), 'Lluvia');
  assert.throws(() => weather.parseOpenMeteoForecast({ error: true }, 'X', 0));
});

test('lee las ciudades y redondea la posición', () => {
  const places = weather.parseOpenMeteoPlaces({
    results: [
      { name: 'Bogotá', latitude: 4.6123, longitude: -74.0789, admin1: 'Bogotá D.C.', country: 'Colombia' },
      { name: 'X' },
      { name: 'Y', latitude: 200, longitude: 0 },
    ],
  });
  assert.deepEqual(places, [{ name: 'Bogotá, Bogotá D.C., Colombia', latitude: 4.61, longitude: -74.08 }]);
  assert.deepEqual(weather.parseOpenMeteoPlaces({}), []);
});

test('avisa del paraguas solo en clases presenciales', () => {
  // Lluvia a las 13:00: el camino de ida a la clase de las 14:00
  const rain = forecast({ '13:00': 70 });
  assert.equal(
    weather.rainAdvice([slot('1', 'c')], subjects, TUESDAY, rain, '24h'),
    'Puede llover hacia las 13:00, cuando tienes Cálculo: lleva paraguas.'
  );
  assert.equal(weather.rainAdvice([slot('2', 'f', { modality: 'virtual' })], subjects, TUESDAY, rain, '24h'), null);
  // La lluvia de madrugada no cuenta
  assert.equal(weather.rainAdvice([slot('1', 'c')], subjects, TUESDAY, forecast({ '05:00': 90 }), '24h'), null);
  assert.equal(
    weather.rainAdvice([slot('1', 'c'), slot('2', 'f', { startTime: '16:00', endTime: '18:00' })], subjects, TUESDAY, forecast({ '15:00': 90 }), '24h'),
    'Puede llover a la hora de tus clases de Cálculo y Física: lleva paraguas.'
  );
});

test('el resumen dice las horas de lluvia y de más calor', () => {
  const day = forecast().days[0];
  const hot = forecast({ '13:00': 70, '17:00': 80 }, { '14:00': 31 });
  assert.equal(
    weather.dayWeatherLine(day, hot, '24h'),
    'Clima: Lluvia, de 15° a 31°, lo más caluroso hacia las 14:00. Lluvia probable de 13:00 a 17:00.'
  );
  // En 12 horas no queda un punto doble
  assert.equal(
    weather.dayWeatherLine(day, hot, '12h'),
    'Clima: Lluvia, de 15° a 31°, lo más caluroso hacia las 2:00 p. m. Lluvia probable de 1:00 p. m. a 5:00 p. m.'
  );
  assert.deepEqual(
    weather.hoursFrom(hot, new Date(2026, 11, 22, 22, 40)).map((h) => h.time),
    ['2026-12-22T22:00', '2026-12-22T23:00']
  );
});

test('la cabecera dice el clima de ahora, o la lluvia si hoy es probable', () => {
  const state = { enabled: true, rainAdvice: true, place: null, forecast: forecast(), busy: false, error: null };
  assert.equal(weatherNow(state, TUESDAY).text, '17° · lluvia 80 %');
  const dry = { ...state, forecast: { ...forecast(), days: [{ ...forecast().days[0], rainChance: 10 }] } };
  assert.equal(weatherNow(dry, TUESDAY).text, '17° · Nublado');
  assert.equal(weatherNow({ ...state, forecast: null }, TUESDAY).text, 'Elige tu ciudad');
  assert.equal(weatherNow({ ...state, enabled: false }, TUESDAY).text, 'Ver el clima');
});

test('un pronóstico de más de dos días ya no sirve para avisar', () => {
  assert.equal(weather.isUsable(forecast(), 47 * 3_600_000), true);
  assert.equal(weather.isUsable(forecast(), 49 * 3_600_000), false);
});

test('el resumen del día lleva el clima y el paraguas', async () => {
  const { buildDatedSummaries } = await import('../src/shared/services/notificationTexts.ts');
  const { buildUpcomingAlerts } = await import('../src/features/alerts/utils/alertCenter.ts');
  const now = new Date(2026, 11, 22, 6, 0);
  const settings = { notificationsEnabled: true, dailySummaryEnabled: true, dailySummaryTime: '07:00', timeFormat: '24h' };
  const rainy = { forecast: forecast({ '15:00': 60 }), adviseRain: true };
  const [summary] = buildDatedSummaries([slot('1', 'c')], subjects, [], settings, rainy, now);
  assert.equal(summary.title, 'Hoy tienes 1 clase');
  assert.match(summary.body, /^14:00 Cálculo\nClima: Lluvia, .* lleva paraguas\.$/);
  // Sin el resumen del día, el paraguas llega solo; con el aviso apagado, nada
  const off = { ...settings, dailySummaryEnabled: false };
  assert.equal(buildDatedSummaries([slot('1', 'c')], subjects, [], off, rainy, now)[0].title, 'Hoy lleva paraguas');
  assert.deepEqual(buildDatedSummaries([slot('1', 'c')], subjects, [], off, { ...rainy, adviseRain: false }, now), []);
  assert.deepEqual(buildDatedSummaries([slot('1', 'c')], subjects, [], settings, null, now), []);
  // La campana muestra el mismo texto, y un solo resumen por día
  const alerts = buildUpcomingAlerts([slot('1', 'c')], subjects, [], settings, now, 7, rainy).filter((a) => a.kind === 'summary');
  assert.deepEqual(alerts.map((a) => a.body), [summary.body]);
});
