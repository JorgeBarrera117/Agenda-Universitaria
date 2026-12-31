/**
 * Pruebas de Materias y Docentes (ADR 053): próxima clase, pendientes, orden, colores y asesorías.
 *   npm run test:materias
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextClassLabel } from '../src/features/subjects/utils/nextClassLabel.ts';
import { pendingOfSubject } from '../src/features/subjects/utils/subjectPending.ts';
import { subjectMatches } from '../src/features/subjects/utils/subjectSearch.ts';
import { agendaEventMatches } from '../src/features/agenda/utils/agendaSearch.ts';
import { sortActiveSubjects, sortArchivedSubjects } from '../src/features/subjects/utils/subjectOrder.ts';
import { subjectPieces } from '../src/features/subjects/utils/subjectPieces.ts';
import { freeColor } from '../src/shared/utils/freeColor.ts';
import { advisingLine, appendAdvisingLine, isAdvisingRangeInvalid } from '../src/features/professors/utils/advisingHours.ts';
import { professorInitials } from '../src/features/professors/utils/professorInitials.ts';
import { isEmailOk } from '../src/features/professors/utils/email.ts';

const slot = (dayOfWeek, startTime, endTime) => ({ dayOfWeek, startTime, endTime });
// Martes 22 de diciembre de 2026
const tuesday = (hour, minute = 0) => new Date(2026, 11, 22, hour, minute);

test('la materia se reconoce dentro de un renglón de datos', () => {
  const calculo = { id: 'a', name: 'Cálculo' };
  const calculo2 = { id: 'b', name: 'Cálculo II' };
  assert.deepEqual(subjectPieces('Tarea · Cálculo II · Aula 3', [calculo, undefined, calculo2]), [{ text: 'Tarea' }, { text: 'Cálculo II', subject: calculo2 }, { text: 'Aula 3' }]);
  // El segundo «Cálculo» es el lugar, no otra vez la materia
  assert.deepEqual(subjectPieces('Cálculo · Cálculo', [calculo]).map((piece) => piece.subject?.id), ['a', undefined]);
  assert.deepEqual(subjectPieces('Personal', []), [{ text: 'Personal' }]);
});

test('próxima clase: hoy, mañana, otro día y en curso', () => {
  const slots = [slot(2, '18:30', '20:00'), slot(3, '08:00', '10:00')];
  assert.equal(nextClassLabel(slots, tuesday(9)), 'Próxima clase: hoy 18:30');
  assert.equal(nextClassLabel(slots, tuesday(19)), 'En clase ahora, hasta las 20:00');
  assert.equal(nextClassLabel(slots, tuesday(20)), 'Próxima clase: mañana 08:00');
  assert.equal(nextClassLabel([slot(5, '09:00', '11:00')], tuesday(9)), 'Próxima clase: vie 09:00');
  assert.equal(nextClassLabel([], tuesday(9)), null);
});

test('próxima clase: una sola a la semana que ya pasó hoy no dice «hoy»', () => {
  assert.equal(nextClassLabel([slot(2, '08:00', '10:00')], tuesday(12)), 'Próxima clase: mar 08:00');
});

test('próxima clase: se salta los días libres y, si es de otra semana, dice la fecha', () => {
  const holiday = (date, endDate) => [{ id: 'h', type: 'holiday', title: 'Libre', date, endDate, createdAt: 0 }];
  const slots = [slot(2, '18:30', '20:00'), slot(3, '08:00', '10:00')];
  assert.equal(nextClassLabel(slots, tuesday(9), undefined, holiday('2026-12-22')), 'Próxima clase: mañana 08:00');
  assert.equal(nextClassLabel(slots, tuesday(9), undefined, holiday('2026-12-22', '2027-01-04')), 'Próxima clase: mar 5 ene, 18:30');
});

test('iniciales del docente: las del nombre, sin el título', () => {
  assert.equal(professorInitials('Dra. Elena García'), 'EG');
  assert.equal(professorInitials('  Ing. Carlos Torres Vega '), 'CT');
  assert.equal(professorInitials('Óscar'), 'Ó');
  assert.equal(professorInitials('Dra.'), 'D');
  assert.equal(professorInitials('   '), '');
});

test('próxima clase: usa el formato de hora elegido', () => {
  assert.equal(nextClassLabel([slot(3, '15:00', '16:00')], tuesday(9), (time) => `<${time}>`), 'Próxima clase: mañana <15:00>');
});

test('pendientes de una materia: la tarea vencida cuenta, el examen pasado y lo hecho no', () => {
  const event = (id, type, date, more = {}) => ({ id, type, date, subjectId: 'm', title: id, ...more });
  const events = [
    event('examen', 'exam', '2026-12-24', { time: '08:00' }),
    event('vencida', 'task', '2026-12-20'),
    event('hecha', 'task', '2026-12-23', { done: true }),
    event('examen pasado', 'exam', '2026-12-20'),
    event('en curso', 'reminder', '2026-12-20', { endDate: '2026-12-22' }),
    event('otra', 'task', '2026-12-23', { subjectId: 'x' }),
  ];
  assert.deepEqual(pendingOfSubject(events, 'm', '2026-12-22').map((e) => e.id).sort(), ['en curso', 'examen', 'vencida']);
  assert.equal(pendingOfSubject(events, 'm', '2026-12-22').at(-1).id, 'examen');
});

test('orden: en curso por nombre; historial, el semestre más reciente primero', () => {
  const subject = (name, semester) => ({ id: name, name, color: '#000000', createdAt: '', ...(semester ? { isArchived: true, semester } : {}) });
  const list = [subject('Química'), subject('Álgebra'), subject('Física II'), subject('Física I'), subject('Historia', 'Semestre 2025-II'), subject('Arte', 'Semestre 2026-I')];
  assert.deepEqual(sortActiveSubjects(list).map((s) => s.name), ['Álgebra', 'Física I', 'Física II', 'Química']);
  assert.deepEqual(sortArchivedSubjects(list).map((s) => s.name), ['Arte', 'Historia']);
});

test('color para algo nuevo: el primero libre, sin distinguir mayúsculas', () => {
  assert.equal(freeColor(['#AAAAAA', '#BBBBBB'], [{ color: '#aaaaaa' }, {}]), '#BBBBBB');
  assert.equal(freeColor(['#AAAAAA'], [{ color: '#aaaaaa' }]), '#AAAAAA');
});

test('asesorías: arma la línea y no acepta horas al revés', () => {
  const draft = { days: ['Martes', 'Jueves'], from: '14:00', to: '16:00' };
  assert.equal(advisingLine(draft, '24h'), 'Martes y Jueves de 14:00 a 16:00');
  assert.equal(advisingLine({ ...draft, days: [] }, '24h'), null);
  assert.equal(isAdvisingRangeInvalid({ ...draft, to: '13:00' }), true);
  assert.equal(advisingLine({ ...draft, to: '13:00' }, '24h'), null);
  assert.equal(appendAdvisingLine('Previa cita ', 'Lunes'), 'Previa cita\nLunes');
  assert.equal(appendAdvisingLine('  ', 'Lunes'), 'Lunes');
});

test('correo opcional, pero que sirva', () => {
  assert.ok(isEmailOk('') && isEmailOk(' ana@uni.edu '));
  assert.ok(!isEmailOk('ana@uni') && !isEmailOk('ana uni.edu'));
});

test('buscar en Materias: nombre, código, aula o docente, sin tildes ni orden', () => {
  const calculus = { name: 'Cálculo Integral', code: 'MAT-201', classroomDefault: 'Aula 200' };
  assert.ok(subjectMatches(calculus, 'integral calculo'));
  assert.ok(subjectMatches(calculus, 'mat-201'));
  assert.ok(subjectMatches(calculus, 'aula 200'));
  assert.ok(subjectMatches(calculus, 'sarmiento', 'Roberto Sarmiento'));
  assert.ok(subjectMatches(calculus, '   '));
  assert.ok(!subjectMatches(calculus, 'calculo redes'));
});

test('buscar en la Agenda: título, lugar, notas, materia y tipo', () => {
  const exam = { title: 'Parcial 2', notes: 'Traer calculadora', place: 'Aula 200' };
  assert.ok(agendaEventMatches(exam, 'parcial cálculo', 'Cálculo Integral'));
  assert.ok(agendaEventMatches(exam, 'examen', 'Cálculo Integral', 'Examen'));
  assert.ok(agendaEventMatches(exam, 'CALCULADORA aula'));
  assert.ok(agendaEventMatches({ title: 'Leer' }, ''));
  assert.ok(!agendaEventMatches(exam, 'parcial 3'));
});
