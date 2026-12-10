/**
 * Pruebas del lector del campus virtual (ADR 019). Sin dependencias; Node 24 ejecuta el TypeScript:
 *   npm run test:campus
 * Los datos son inventados: nunca pongas aquí un calendario real ni su enlace.
 */
process.env.TZ = 'America/Guayaquil';
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { parseIcs, decodeEntities, IcsFormatError } = await import('../src/features/campus/utils/icsParser.ts');
const { classifyTitle, groupActivities, toCampusEvent, activityEventId } = await import('../src/features/campus/utils/campusActivities.ts');
const { matchCampusPage } = await import('../src/features/campus/utils/campusPageText.ts');
const { toCampusEvents } = await import('../src/features/campus/utils/campusHistory.ts');
const session = await import('../src/features/campus/utils/campusSessionData.ts');
const { matchEnrolledCourses } = await import('../src/features/campus/utils/enrolledCourses.ts');
const { suggestSubject, sameCourseName } = await import('../src/features/campus/utils/courseMatching.ts');
const { campusLinkWarning, normalizeCampusLink } = await import('../src/features/campus/utils/campusLinks.ts');

const calendar = (...events) => ['BEGIN:VCALENDAR', ...events.flatMap((e) => ['BEGIN:VEVENT', ...e, 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
const event = (uid, summary, start, course = 'CUR_01') => [`UID:${uid}@campus.test`, `SUMMARY:${summary}`, 'DESCRIPTION:', `DTSTART:${start}`, `CATEGORIES:${course}`];
const rowsOf = (...events) => parseIcs(calendar(...events)).map(toCampusEvent);

test('une las líneas plegadas (espacio o tabulador) y deshace los escapes', () => {
  const [e] = parseIcs(calendar(['UID:1', 'SUMMARY:Tarea\\, uno en fe', ' cha', 'DESCRIPTION:Primero\\nSegun', '\tdo\\; fin', 'DTSTART:20261205T045900Z']));
  assert.equal(e.summary, 'Tarea, uno en fecha');
  assert.equal(e.description, 'Primero\nSegundo; fin');
});

test('pasa UTC a la hora local, también cuando cambia el día', () => {
  const [e] = parseIcs(calendar(event(1, 'X', '20261205T045900Z')));
  assert.deepEqual([e.date, e.time], ['2026-12-04', '23:59']);
});

test('día completo, hora flotante y TZID', () => {
  const [a, b, c] = parseIcs(
    calendar(
      ['UID:1', 'SUMMARY:A', 'DTSTART;VALUE=DATE:20261206'],
      ['UID:2', 'SUMMARY:B', 'DTSTART:20261206T100000'],
      ['UID:3', 'SUMMARY:C', 'DTSTART;TZID=America/Mexico_City:20261206T100000']
    )
  );
  assert.deepEqual([a.date, a.time], ['2026-12-06', undefined]);
  assert.deepEqual([b.date, b.time], ['2026-12-06', '10:00']);
  assert.deepEqual([c.date, c.time], ['2026-12-06', '11:00']);
});

test('omite lo que no tiene UID, título o fecha válida, y lo de dentro de VALARM', () => {
  const events = parseIcs(
    calendar(
      ['UID:1', 'SUMMARY:Sin fecha'],
      ['SUMMARY:Sin uid', 'DTSTART:20261206T100000Z'],
      ['UID:3', 'SUMMARY:Fecha rota', 'DTSTART:20261399T100000Z'],
      ['UID:4', 'SUMMARY:Bien', 'BEGIN:VALARM', 'SUMMARY:Alarma', 'END:VALARM', 'DTSTART:20261206T100000Z']
    )
  );
  assert.deepEqual(events.map((e) => e.summary), ['Bien']);
});

test('rechaza lo que no es un calendario o llegó cortado', () => {
  assert.throws(() => parseIcs('<html>Autenticación no válida</html>'), IcsFormatError);
  assert.throws(() => parseIcs('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1'), IcsFormatError);
  assert.deepEqual(parseIcs(calendar()), []);
});

test('convierte entidades en texto, una sola vez', () => {
  assert.equal(decodeEntities('TAREA --&gt; A &amp;lt; &#233; &inventada;'), 'TAREA --> A &lt; é &inventada;');
  assert.equal(decodeEntities('PROFESI&Oacute;N dise&ntilde;o ping&uuml;ino &xacute;'), 'PROFESIÓN diseño pingüino &xacute;');
});

test('reconoce el tipo por el título, en español e inglés', () => {
  assert.deepEqual(classifyTitle('Vencimiento de Taller 4'), { kind: 'due', title: 'Taller 4' });
  assert.deepEqual(classifyTitle('Se abre Examen'), { kind: 'open', title: 'Examen' });
  assert.deepEqual(classifyTitle('Quiz 1 closes'), { kind: 'close', title: 'Quiz 1' });
  assert.deepEqual(classifyTitle('Foro pendiente'), { kind: 'other', title: 'Foro pendiente' });
});

test('apertura y cierre del mismo día: una actividad, a la hora en que abre', () => {
  const rows = rowsOf(event(1, 'Se abre Examen', '20261201T175000Z'), event(2, 'Se cierra Examen', '20261201T185000Z'));
  const activities = groupActivities(rows);
  assert.equal(activities.length, 1);
  assert.deepEqual([activities[0].type, activities[0].date, activities[0].time, activities[0].closes.time], ['exam', '2026-12-01', '12:50', '13:50']);
  assert.equal(activityEventId(activities[0], new Map(rows.map((r) => [r.uid, r]))), 'campus-2@campus.test');
});

test('apertura y cierre en días distintos: cuenta el cierre', () => {
  const [activity] = groupActivities(rowsOf(event(1, 'Se abre L', '20261217T170000Z'), event(2, 'Se cierra L', '20270117T170000Z')));
  assert.deepEqual([activity.date, activity.opens.date], ['2027-01-17', '2026-12-17']);
});

test('no junta títulos iguales de cursos distintos ni cuando hay varios', () => {
  assert.equal(groupActivities(rowsOf(event(1, 'Se abre E', '20261201T170000Z', 'A'), event(2, 'Se cierra E', '20261201T180000Z', 'B'))).length, 2);
  assert.equal(
    groupActivities(rowsOf(event(1, 'Se abre E', '20261201T170000Z'), event(2, 'Se cierra E', '20261201T180000Z'), event(3, 'Se abre E', '20261202T170000Z'))).length,
    3
  );
});

test('lo ya importado sigue junto aunque cambie el título, y una apertura suelta encuentra su cierre', () => {
  const [open, close] = rowsOf(event(1, 'Se abre Examen', '20261201T170000Z'), event(2, 'Se cierra Examen final', '20261201T180000Z'));
  assert.equal(groupActivities([{ ...open, eventId: 'x' }, { ...close, eventId: 'x' }]).length, 1);
  const pair = groupActivities([{ ...open, eventId: 'x' }, { ...close, title: 'Examen' }]);
  assert.deepEqual([pair.length, pair[0].eventId], [1, 'x']);
});

const subject = (id, name, code) => ({ id, name, code, color: '#000000', createdAt: '' });
const slot = (subjectId, dayOfWeek, startTime, endTime) => ({ id: subjectId, subjectId, dayOfWeek, startTime, endTime, createdAt: '' });
const SUBJECTS = [subject('a', 'Cálculo Integral', 'MAT-2'), subject('b', 'Calidad del Software', 'SOF-7'), subject('c', 'Diseño Web', 'SOF-7')];

test('sugiere por código solo si es único; si se repite, decide el nombre', () => {
  assert.equal(suggestSubject('MAT-2', [], SUBJECTS, []).subjectId, 'a');
  assert.equal(suggestSubject('SOF-7', [], SUBJECTS, []), null);
  assert.equal(suggestSubject('CALIDAD DEL SOFTWARE [SOF-7]', [], SUBJECTS, []).subjectId, 'b');
});

test('sugiere por el texto si menciona casi todo el nombre de una sola materia', () => {
  const rows = rowsOf(event(1, 'Vencimiento de Modelos de calidad', '20261217T170000Z', '0001'));
  const activities = groupActivities([{ ...rows[0], description: 'Su importancia en el desarrollo de Software' }]);
  assert.equal(suggestSubject('0001', activities, SUBJECTS, []).subjectId, 'b');
  assert.equal(suggestSubject('0001', groupActivities(rows), SUBJECTS, []), null);
});

test('lee la materia de cada actividad en el texto copiado del campus', () => {
  const activities = groupActivities(
    rowsOf(
      event(1, 'Vencimiento de Taller 4', '20261204T045900Z', 'C1'),
      event(2, 'Vencimiento de Tarea --&gt; A', '20261217T170000Z', 'C2'),
      event(3, 'Se abre Examen', '20261217T170000Z', 'C1'),
      event(4, 'Se abre Examen', '20261218T170000Z', 'C3')
    )
  );
  const page = [
    'Próximos eventos', 'CALCULO INTEGRAL',
    'Vencimiento de Taller 4', 'Hoy, 3 de diciembre, 23:59', 'Evento de curso', 'Repaso de diseño web', 'CÁLCULO  INTEGRAL', 'Agregar entrega',
    'Foro que no está en el calendario', 'Evento de curso', 'DISEÑO WEB', 'Ir a la actividad',
    'Vencimiento de Tarea --> A', 'Evento de curso', 'CALIDAD DEL SOFTWARE - SOF-7', 'Ir a la actividad',
    // «Examen» existe en dos cursos: no identifica a ninguno
    'Se abre Examen', 'Evento de curso', 'DISEÑO WEB',
  ].join('\r\n');
  assert.deepEqual([...matchCampusPage(page, activities, SUBJECTS)], [['C1', 'a'], ['C2', 'b']]);
  assert.equal(matchCampusPage('texto cualquiera', activities, SUBJECTS).size, 0);
  // Dos materias distintas para el mismo curso: no se empareja
  assert.equal(matchCampusPage(page + '\nVencimiento de Taller 4\nDiseño Web', activities, SUBJECTS).has('C1'), false);
});

test('reconoce el mismo nombre aunque el campus añada código o paralelo', () => {
  assert.ok(sameCourseName('CÁLCULO INTEGRAL', 'Calculo  integral'));
  assert.ok(sameCourseName('CALCULO INTEGRAL - MAT-2', 'Cálculo Integral'));
  assert.ok(sameCourseName('Cálculo Integral (G2)', 'Cálculo Integral'));
  assert.ok(!sameCourseName('LABORATORIO DE CÁLCULO INTEGRAL', 'Cálculo Integral'));
  assert.ok(!sameCourseName('Cálculo Integral', 'Cálculo'));
  assert.ok(!sameCourseName('', 'Cálculo'));
});

test('empareja los cursos matriculados: calendario, luego en curso, luego el más reciente', () => {
  const now = 1000;
  const enrolled = (code, name, startDate, endDate = 0) => ({ code, name, startDate, endDate });
  const match = (courses, codes = []) => Object.fromEntries(matchEnrolledCourses(courses, SUBJECTS, new Set(codes), now));
  assert.deepEqual(match([enrolled('V', 'CALCULO INTEGRAL', 100, 500), enrolled('N', 'CALCULO INTEGRAL', 600), enrolled('W', 'Diseño Web', 10)]), { N: 'a', W: 'c' });
  assert.deepEqual(match([enrolled('V', 'CALCULO INTEGRAL', 100, 500), enrolled('N', 'CALCULO INTEGRAL', 600)], ['V']), { V: 'a' });
  assert.deepEqual(match([enrolled('X', 'CALCULO INTEGRAL', 600), enrolled('Y', 'CALCULO INTEGRAL', 600)]), {});
});

test('el nombre del campus manda sobre las demás pistas', () => {
  const activities = groupActivities(rowsOf(event(1, 'Se abre E', '20261201T175000Z', '0001'), event(2, 'Se cierra E', '20261201T185000Z', '0001')));
  const suggestion = suggestSubject('0001', activities, SUBJECTS, [slot('b', 2, '12:00', '15:00')], 'DISEÑO WEB');
  assert.deepEqual([suggestion.subjectId, suggestion.certain], ['c', true]);
});

test('el calendario leído con la sesión da los mismos UID y tipos que el .ics', () => {
  const [a, b] = toCampusEvents(
    [
      { id: 21777, name: 'Vencimiento de Proyecto', start: Date.UTC(2026, 11, 2, 23, 36) / 1000, type: 'due', course: 'C1', description: '<p>Hola</p>', url: 'https://campus.test/mod/assign/view.php?id=9' },
      { id: 5, name: 'Examen final', start: Date.UTC(2026, 11, 5, 15) / 1000, type: 'close', course: '', description: '' },
    ],
    'campus.test',
    (html) => html.replace(/<[^>]+>/g, ''),
    [{ url: 'https://campus.test/mod/assign/view.php?id=9', html: '<p>Enunciado largo</p>', links: [{ name: 'Rúbrica.pdf', url: 'https://campus.test/pluginfile.php/1/r.pdf', kind: 'file' }] }]
  );
  assert.deepEqual([a.uid, a.kind, a.title, a.date, a.time, a.description], ['21777@campus.test', 'due', 'Proyecto', '2026-12-02', '18:36', 'Hola']);
  assert.deepEqual([b.kind, b.title, b.course], ['close', 'Examen final', '']);
  assert.equal(groupActivities([a])[0].url, 'https://campus.test/mod/assign/view.php?id=9');
  assert.deepEqual([a.statement, a.attachments[0].name, b.statement], ['Enunciado largo', 'Rúbrica.pdf', undefined]);
});

test('Android valida lo que devuelve la página del campus', () => {
  const base = 'https://campus.test';
  assert.equal(session.campusBase('http://campus.test'), null);
  assert.equal(session.campusBase('https://campus.test/moodle/'), 'https://campus.test/moodle');
  assert.deepEqual(session.cleanCourses([{ fullname: ' CÁLCULO ', shortname: 'C1', startdate: 5 }, { fullname: {} }, null]), [{ name: 'CÁLCULO', code: 'C1', startDate: 5, endDate: 0 }]);
  const events = session.cleanEvents(
    [
      { id: 1, name: 'A', timestart: 100, eventtype: 'due', courseid: 7, shortname: 'C1', url: 'https://campus.test/mod/assign/view.php?id=9' },
      { id: 1, name: 'Repetido', timestart: 100 },
      { id: 2, name: 'B', timestart: 200, courseid: 1, shortname: 'SITIO', url: 'https://otro.test/x' },
      { id: -3, name: 'C', timestart: 1 },
    ],
    base
  );
  assert.deepEqual(events.map((e) => [e.id, e.course, e.url]), [[1, 'C1', 'https://campus.test/mod/assign/view.php?id=9'], [2, '', undefined]]);
  assert.deepEqual(session.pagesToRead(events, 1000), ['https://campus.test/mod/assign/view.php?id=9']);
  assert.equal(session.uidHostOf('https://campus.test/moodle/', base), 'campus.test/moodle');
  assert.equal(session.uidHostOf('https://otro.test', base), null);
  const [page] = session.cleanPages([{ url: 'https://campus.test/a', html: '<p>x</p>', links: [{ href: 'javascript:alert(1)', text: 'x' }, { href: 'https://campus.test/pluginfile.php/1/R%C3%BAbrica.pdf', text: '' }] }, { url: 'https://no-pedida', html: '' }], ['https://campus.test/a']);
  assert.deepEqual(page.links, [{ name: 'Rúbrica.pdf', url: 'https://campus.test/pluginfile.php/1/R%C3%BAbrica.pdf', kind: 'file' }]);
  assert.deepEqual(session.semesterMonths([], new Date(2026, 11, 3)).slice(-2), [[2026, 12], [2027, 1]]);
});

test('las funciones de la página del campus se pueden ejecutar solas, como en Android', async () => {
  const fs = await import('node:fs');
  const source = fs.readFileSync(new URL('../electron/campusPageScripts.cjs', import.meta.url), 'utf8');
  assert.ok(!/require\(/.test(source), 'no debe usar require: en Android se ejecuta dentro de la página');
  const run = new Function('window', 'document', `var module={exports:{}};${source}\nreturn module.exports.readCoursesInPage('https://campus.test');`);
  assert.deepEqual(await run({}, { body: { classList: { contains: () => true } } }), { status: 'waiting' });
  // Sesión de invitado (hay sesskey y no hay notloggedin, pero aparece «Acceder»): debe esperar sin cerrar
  assert.deepEqual(
    await run(
      { M: { cfg: { sesskey: 'invitado123' } } },
      { body: { classList: { contains: () => false } }, querySelector: (sel) => (sel.includes('.usermenu .login') ? {} : null) }
    ),
    { status: 'waiting' }
  );
});

test('rechaza enlaces de moodle.org y moodle.net pero acepta campus universitarios reales', () => {
  assert.ok(campusLinkWarning('https://moodle.org/calendar/export_execute.php?authtoken=abc'));
  assert.ok(campusLinkWarning('https://lang.moodle.org/my/'));
  assert.ok(campusLinkWarning('moodle.net'));
  assert.equal(campusLinkWarning('https://campusvirtual.ug.edu.ec/calendar/export_execute.php?authtoken=abc'), null);
  assert.equal(campusLinkWarning(''), null);
  assert.equal(normalizeCampusLink('https://campus.test/calendar/export_execute.php?authtoken=abc#frag'), 'https://campus.test/calendar/export_execute.php?authtoken=abc');
  assert.equal(normalizeCampusLink('http://campus.test/calendar/export_execute.php?authtoken=abc'), null);
  assert.equal(normalizeCampusLink('https://campus.test/calendar/export_execute.php'), null);
});

test('sugiere por horario si el examen cae en una sola clase', () => {
  const activities = groupActivities(rowsOf(event(1, 'Se abre E', '20261201T175000Z', '0001'), event(2, 'Se cierra E', '20261201T185000Z', '0001')));
  // 1 dic 2026 es martes
  assert.equal(suggestSubject('0001', activities, SUBJECTS, [slot('b', 2, '12:00', '15:00'), slot('c', 3, '12:00', '15:00')]).subjectId, 'b');
  assert.equal(suggestSubject('0001', activities, SUBJECTS, [slot('b', 2, '13:00', '15:00')]), null);
  assert.equal(suggestSubject('', activities, SUBJECTS, []), null);
});
