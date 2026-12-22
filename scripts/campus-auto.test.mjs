/**
 * ¿El campus se actualiza solo? Qué dicen Ajustes, Agenda → Campus y la campana. Node 24 ejecuta el TypeScript:
 *   npm run test:campus
 * Los datos son inventados: nunca pongas aquí un enlace real.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { campusAutoState, campusReminder, campusReminderLater, campusStaleText } = await import('../src/features/campus/utils/campusAuto.ts');

const NOW = Date.parse('2026-12-22T20:00:00Z');
const URL_ = 'https://campus.ejemplo.edu/calendar/export_execute.php';
const input = (connection, extra = {}) => ({ connection: connection && { id: 'connection', ...connection }, hasActivities: true, linkSupported: true, ...extra });
const state = (connection, extra) => campusAutoState(input(connection, extra), NOW);

test('sin campus no hay nada que avisar', () => {
  assert.equal(state(undefined, { hasActivities: false }), 'unused');
  assert.equal(campusReminder(input(undefined, { hasActivities: false }), NOW), null);
});

test('con actividades y sin enlace, no se actualiza solo', () => {
  assert.equal(state({ lastImportAt: '2026-12-17T23:31:00Z', lastSource: 'file' }, { hasActivities: false }), 'noLink');
  // De una copia: este equipo nunca leyó el calendario
  assert.equal(state(undefined), 'noLink');
});

test('un fallo suelto no se avisa; más de un día, sí', () => {
  assert.equal(state({ url: URL_, lastImportAt: '2026-12-22T19:00:00Z', lastErrorAt: '2026-12-22T19:30:00Z' }), 'working');
  const stale = { url: URL_, lastImportAt: '2026-12-19T19:00:00Z', lastErrorAt: '2026-12-22T19:30:00Z' };
  assert.equal(state(stale), 'failing');
  assert.equal(campusStaleText({ id: 'connection', ...stale }, NOW), 'Lleva 3 días sin poder actualizarse.');
  assert.equal(campusStaleText({ id: 'connection', lastImportAt: '2026-12-21T19:00:00Z' }, NOW), 'Lleva 1 día sin poder actualizarse.');
  // Tres días con la app cerrada y sin fallos: todavía no se ha intentado
  assert.equal(state({ url: URL_, lastImportAt: '2026-12-19T19:00:00Z' }), 'working');
  assert.equal(state({ url: URL_, lastImportAt: '2026-12-20T19:00:00Z', lastErrorAt: '2026-12-20T18:00:00Z' }), 'working');
});

test('en el navegador no se pide un enlace que no puede leer', () => {
  assert.equal(state(undefined, { linkSupported: false }), 'manual');
  assert.equal(campusReminder(input(undefined, { linkSupported: false }), NOW), null);
});

test('«Más tarde» lo calla dos semanas', () => {
  const reminderHiddenUntil = campusReminderLater(NOW);
  assert.equal(campusReminder(input({}), NOW), 'noLink');
  assert.equal(campusReminder(input({ reminderHiddenUntil }), NOW + 13 * 86_400_000), null);
  assert.equal(campusReminder(input({ reminderHiddenUntil }), NOW + 14 * 86_400_000), 'noLink');
});
