/**
 * Pruebas del Horario (ADR 053): cruces de clases, duración habitual y hora de fin propuesta.
 *   npm run test:horario
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endTimeForStart, findSlotConflicts, usualDurationMinutes, weeklyMinutes } from '../src/features/schedule/utils/slotPlanning.ts';
import { computeCampusPulse } from '../src/features/schedule/hooks/useCampusPulse.ts';
import { blockAt, hoursRange } from '../src/features/schedule/utils/hoursGrid.ts';

const slot = (id, subjectId, dayOfWeek, startTime, endTime) => ({ id, subjectId, dayOfWeek, startTime, endTime, createdAt: '' });
const slots = [slot('a', 'calculo', 1, '08:00', '10:00'), slot('b', 'calculo', 3, '08:00', '09:30'), slot('c', 'calculo', 5, '07:00', '08:30'), slot('d', 'fisica', 1, '10:00', '11:00')];
const ids = (list) => list.map((conflict) => conflict.slot.id);

test('avisa del cruce, no de las clases seguidas ni de otro día', () => {
  assert.deepEqual(ids(findSlotConflicts(slots, [{ dayOfWeek: 1, startTime: '09:00', endTime: '10:30' }])), ['a', 'd']);
  assert.deepEqual(ids(findSlotConflicts(slots, [{ dayOfWeek: 1, startTime: '11:00', endTime: '12:00' }])), []);
  assert.deepEqual(ids(findSlotConflicts(slots, [{ dayOfWeek: 2, startTime: '08:00', endTime: '10:00' }])), []);
});

test('la clase que se edita no choca consigo misma y las horas a medias no avisan', () => {
  assert.deepEqual(ids(findSlotConflicts(slots, [{ dayOfWeek: 1, startTime: '08:30', endTime: '10:00' }], 'a')), []);
  assert.deepEqual(ids(findSlotConflicts(slots, [{ dayOfWeek: 1, startTime: '08:30', endTime: '' }])), []);
});

test('la duración habitual sale de la materia, luego del horario y por último son 2 h', () => {
  assert.equal(usualDurationMinutes(slots, 'calculo'), 90);
  assert.equal(usualDurationMinutes(slots, 'fisica'), 60);
  assert.equal(usualDurationMinutes(slots, 'nueva'), 90);
  assert.equal(usualDurationMinutes([], 'nueva'), 120);
});

test('el fin se propone sin perder lo que ya estaba puesto', () => {
  assert.equal(endTimeForStart('08:00', { start: '', end: '' }, 90), '09:30');
  assert.equal(endTimeForStart('10:00', { start: '08:00', end: '09:00' }, 90), '11:00');
  assert.equal(endTimeForStart('08:00', { start: '', end: '12:00' }, 90), '12:00');
  assert.equal(endTimeForStart('23:30', { start: '', end: '' }, 120), '23:59');
});

test('horas de clase por semana', () => assert.equal(weeklyMinutes(slots), 360));

test('la semana por horas va de la primera clase a la última, con un mínimo de 6 horas', () => {
  assert.deepEqual(hoursRange([]), { from: 8, to: 14 });
  assert.deepEqual(hoursRange(slots), { from: 7, to: 13 });
  assert.deepEqual(hoursRange([slot('x', 'm', 1, '07:15', '08:00'), slot('y', 'm', 2, '18:00', '20:30')]), { from: 7, to: 21 });
  assert.deepEqual(hoursRange([slot('x', 'm', 1, '21:00', '23:59')]), { from: 18, to: 24 });
});

test('tocar un rato libre propone un bloque que no pisa las clases del día', () => {
  assert.deepEqual(blockAt(slots, 2, '10:00'), { start: '10:00', end: '11:30' });
  // El miércoles hay clase hasta las 9:30: la hora de las 9 empieza al salir
  assert.deepEqual(blockAt(slots, 3, '09:00'), { start: '09:30', end: '11:00' });
  // El lunes hay clase a las 8: el bloque de las 7 termina ahí
  assert.deepEqual(blockAt(slots, 1, '07:00'), { start: '07:00', end: '08:00' });
});

const vacation = [{ id: 'v', type: 'holiday', title: 'Vacaciones', date: '2026-12-28', endDate: '2026-12-31', createdAt: 0 }];
// Miércoles 30 de diciembre de 2026, 08:30: con la clase «b» en marcha si no fuera día libre
const wednesday = new Date(2026, 11, 30, 8, 30);

test('en un día libre no hay clase en curso ni cuentan las de hoy', () => {
  assert.equal(computeCampusPulse(wednesday, slots, [], []).currentClass?.slot.id, 'b');
  const pulse = computeCampusPulse(wednesday, slots, [], [], vacation);
  assert.equal(pulse.currentClass, null);
  assert.equal(pulse.daySummary.totalToday, 0);
  assert.equal(pulse.isDayFinished, false);
  assert.equal(pulse.holiday?.title, 'Vacaciones');
});

test('la próxima clase se salta los días libres, aunque caiga en otra semana', () => {
  const next = (events) => computeCampusPulse(wednesday, slots, [], [], events).nextClass;
  assert.equal(next(vacation)?.dateKey, '2027-01-01');
  const long = next([{ ...vacation[0], endDate: '2027-01-08' }]);
  assert.deepEqual([long?.dateKey, long?.daysAhead, long?.slot.id], ['2027-01-11', 12, 'a']);
});
