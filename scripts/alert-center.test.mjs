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

test('una clase con dos momentos es una sola fila, en el sitio del primero que suena', () => {
  const both = { ...settings, notifyAtClassStart: true, dailySummaryEnabled: false };
  const alerts = center.buildUpcomingAlerts([slot], [subject], [], both, fromDateKey('2026-12-16', '06:00'));
  assert.equal(alerts.length, 2);
  const [group] = center.groupAlertsByDay(alerts, '2026-12-16', longDayLabel);
  assert.equal(group.alerts.length, 1);
  assert.deepEqual(center.alertRowText(group.alerts[0], '2026-12-16', both), {
    title: 'Cálculo (prueba)',
    detail: '10:00 – 12:00 · A1',
    extra: '15 min antes y al empezar',
  });
  // Agrupar dos veces no acumula momentos: la lista original no cambia
  assert.deepEqual(center.groupAlertsByDay(alerts, '2026-12-16', longDayLabel)[0].alerts[0].moments, ['before', 'start']);
  // Ya sonó el de antes: queda solo el de «al empezar»
  const later = center.groupAlertsByDay(center.buildUpcomingAlerts([slot], [subject], [], both, fromDateKey('2026-12-16', '09:50')), '2026-12-16', longDayLabel);
  assert.equal(center.alertRowText(later[0].alerts[0], '2026-12-16', both).extra, 'Al empezar');
});

test('las filas hablan desde hoy, no desde el día en que suena el aviso', () => {
  const events = [task('t1', '2026-12-20', { time: '23:59', subjectId: 's1' })];
  const alerts = center.buildUpcomingAlerts([{ ...slot, dayOfWeek: 5 }], [subject], events, settings, fromDateKey('2026-12-16', '06:00'));
  const rows = alerts.map((alert) => center.alertRowText(alert, '2026-12-16', settings));
  // Suena el sábado 19 («Vence mañana» en la notificación); en el panel, la fecha
  assert.deepEqual(rows.find((row) => row.title === 'Tarea t1 (prueba)'), { title: 'Tarea t1 (prueba)', detail: 'Tarea: vence dom 20 dic, 23:59', extra: 'Cálculo (prueba)' });
  assert.equal(rows.find((row) => row.detail === 'Resumen del día').title, '1 clase');
});

test('la cabecera dice el próximo aviso', () => {
  const alerts = center.buildUpcomingAlerts([slot], [subject], [], settings, fromDateKey('2026-12-15', '12:00'));
  const groups = center.groupAlertsByDay(alerts, '2026-12-15', longDayLabel);
  assert.equal(center.nextAlertLabel(groups, '2026-12-15', '24h'), 'Próximo aviso: mañana, 07:00');
  assert.equal(center.nextAlertLabel(groups, '2026-12-15', '12h'), 'Próximo aviso: mañana, 7:00 a. m.');
  assert.equal(center.nextAlertLabel([], '2026-12-15', '24h'), 'Sin avisos en 7 días');
});

test('se abren dos días y el resto queda a un toque; un solo día de más no se esconde', () => {
  const days = (n) => Array.from({ length: n }, (_, i) => ({ label: `d${i}`, dateKey: `2026-12-1${i}`, alerts: [] }));
  assert.deepEqual([3, 4, 7].map((n) => [center.splitDays(days(n)).first.length, center.splitDays(days(n)).rest.length]), [[3, 0], [2, 2], [2, 5]]);
});

test('los textos de la notificación: hora y aula primero, sin huecos', async () => {
  const { describeSlot, testNotificationBody } = await import('../src/shared/services/notificationTexts.ts');
  const full = describeSlot({ ...slot, building: 'Edificio A' }, [subject], { ...settings, reminderLeadMinutes: 60 });
  assert.deepEqual([full.before.title, full.before.body], ['En 1 h: Cálculo (prueba)', 'Empieza a las 10:00 · A1 (Edificio A) · MAT-1']);
  assert.deepEqual([full.start.title, full.start.body], ['Empieza Cálculo (prueba)', '10:00 – 12:00 · A1 (Edificio A) · MAT-1']);
  const bare = describeSlot({ ...slot, classroom: '' }, [{ ...subject, code: '' }], settings);
  assert.equal(bare.before.body, 'Empieza a las 10:00');
  assert.equal(describeSlot({ ...slot, modality: 'virtual', classroom: '' }, [subject], settings).start.body, '10:00 – 12:00 · Virtual · MAT-1');
  assert.equal(testNotificationBody({ ...settings, notifyAtClassStart: true, reminderLeadMinutes: 30 }, true), 'Todo listo: te avisará 30 min antes de cada clase y al empezar.');
  assert.match(testNotificationBody(settings, false), /navegador/);
});
