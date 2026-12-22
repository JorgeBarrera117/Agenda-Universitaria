/**
 * Pruebas del Horario (ADR 053): cruces de clases, duración habitual y hora de fin propuesta.
 *   npm run test:horario
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endTimeForStart, findSlotConflicts, usualDurationMinutes, weeklyMinutes } from '../src/features/schedule/utils/slotPlanning.ts';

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
