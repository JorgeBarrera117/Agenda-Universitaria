/**
 * Pruebas del panel de avisos de la campana (ADR 044). Datos inventados.
 *   npm run test:agenda
 */
process.env.TZ = 'America/Guayaquil';
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const center = await import('../src/features/alerts/utils/alertCenter.ts');
const { fromDateKey, toDateKey, longDayLabel } = await import('../src/features/agenda/utils/agendaDates.ts');

const settings = {
  notificationsEnabled: true,
  notify15MinBefore: true,
  notifyAtClassStart: false,
  reminderLeadMinutes: 15,
  dailySummaryEnabled: true,
  dailySummaryTime: '07:00',
  timeFormat: '24h',
};
const subject = { id: 's1', name: 'Cálculo (prueba)', code: 'MAT-1', color: '#00639B', icon: 'book' };
// Miércoles 16 de diciembre de 2026 = día 3 de la semana
const slot = { id: 'c1', subjectId: 's1', dayOfWeek: 3, startTime: '10:00', endTime: '12:00', classroom: 'A1' };
const task = (id, date, extra = {}) => ({
  id,
  type: 'task',
  title: `Tarea ${id} (prueba)`,
  date,
  remind: '1d',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...extra,
});
const stamp = (a) => `${toDateKey(a.at)} ${String(a.at.getHours()).padStart(2, '0')}:${String(a.at.getMinutes()).padStart(2, '0')} ${a.kind}`;

test('lo que viene: clase, resumen y agenda de los próximos 7 días, en orden', () => {
  const events = [task('t1', '2026-12-18', { time: '23:59' }), task('t2', '2027-01-30')];
  const alerts = center.buildUpcomingAlerts([slot], [subject], events, settings, fromDateKey('2026-12-16', '06:00'));
  // El miércoles 23 ya queda fuera (hoy + 6 días); la tarea de 2027, también
  assert.deepEqual(alerts.map(stamp), ['2026-12-16 07:00 summary', '2026-12-16 09:45 class', '2026-12-17 23:59 agenda']);
});

test('un día libre no muestra clases ni resumen', () => {
  const holiday = { ...task('h1', '2026-12-16'), type: 'holiday', remind: 'none' };
  const alerts = center.buildUpcomingAlerts([slot], [subject], [holiday], settings, fromDateKey('2026-12-16', '06:00'));
  assert.deepEqual(alerts, []);
});

test('lo que ya sonó no aparece y el día 7 sí', () => {
  const alerts = center.buildUpcomingAlerts([slot], [subject], [], settings, fromDateKey('2026-12-16', '12:00'), 8);
  assert.deepEqual(alerts.map(stamp), ['2026-12-23 07:00 summary', '2026-12-23 09:45 class']);
});

test('una fecha larga para el resto de los días', () => {
  const alerts = center.buildUpcomingAlerts([{ ...slot, dayOfWeek: 6 }], [subject], [], settings, fromDateKey('2026-12-16', '12:00'));
  assert.deepEqual(center.groupAlertsByDay(alerts, '2026-12-16', longDayLabel).map((g) => g.label), ['Sábado 19 de diciembre']);
});

test('pendiente: cumpleaños de hoy y vencidas sin hacer, de la más reciente a la más vieja', () => {
  const events = [
    task('a', '2026-12-10'),
    task('b', '2026-12-15', { subjectId: 's1' }),
    task('c', '2026-12-14', { done: true }),
    task('d', '2026-12-20'),
    { ...task('e', '2026-12-16'), type: 'birthday', title: 'Cumpleaños de Ana (prueba)' },
  ];
  const items = center.buildPendingItems(events, [subject], '2026-12-16');
  assert.deepEqual(
    items.map((i) => [i.kind, i.eventId, i.detail]),
    [
      ['birthday', 'e', 'Es hoy'],
      ['overdue', 'b', 'Venció ayer · Cálculo (prueba)'],
      ['overdue', 'a', 'Venció jue 10 dic'],
    ]
  );
});

test('el punto: solo con algo pendiente que no se vio', () => {
  const items = center.buildPendingItems([task('a', '2026-12-10')], [], '2026-12-16');
  assert.equal(center.hasUnseenPending(items, new Set()), true);
  assert.equal(center.hasUnseenPending(items, new Set(items.map((i) => i.id))), false);
  // Si la tarea cambia de fecha y vuelve a vencer, cuenta como nueva
  const moved = center.buildPendingItems([task('a', '2026-12-12')], [], '2026-12-16');
  assert.equal(center.hasUnseenPending(moved, new Set(items.map((i) => i.id))), true);
});

test('agrupar por día: Hoy, Mañana y la fecha larga', () => {
  const alerts = center.buildUpcomingAlerts([slot], [subject], [task('t1', '2026-12-18', { time: '23:59' })], settings, fromDateKey('2026-12-16', '06:00'));
  const groups = center.groupAlertsByDay(alerts, '2026-12-16', longDayLabel);
  assert.deepEqual(
    groups.map((g) => [g.label, g.alerts.length]),
    [
      ['Hoy', 2],
      ['Mañana', 1],
    ]
  );
});

test('a dónde lleva tocar un aviso', () => {
  assert.deepEqual(center.alertTarget({ kind: 'agenda', eventId: 'e1' }), { kind: 'event', id: 'e1' });
  assert.deepEqual(center.alertTarget({ kind: 'class', subject }), { kind: 'subject', id: 's1' });
  assert.deepEqual(center.alertTarget({ kind: 'summary' }), { kind: 'schedule' });
});
