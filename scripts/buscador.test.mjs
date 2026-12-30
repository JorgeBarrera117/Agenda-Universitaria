/**
 * Pruebas del buscador general (ADR 056): coincidencias sin tildes, orden y agrupación.
 *   npm run test:buscador
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEARCH_GROUP_LIMIT, buildSearchEntries, searchEntry, searchEverything, subjectWhenWhere } from '../src/features/search/utils/globalSearch.ts';

const createdAt = '2026-01-01T00:00:00.000Z';
const subjects = [
  { id: 'calc', name: 'Cálculo Diferencial', code: 'MAT-101', color: '#000', professorId: 'garcia', createdAt },
  { id: 'fis', name: 'Física I', color: '#000', isArchived: true, createdAt },
];
const slots = [
  { id: 'a', subjectId: 'calc', dayOfWeek: 3, startTime: '08:00', endTime: '10:00', classroom: 'Aula 204', building: 'Edificio A', createdAt },
  { id: 'b', subjectId: 'calc', dayOfWeek: 1, startTime: '08:00', endTime: '10:00', classroom: 'Aula 204', createdAt },
];
const event = (id, title, extra = {}) => ({ id, type: 'task', title, date: '2026-12-29', remind: 'none', createdAt, ...extra });
const source = {
  subjects,
  slots,
  events: [event('hecha', 'Guía de límites', { done: true }), event('abierta', 'Guía de integrales', { subjectId: 'calc' })],
  professors: [{ id: 'garcia', name: 'Dra. Elena García', subjectIds: ['calc'], createdAt }],
  documents: [{ id: 'doc', subjectId: 'calc', name: 'Formulario.pdf', fileExtension: 'pdf', mimeType: 'application/pdf', createdAt }],
  todayKey: '2026-12-29',
  eventWhen: () => 'Entrega: hoy',
};
const entries = buildSearchEntries(source);
const ids = (query) => searchEverything(entries, query).map((group) => [group.id, group.entries.map((entry) => entry.id)]);

test('sin escribir nada no hay resultados', () => {
  assert.deepEqual(ids(''), []);
  assert.deepEqual(ids('   '), []);
});

test('sin tildes ni mayúsculas, y con todas las palabras', () => {
  assert.deepEqual(ids('GUIA integrales'), [['agenda', ['abierta']]]);
  assert.deepEqual(ids('guia biologia'), []);
});

test('una materia se encuentra por su aula, su código o su docente', () => {
  for (const query of ['edificio a', 'mat-101', 'aula 204']) assert.equal(ids(query)[0][0], 'subjects', query);
  assert.ok(ids('elena').some(([group]) => group === 'subjects'));
});

test('primero el grupo que coincide en el título', () => {
  // «calculo» es el nombre de la materia; en la tarea, el docente y el archivo solo aparece como su materia
  assert.equal(ids('calculo')[0][0], 'subjects');
  assert.equal(ids('elena')[0][0], 'professors');
});

test('lo pendiente antes que lo hecho', () => {
  assert.deepEqual(ids('guia'), [['agenda', ['abierta', 'hecha']]]);
});

test('no se muestran más de los que se pueden leer, y se dice cuántos faltan', () => {
  const many = Array.from({ length: SEARCH_GROUP_LIMIT + 3 }, (_, i) => searchEntry('notes', String(i), `Apunte ${i}`, 'Personal'));
  const [group] = searchEverything(many, 'apunte');
  assert.equal(group.entries.length, SEARCH_GROUP_LIMIT);
  assert.equal(group.hidden, 3);
});

test('cuándo y dónde: los días en orden y el aula', () => {
  assert.equal(subjectWhenWhere(subjects[0], slots), 'lun y mié · Aula 204');
  assert.equal(subjectWhenWhere(subjects[1], slots), '');
});
