/**
 * Pruebas de los avisos y repeticiones de la agenda (ADR 043). Sin dependencias; Node 24 ejecuta el
 * TypeScript:
 *   npm run test:agenda
 */
process.env.TZ = 'America/Guayaquil';
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const alerts = await import('../src/features/agenda/utils/agendaAlerts.ts');
const dates = await import('../src/features/agenda/utils/agendaDates.ts');
const { agendaWhenLabel } = await import('../src/features/agenda/utils/agendaCardLabels.ts');
const { buildAgendaReminders } = await import('../src/features/agenda/services/agendaNotifications.ts');

const base = {
  id: 'e1',
  type: 'task',
  title: 'Informe (prueba)',
  date: '2026-12-20',
  time: '23:59',
  remind: '1d',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};
const at = (key, time = '00:00') => dates.fromDateKey(key, time);
const stamps = (event, now) => alerts.alertMoments(event, now).map((m) => `${dates.toDateKey(m.at)} ${String(m.at.getHours()).padStart(2, '0')}:${String(m.at.getMinutes()).padStart(2, '0')}`);

test('un solo aviso clásico se guarda como antes, sin lista', () => {
  assert.deepEqual(alerts.alertFields(['1d']), { remind: '1d', reminders: undefined });
  assert.deepEqual(alerts.alertFields([]), { remind: 'none', reminders: undefined });
});

test('varios avisos: lista ordenada y `remind` compatible', () => {
  assert.deepEqual(alerts.alertFields(['1w', '1h', '1d']), { remind: '1h', reminders: ['1h', '1d', '1w'] });
  // Solo avisos nuevos: el clásico más parecido que avise antes
  assert.deepEqual(alerts.alertFields(['3h']), { remind: '1d', reminders: ['3h'] });
  assert.deepEqual(alerts.alertFields(['15m']), { remind: '1h', reminders: ['15m'] });
});

test('si otra versión cambió `remind`, gana ese cambio', () => {
  assert.deepEqual(alerts.eventAlertLeads({ remind: '1h', reminders: ['1h', '1d', '1w'] }), ['1h', '1d', '1w']);
  assert.deepEqual(alerts.eventAlertLeads({ remind: '2d', reminders: ['1h', '1d', '1w'] }), ['2d']);
  assert.deepEqual(alerts.eventAlertLeads({ remind: 'none', reminders: ['1h', '1d'] }), []);
  assert.deepEqual(alerts.eventAlertLeads({ remind: '1d', reminders: ['xx', 5] }), ['1d']);
});

test('momentos: varios avisos, fecha elegida y aviso diario, sin repetir el mismo minuto', () => {
  const event = {
    ...base,
    ...alerts.alertFields(['1h', '1d']),
    remindAt: ['2026-12-18T10:00'],
    dailyReminder: { days: 3, time: '19:00' },
  };
  assert.deepEqual(stamps(event, at('2026-12-16', '12:00')), [
    '2026-12-17 19:00',
    '2026-12-18 10:00',
    '2026-12-18 19:00',
    '2026-12-19 19:00',
    '2026-12-19 23:59',
    '2026-12-20 19:00',
    '2026-12-20 22:59',
  ]);
});

test('el aviso diario no suena el mismo día después del evento', () => {
  const event = { ...base, time: '10:00', remind: 'none', dailyReminder: { days: 2, time: '19:00' } };
  assert.deepEqual(stamps(event, at('2026-12-17')), ['2026-12-18 19:00', '2026-12-19 19:00']);
});

test('una tarea hecha o un día libre no avisan', () => {
  assert.deepEqual(alerts.alertMoments({ ...base, done: true, dailyReminder: { days: 3, time: '19:00' } }, at('2026-12-16')), []);
  assert.deepEqual(alerts.alertMoments({ ...base, type: 'holiday', remind: 'at' }, at('2026-12-16')), []);
});

test('valores inválidos se descartan', () => {
  assert.deepEqual(alerts.cleanRemindAt(['2026-12-18T10:00', '2026-12-18T10:00', '2026-02-30T10:00', 'mañana', 3]), ['2026-12-18T10:00']);
  assert.equal(alerts.cleanDailyReminder({ days: 4, time: '19:00' }), undefined);
  assert.equal(alerts.cleanDailyReminder({ days: 3, time: '25:00' }), undefined);
  assert.deepEqual(alerts.cleanDailyReminder({ days: 3, time: '07:30', extra: 1 }), { days: 3, time: '07:30' });
});

test('repetir cada día, semana, 2 semanas y mes', () => {
  assert.deepEqual(dates.repeatDates('2026-12-30', { unit: 'day', every: 1 }, '2027-01-02', 30), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  assert.deepEqual(dates.repeatDates('2026-12-16', { unit: 'week', every: 2 }, '2027-01-14', 30), ['2026-12-16', '2026-12-30', '2027-01-13']);
  assert.deepEqual(dates.repeatDates('2027-01-31', { unit: 'month', every: 1 }, '2027-05-01', 30), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  assert.equal(dates.repeatDates('2026-12-16', { unit: 'day', every: 1 }, '2027-12-31', 30).length, 30);
});

test('cada año: la próxima fecha desde hoy', () => {
  assert.equal(dates.nextYearlyKey('2026-12-20', '2026-12-16'), '2026-12-20');
  assert.equal(dates.nextYearlyKey('2026-12-16', '2026-12-16'), '2026-12-16');
  assert.equal(dates.nextYearlyKey('2026-03-05', '2026-12-16'), '2027-03-05');
  assert.equal(dates.nextYearlyKey('2001-12-25', '2026-12-16'), '2026-12-25');
  assert.equal(dates.nextYearlyKey('2024-02-29', '2026-12-16'), '2027-02-28');
  assert.equal(dates.nextYearlyKey('2024-02-29', '2027-12-16'), '2028-02-29');
});

test('un cumpleaños de cada año ya pasado avisa en su fecha del año siguiente', () => {
  const birthday = { ...base, type: 'birthday', title: 'Cumpleaños de Ana (prueba)', date: '2026-03-05', time: undefined, remind: 'at', yearly: true };
  assert.deepEqual(stamps(birthday, at('2026-12-16')), ['2027-03-05 08:00']);
  assert.deepEqual(stamps({ ...birthday, yearly: undefined }, at('2026-12-16')), []);
});

test('el servicio de avisos: un aviso por momento, el primero con el id de siempre', () => {
  const event = { ...base, ...alerts.alertFields(['1h', '1d']) };
  const specs = buildAgendaReminders([event], [], at('2026-12-16'));
  assert.equal(specs.length, 2);
  assert.equal(new Set(specs.map((s) => s.id)).size, 2);
  assert.equal(specs[0].body, 'Vence mañana a las 23:59');
  assert.equal(specs[1].body, 'Vence hoy a las 23:59');
  const single = buildAgendaReminders([{ ...base }], [], at('2026-12-16'));
  assert.equal(single[0].id, specs[0].id);
});

/* ── Completar y límites (ADR 047) ── */

const completion = await import('../src/features/agenda/utils/agendaCompletion.ts');
const { AGENDA_LIMITS } = await import('../src/features/agenda/types/index.ts');

test('un examen rendido deja de avisar, también sus repasos', () => {
  const exam = { ...base, type: 'exam', study: ['3d', '1d'] };
  assert.equal(buildAgendaReminders([exam], [], at('2026-12-10')).length, 3);
  assert.deepEqual(buildAgendaReminders([{ ...exam, done: true }], [], at('2026-12-10')), []);
});

test('qué se completa y qué se guarda en `done`', () => {
  assert.deepEqual(['task', 'exam', 'lesson', 'forum', 'reminder', 'birthday', 'holiday'].filter(completion.isCompletable), ['task', 'exam', 'lesson', 'forum', 'reminder']);
  assert.equal(completion.storedDone('task', undefined), false);
  assert.equal(completion.storedDone('exam', false), undefined);
  assert.equal(completion.storedDone('reminder', true), true);
  assert.equal(completion.storedDone('birthday', true), undefined);
  assert.equal(completion.completionActionLabel('exam', false), 'Marcar como rendido');
});

test('el MCP anuncia los mismos límites que usa la app', async () => {
  const { TOOLS } = (await import('../electron/mcpProtocol.cjs')).default;
  for (const name of ['crear_evento', 'actualizar_evento']) {
    const fields = TOOLS.find((tool) => tool.name === name).inputSchema.properties;
    for (const [field, key] of [['titulo', 'title'], ['lugar', 'place'], ['notas', 'notes']])
      assert.match(fields[field].description, new RegExp(`Máx\\. ${AGENDA_LIMITS[key]} caracteres`));
  }
});

test('«Pasar a mañana» solo sale en lo pendiente que venció o es para hoy', () => {
  const today = '2026-12-20';
  assert.equal(completion.canPostpone(base, today), true);
  assert.equal(completion.canPostpone({ ...base, date: '2026-12-19' }, today), true);
  assert.equal(completion.canPostpone({ ...base, date: '2026-12-21' }, today), false);
  assert.equal(completion.canPostpone({ ...base, done: true }, today), false);
  assert.equal(completion.canPostpone({ ...base, type: 'holiday' }, today), false);
  assert.equal(completion.canPostpone({ ...base, type: 'reminder', yearly: true }, today), false);
});

test('la próxima clase de una materia salta hoy, los días libres y elige la primera del día', () => {
  const slot = (dayOfWeek, startTime) => ({ id: `${dayOfWeek}-${startTime}`, subjectId: 's1', dayOfWeek, startTime, endTime: '23:00' });
  // 2026-12-22 es martes
  const slots = [slot(2, '08:00'), slot(4, '10:00'), slot(4, '07:00'), { ...slot(3, '07:00'), subjectId: 'otra' }];
  const next = dates.nextClassOf('s1', slots, [], '2026-12-22');
  assert.deepEqual([next.date, next.slot.startTime], ['2026-12-24', '07:00']);
  const holiday = { ...base, type: 'holiday', date: '2026-12-23', endDate: '2026-12-25' };
  assert.equal(dates.nextClassOf('s1', slots, [holiday], '2026-12-22').date, '2026-12-29');
  assert.equal(dates.nextClassOf('sin-clases', slots, [], '2026-12-22'), null);
});

test('la tarjeta no repite la fecha que ya tiene a la izquierda', () => {
  const task = (date, time) => ({ id: 't', type: 'task', title: 'T', date, time, createdAt: 0 });
  const label = (event, shown) => agendaWhenLabel(event, '2026-12-29', (time) => time, shown);
  assert.equal(label(task('2027-01-04', '10:00'), false), 'Entrega: lun 4 ene, 10:00');
  assert.equal(label(task('2027-01-04', '10:00'), true), 'Entrega: 10:00');
  assert.equal(label(task('2027-01-04'), true), null);
  assert.equal(label(task('2026-12-30'), true), 'Entrega: mañana');
  const free = (date, endDate) => label({ ...task(date), type: 'holiday', endDate }, true);
  assert.equal(free('2026-12-28', '2026-12-31'), 'Hasta el jue 31 dic');
  assert.equal(free('2026-12-28', '2026-12-30'), 'Hasta mañana');
  assert.equal(free('2026-12-30', '2026-12-31'), 'Del mié 30 dic al jue 31 dic');
  assert.equal(free('2026-12-26', '2026-12-28'), 'Del sáb 26 dic al lun 28 dic');
});

// Enlaces dentro de las notas de una ficha (ADR 065)
const { splitLinks } = await import('../src/shared/utils/textLinks.ts');

test('las direcciones de una nota se separan del texto', () => {
  assert.deepEqual(splitLinks('Sin enlaces.'), [{ text: 'Sin enlaces.' }]);
  assert.deepEqual(splitLinks('Lee https://sitio.com/a, y (ver https://sitio.com/b).'), [
    { text: 'Lee ' },
    { text: 'https://sitio.com/a', url: 'https://sitio.com/a' },
    { text: ', y (ver ' },
    { text: 'https://sitio.com/b', url: 'https://sitio.com/b' },
    { text: ').' },
  ]);
  assert.equal(splitLinks('https://es.sitio.org/Arbol_(botanica)')[0].url, 'https://es.sitio.org/Arbol_(botanica)');
  // Solo http y https: nada de otros esquemas
  assert.deepEqual(splitLinks('javascript:alert(1) http://'), [{ text: 'javascript:alert(1) http://' }]);
});
