/**
 * Pruebas del panel de avisos de la campana (ADR 044). Datos inventados.
 *   npm run test:agenda
 */
process.env.TZ = 'America/Guayaquil';
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const center = await import('../src/features/alerts/utils/alertCenter.ts');
const inboxLog = await import('../src/features/alerts/utils/alertLog.ts');
const { buildDaySummary, quietLine } = await import('../src/features/alerts/utils/daySummary.ts');
const { buildDatedSummaries } = await import('../src/shared/services/notificationTexts.ts');
const { fromDateKey, toDateKey } = await import('../src/features/agenda/utils/agendaDates.ts');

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
  // El miércoles 23 ya queda fuera (hoy + 6 días); la tarea de 2027, también. El viernes no hay clases, pero sí una tarea
  assert.deepEqual(alerts.map(stamp), ['2026-12-16 07:00 summary', '2026-12-16 09:45 class', '2026-12-17 23:59 agenda', '2026-12-18 07:00 summary']);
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

test('a dónde lleva tocar un aviso', () => {
  assert.deepEqual(center.alertTarget({ kind: 'agenda', eventId: 'e1' }), { kind: 'event', id: 'e1' });
  assert.deepEqual(center.alertTarget({ kind: 'class', subject }), { kind: 'subject', id: 's1' });
  assert.deepEqual(center.alertTarget({ kind: 'summary', dateKey: '2026-12-16' }), { kind: 'summary', dateKey: '2026-12-16' });
});

test('las filas hablan desde hoy, no desde el día en que suena el aviso', () => {
  const events = [task('t1', '2026-12-20', { time: '23:59', subjectId: 's1' })];
  const alerts = center.buildUpcomingAlerts([{ ...slot, dayOfWeek: 5 }], [subject], events, settings, fromDateKey('2026-12-16', '06:00'));
  const rows = alerts.map((alert) => center.alertRowText(alert, '2026-12-16', settings));
  // Suena el sábado 19 («Vence mañana» en la notificación); en el panel, la fecha
  assert.deepEqual(rows.find((row) => row.title === 'Tarea t1 (prueba)'), { title: 'Tarea t1 (prueba)', detail: 'Tarea: vence dom 20 dic, 23:59', extra: 'Cálculo (prueba)' });
  assert.equal(rows.find((row) => row.title.startsWith('Resumen')).detail, '1 clase');
});

test('la cabecera dice el próximo aviso', () => {
  const alerts = center.buildUpcomingAlerts([slot], [subject], [], settings, fromDateKey('2026-12-15', '12:00'));
  assert.equal(center.nextAlertLabel(alerts, '2026-12-15', '24h'), 'Próximo aviso: mañana, 07:00');
  assert.equal(center.nextAlertLabel(alerts, '2026-12-15', '12h'), 'Próximo aviso: mañana, 7:00 a. m.');
  assert.equal(center.nextAlertLabel([], '2026-12-15', '24h'), 'Sin avisos en 7 días');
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

/* Avisos que llegan (ADR 054). Miércoles 16 de diciembre de 2026. */
const both = { ...settings, notifyAtClassStart: true };
const DAY = '2026-12-16';
const arrived = (from, to, events = [], slots = [slot]) => inboxLog.arrivedAlerts(slots, [subject], events, both, fromDateKey(DAY, from), fromDateKey(DAY, to));

test('los avisos llegan uno a uno, cada uno a su hora', () => {
  assert.deepEqual(arrived('00:00', '06:59'), []);
  assert.deepEqual(arrived('06:59', '07:00').map((row) => row.id), ['summary:2026-12-16']);
  assert.deepEqual(arrived('07:00', '09:44'), []);
  assert.deepEqual(arrived('09:44', '09:45').map((row) => row.id), ['class:c1:2026-12-16']);
  // «Al empezar» actualiza la misma fila
  const [start] = arrived('09:45', '10:00');
  assert.equal(start.id, 'class:c1:2026-12-16');
  assert.equal(new Date(start.at).getHours(), 10);
  // Con la app cerrada, al abrirla se anotan los que tocaron: la clase, una vez
  assert.deepEqual(arrived('00:00', '23:00').map((row) => row.id), ['summary:2026-12-16', 'class:c1:2026-12-16']);
});

test('lo que se creó después de su hora no llegó a avisar', () => {
  const late = { ...slot, createdAt: fromDateKey(DAY, '09:50').toISOString() };
  const [row] = arrived('09:00', '09:58', [], [late]);
  assert.equal(row, undefined);
  assert.equal(arrived('09:00', '10:01', [], [late]).length, 1);
});

test('desde cuándo se revisa: hoy la primera vez, una semana como mucho', () => {
  const now = fromDateKey(DAY, '12:00');
  const start = (last) => `${toDateKey(inboxLog.deliveryStart(last, now))} ${inboxLog.deliveryStart(last, now).getHours()}`;
  assert.equal(start(null), '2026-12-16 0');
  assert.equal(start('nada'), '2026-12-16 0');
  assert.equal(start(fromDateKey(DAY, '08:00').toISOString()), '2026-12-16 8');
  assert.equal(start(fromDateKey('2026-11-01').toISOString()), '2026-12-10 0');
  assert.equal(start(fromDateKey('2026-12-20').toISOString()), '2026-12-16 12');
});

test('hoy en «Avisos» y los demás días en el historial, lo último primero', () => {
  const event = task('t1', '2026-12-17', { subjectId: 's1' });
  const log = [
    ...inboxLog.arrivedAlerts([{ ...slot, dayOfWeek: 1 }], [subject], [], both, fromDateKey('2026-12-14'), fromDateKey('2026-12-14', '12:00')),
    ...arrived('00:00', '12:00', [event]),
  ];
  const news = [1, 2, 3, 4].map((n) => ({ id: `n${n}`, kind: 'new', eventId: `x${n}`, course: 'c', title: `Foro ${n}`, type: 'forum', moment: { date: '2026-12-20' }, at: fromDateKey(DAY, '11:00').toISOString() }));
  const inbox = inboxLog.buildInbox(log, [...news, { ...news[0], id: 'n5', at: fromDateKey(DAY, '11:30').toISOString() }], [subject], [event], DAY);
  assert.deepEqual(inbox.today.map((row) => row.id.split(':')[0] + (row.type === 'campusMany' ? row.count : '')), ['campus', 'campus4', 'class', 'agenda', 'summary']);
  assert.deepEqual(inbox.history.map((day) => [day.dateKey, day.rows.length]), [['2026-12-14', 2]]);
  assert.equal(center.alertRowText(inbox.history[0].rows[1].alert, DAY, settings).title, 'Resumen del lunes 14 de diciembre');
  // La actividad se borró después: la fila se lee, pero ya no abre nada
  const without = inboxLog.buildInbox(log, [], [subject], [], DAY).today.find((row) => row.alert.kind === 'agenda');
  assert.equal(without.gone, true);
  assert.equal(center.alertRowText(without.alert, DAY, settings).title, 'Tarea t1 (prueba)');
});

test('el resumen cuenta también la agenda, y sale aunque no haya clases', () => {
  const events = [task('t1', DAY, { time: '23:59' }), { ...task('e1', DAY), type: 'exam' }, { ...task('t2', '2026-12-18'), type: 'exam' }, task('t3', DAY, { done: true })];
  const rows = buildDatedSummaries([slot], [subject], events, settings, null, fromDateKey(DAY, '06:00'));
  assert.deepEqual(rows.map((row) => [row.dateKey, row.title]), [
    [DAY, 'Hoy tienes 1 clase, 1 examen y 1 tarea'],
    ['2026-12-18', 'Hoy tienes 1 examen'],
  ]);
  assert.equal(rows[0].body, '10:00 Cálculo (prueba)\nTarea: Tarea t1 (prueba) (23:59) · Examen: Tarea e1 (prueba)');
  assert.deepEqual(buildDatedSummaries([slot], [subject], events, { ...settings, dailySummaryEnabled: false }, null, fromDateKey(DAY, '06:00')), []);
});

test('el resumen de hoy junta todo y dice qué queda', () => {
  const data = {
    slots: [slot, { ...slot, id: 'c2', startTime: '14:00', endTime: '15:00' }, { ...slot, id: 'c3', dayOfWeek: 4, startTime: '08:00' }],
    subjects: [subject],
    professors: [],
    events: [task('hoy', DAY), task('vieja', '2026-12-10'), task('mañana', '2026-12-17')],
    news: [],
    sessions: [{ id: 's', startedAt: fromDateKey(DAY, '09:00').toISOString(), minutes: 25 }],
  };
  const summary = buildDaySummary(data, DAY, fromDateKey(DAY, '12:30'));
  assert.deepEqual(summary.classes.map((item) => item.state), ['done', 'next']);
  assert.equal(summary.headline, 'Te quedan 1 clase y 1 tarea.');
  assert.deepEqual([summary.overdue.length, summary.studyMinutes, summary.tomorrow.counts, summary.tomorrow.firstClass], [1, 25, '1 clase y 1 tarea', '08:00']);
  assert.equal(buildDaySummary({ ...data, events: [] }, DAY, fromDateKey(DAY, '12:30')).headline, 'Te queda 1 clase.');
  assert.equal(buildDaySummary({ ...data, events: [] }, DAY, fromDateKey(DAY, '20:00')).headline, 'Ya terminaste todo lo de hoy.');
  // Un día pasado: cómo fue, sin «queda» ni «mañana»
  const past = buildDaySummary(data, DAY, fromDateKey('2026-12-18', '09:00'));
  assert.equal(past.headline, 'Hubo 2 clases y 1 tarea.');
  assert.deepEqual([past.classes[0].state, past.tomorrow, past.overdue.length], [null, undefined, 0]);
  // Lo vacío se dice en una línea, sin repetir el titular
  assert.equal(quietLine(summary, false), null);
  assert.equal(quietLine(summary, true), 'Sin novedades del campus hoy.');
  const free = buildDaySummary({ ...data, slots: [], events: [], sessions: [] }, DAY, fromDateKey(DAY, '12:30'));
  assert.equal(quietLine(free, true), 'Sin novedades del campus ni estudio hoy.');
  const onlyClasses = buildDaySummary({ ...data, events: [], sessions: [] }, DAY, fromDateKey('2026-12-18', '09:00'));
  assert.equal(quietLine(onlyClasses, false), 'Sin actividades ni estudio ese día.');
});
