/**
 * Pruebas de la bandeja del campus (ADR 048): qué apareció, qué cambió de fecha y qué se retiró entre
 * dos lecturas del calendario. Sin dependencias; Node 24 ejecuta el TypeScript:
 *   npm run test:campus
 * Los datos son inventados: nunca pongas aquí un calendario real ni su enlace.
 */
process.env.TZ = 'America/Guayaquil';
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { groupActivities, activityEventId } = await import('../src/features/campus/utils/campusActivities.ts');
const { campusGoneScope, diffCampus, mergeCampusNews, withCalendarPresence } = await import('../src/features/campus/utils/campusNews.ts');
const { campusNewsLine, campusNewsNote } = await import('../src/features/campus/utils/campusNewsText.ts');

const NOW = { date: '2026-12-10', time: '12:00' };
const row = (uid, date, extra = {}) => ({ uid, course: 'CUR_01', kind: 'due', title: `Tarea ${uid}`, date, time: '23:59', description: '', ...extra });

/** Una lectura del calendario, como la hace el repositorio: guarda, enlaza con la agenda, compara y marca. */
function read(stored, incoming, { goneScope = 'rolling', now = NOW, ignored = [], deleted = [] } = {}) {
  const rows = new Map(stored.map((item) => [item.uid, item]));
  for (const item of incoming) {
    const previous = rows.get(item.uid);
    rows.set(item.uid, { ...item, eventId: previous?.eventId, inCalendar: previous?.inCalendar });
  }
  for (const activity of groupActivities([...rows.values()])) {
    if (ignored.includes(activity.course)) continue;
    const eventId = activity.eventId ?? activityEventId(activity, rows);
    for (const uid of activity.uids) rows.set(uid, { ...rows.get(uid), eventId });
  }
  const received = new Set(incoming.map((item) => item.uid));
  const { news, goneUids } = diffCampus({
    before: stored,
    after: [...rows.values()],
    received,
    goneScope,
    now,
    ignoredCourses: new Set(ignored),
    isInAgenda: (eventId) => !deleted.includes(eventId),
  });
  return { news, rows: [...rows.values()].map((item) => withCalendarPresence(item, received, goneUids, goneScope)) };
}
const brief = (news) => news.map((item) => `${item.kind}:${item.title}`).sort();

test('sin cambios no hay novedades', () => {
  const calendar = [row('a', '2026-12-12'), row('b', '2026-12-20')];
  const first = read([], calendar, { goneScope: 'none' });
  assert.deepEqual(read(first.rows, calendar).news, []);
});

test('anota lo que aparece, pero no lo que llega cuando ya pasó', () => {
  const { rows } = read([], [row('a', '2026-12-12')], { goneScope: 'none' });
  const next = read(rows, [row('a', '2026-12-12'), row('b', '2026-12-10'), row('c', '2026-12-09')]);
  assert.deepEqual(brief(next.news), ['new:Tarea b']);
});

test('anota la fecha anterior y la nueva, también si solo cambia la hora', () => {
  const { rows } = read([], [row('a', '2026-12-12'), row('b', '2026-12-13')], { goneScope: 'none' });
  const { news } = read(rows, [row('a', '2026-12-15'), row('b', '2026-12-13', { time: '20:00' })]);
  assert.deepEqual(news.map((item) => item.change), [
    { field: 'date', from: { date: '2026-12-12', time: '23:59' }, to: { date: '2026-12-15', time: '23:59' } },
    { field: 'date', from: { date: '2026-12-13', time: '23:59' }, to: { date: '2026-12-13', time: '20:00' } },
  ]);
});

test('una fecha que pasa de un día pasado a otro pasado no es novedad', () => {
  const { rows } = read([], [row('a', '2026-12-08')], { goneScope: 'none' });
  assert.deepEqual(read(rows, [row('a', '2026-12-09')]).news, []);
  assert.deepEqual(brief(read(rows, [row('a', '2026-12-11')]).news), ['moved:Tarea a']);
});

test('lo que deja de venir se da por retirado una sola vez, y si vuelve se avisa', () => {
  const a = row('a', '2026-12-12');
  const b = row('b', '2026-12-30');
  const first = read([], [a, b], { goneScope: 'none' });
  // Es la última fecha del calendario: con el enlace se sabe igual, porque su ventana solo avanza
  const second = read(first.rows, [a]);
  assert.deepEqual(brief(second.news), ['gone:Tarea b']);
  assert.equal(groupActivities(second.rows).find((item) => item.uids[0] === 'b').isGone, true);
  const third = read(second.rows, [a]);
  assert.deepEqual(third.news, []);
  const fourth = read(third.rows, [a, b]);
  assert.deepEqual(brief(fourth.news), ['back:Tarea b']);
  assert.equal(groupActivities(fourth.rows).find((item) => item.uids[0] === 'b').isGone, undefined);
});

test('lo que ya pasó sale del calendario sin darse por retirado', () => {
  const calendar = [row('ayer', '2026-12-09'), row('hoy', '2026-12-10', { time: '08:00' }), row('a', '2026-12-12')];
  const { rows } = read([], calendar, { goneScope: 'none' });
  assert.deepEqual(read(rows, [calendar[2]]).news, []);
});

test('un calendario vacío no retira nada: puede ser un fallo del campus', () => {
  const { rows } = read([], [row('a', '2026-12-12')], { goneScope: 'none' });
  const empty = read(rows, []);
  assert.deepEqual(empty.news, []);
  assert.deepEqual(brief(read(empty.rows, [row('b', '2026-12-14')]).news), ['gone:Tarea a', 'new:Tarea b']);
});

test('con un archivo solo se retira lo que cae entre sus fechas y es de sus cursos', () => {
  const calendar = [
    row('a', '2026-12-12'),
    row('b', '2026-12-14'),
    row('c', '2026-12-16'),
    row('lejos', '2027-02-01'),
    row('otro', '2026-12-13', { course: 'CUR_02' }),
  ];
  const { rows } = read([], calendar, { goneScope: 'none' });
  assert.deepEqual(brief(read(rows, [calendar[0], calendar[2]], { goneScope: 'range' }).news), ['gone:Tarea b']);
});

test('con otro enlace o archivo no se retira nada y se empieza a comparar de nuevo', () => {
  const a = row('a', '2026-12-12');
  const b = row('b', '2026-12-14');
  const { rows } = read([], [a, b], { goneScope: 'none' });
  const changed = read(rows, [a], { goneScope: 'none' });
  assert.deepEqual(changed.news, []);
  assert.deepEqual(read(changed.rows, [a]).news, []);
});

test('lo que solo se leyó con la sesión del campus, o antes de esta versión, no se da por retirado', () => {
  const stored = [row('sesion', '2026-12-14', { eventId: 'campus-sesion' }), row('a', '2026-12-12', { eventId: 'campus-a', inCalendar: true })];
  assert.deepEqual(read(stored, [row('a', '2026-12-12')]).news, []);
});

test('un curso ignorado y una actividad que el estudiante borró no dan novedades', () => {
  const a = row('a', '2026-12-12');
  const b = row('b', '2026-12-14', { course: 'CUR_02' });
  const { rows } = read([], [a, b], { goneScope: 'none' });
  const next = read(rows, [row('a', '2026-12-13'), row('b', '2026-12-15', { course: 'CUR_02' }), row('c', '2026-12-15', { course: 'CUR_02' })], {
    ignored: ['CUR_02'],
    deleted: ['campus-a'],
  });
  assert.deepEqual(next.news, []);
});

test('la apertura y el cierre de un examen dan una sola novedad', () => {
  const exam = (opens, closes) => [
    row('o', opens, { kind: 'open', title: 'Examen', time: '08:00' }),
    row('c', closes, { kind: 'close', title: 'Examen', time: '10:00' }),
  ];
  const { rows } = read([], exam('2026-12-14', '2026-12-18'), { goneScope: 'none' });
  // Se mueve entero: cuenta el cierre, que es el límite
  const moved = read(rows, exam('2026-12-16', '2026-12-20'));
  assert.equal(moved.news.length, 1);
  assert.deepEqual(moved.news[0].change, { field: 'closes', from: { date: '2026-12-18', time: '10:00' }, to: { date: '2026-12-20', time: '10:00' } });
  // Solo se adelanta la apertura: en la agenda no se mueve, pero importa
  assert.equal(read(rows, exam('2026-12-12', '2026-12-18')).news[0].change.field, 'opens');
  // En un solo día cuenta la hora en que abre
  const sameDay = read([], exam('2026-12-14', '2026-12-14'), { goneScope: 'none' });
  assert.equal(read(sameDay.rows, exam('2026-12-15', '2026-12-15')).news[0].change.field, 'opens');
  // Se retira entero
  const gone = read(rows, [row('a', '2026-12-30')]);
  assert.deepEqual(brief(gone.news), ['gone:Examen', 'new:Tarea a']);
});

test('un examen abierto cuya apertura ya salió del calendario sigue en pie', () => {
  const open = row('o', '2026-12-01', { kind: 'open', title: 'Examen' });
  const close = row('c', '2026-12-18', { kind: 'close', title: 'Examen' });
  const { rows } = read([], [open, close], { goneScope: 'none' });
  assert.deepEqual(read(rows, [close]).news, []);
});

test('si llega después el cierre de un examen, se anota sin fecha anterior', () => {
  const open = row('o', '2026-12-12', { kind: 'open', title: 'Examen' });
  const { rows } = read([], [open], { goneScope: 'none' });
  const { news } = read(rows, [open, row('c', '2026-12-18', { kind: 'close', title: 'Examen' })]);
  assert.equal(news.length, 1);
  assert.deepEqual(news[0].change, { field: 'closes', from: undefined, to: { date: '2026-12-18', time: '23:59' } });
});

// Juntar con lo que aún no se leyó
const saved = (kind, extra = {}) => ({ id: `n-${kind}`, kind, eventId: 'e', course: 'CUR_01', title: 'Tarea', type: 'task', moment: { date: '2026-12-12' }, at: '2026-12-10T10:00:00.000Z', ...extra });
const draft = (kind, extra = {}) => {
  const { id: _id, at: _at, ...rest } = saved(kind, extra);
  return rest;
};
const change = (from, to) => ({ field: 'date', from: { date: from }, to: { date: to } });

test('dos cambios de fecha sin leer son uno, y si vuelve a la fecha de antes, ninguno', () => {
  const unread = [saved('moved', { change: change('2026-12-12', '2026-12-14') })];
  const twice = mergeCampusNews(unread, draft('moved', { change: change('2026-12-14', '2026-12-16') }));
  assert.deepEqual(twice.remove, ['n-moved']);
  assert.deepEqual(twice.add.change, change('2026-12-12', '2026-12-16'));
  assert.deepEqual(mergeCampusNews(unread, draft('moved', { change: change('2026-12-14', '2026-12-12') })), { remove: ['n-moved'] });
});

test('una actividad nueva sin leer que cambia de fecha sigue siendo nueva, con la fecha de ahora', () => {
  const { remove, update, add } = mergeCampusNews([saved('new')], draft('moved', { moment: { date: '2026-12-15' }, change: change('2026-12-12', '2026-12-15') }));
  assert.deepEqual([remove, add], [[], undefined]);
  assert.equal(update.kind, 'new');
  assert.equal(update.moment.date, '2026-12-15');
});

test('retirarse reemplaza lo anterior; volver antes de leerlo no deja rastro', () => {
  const gone = mergeCampusNews([saved('new')], draft('gone'));
  assert.deepEqual(gone.remove, ['n-new']);
  assert.equal(gone.add.kind, 'gone');
  assert.deepEqual(mergeCampusNews([saved('gone')], draft('back')), { remove: ['n-gone'], add: undefined });
  assert.equal(mergeCampusNews([saved('gone')], draft('back', { change: change('2026-12-12', '2026-12-13') })).add.kind, 'moved');
  assert.equal(mergeCampusNews([], draft('back')).add.kind, 'back');
});

test('solo se compara lo retirado con el mismo enlace o con otro archivo', () => {
  const link = (preset) => `https://campus.test/calendar/export_execute.php?authtoken=inventado&preset_time=${preset}`;
  const scope = (previous, current) => campusGoneScope(previous, current);
  const year = link('recentupcoming');
  assert.equal(scope({ source: 'link', link: year }, { source: 'link', link: year }), 'rolling');
  assert.equal(scope({ source: 'link', link: link('monthnow') }, { source: 'link', link: link('monthnow') }), 'range');
  assert.equal(scope({ source: 'link', link: year }, { source: 'link', link: link('monthnow') }), 'none');
  assert.equal(scope({ source: 'file', link: year }, { source: 'link', link: year }), 'none');
  assert.equal(scope({ source: 'file' }, { source: 'file' }), 'range');
  assert.equal(scope({}, { source: 'file' }), 'none');
});

test('los textos dicen la fecha anterior y avisan si la agenda conserva la del estudiante', () => {
  const format = (moment) => moment.date;
  const moved = saved('moved', { moment: { date: '2026-12-14' }, change: change('2026-12-12', '2026-12-14') });
  assert.deepEqual(campusNewsLine(moved, format), { label: 'Fecha', from: '2026-12-12', to: '2026-12-14' });
  assert.equal(campusNewsLine(saved('gone'), format).label, 'Era');
  assert.equal(campusNewsNote(moved, true, { date: '2026-12-14' }, format), null);
  assert.match(campusNewsNote(moved, true, { date: '2026-12-20' }, format), /2026-12-20/);
  // Una novedad vieja no se compara con la agenda de ahora
  assert.equal(campusNewsNote(moved, false, { date: '2026-12-20' }, format), null);
  assert.match(campusNewsNote(moved, true, undefined, format), /eliminaste/);
});
