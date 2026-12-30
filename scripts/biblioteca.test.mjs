/**
 * Pruebas de Biblioteca (ADR 053): búsqueda de apuntes, etiquetas, fechas, texto para copiar, formatos,
 * nombres y orden de los archivos.
 *   npm run test:biblioteca
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeTag, matchesNote, suggestTags, toSearchable } from '../src/features/notes/utils/noteSearch.ts';
import { attachmentsLabel, formatNoteDate, shortNoteDate } from '../src/features/notes/utils/noteListHelpers.ts';
import { noteTextLines, parseNotePreview } from '../src/features/notes/utils/notePreview.ts';
import { baseNameOf, extensionOf, renamedFile, siteNameOf } from '../src/features/documents/utils/fileNames.ts';
import { fileFormatOf } from '../src/features/documents/utils/fileFormats.ts';
import { NO_SUBJECT, listDocuments } from '../src/features/documents/utils/documentList.ts';

const note = (title, content, tags = []) => ({ id: title, subjectId: 's', title, content, tags, createdAt: '', updatedAt: '' });
const found = (item, query) => matchesNote(toSearchable(item, 'Cálculo Diferencial'), query);

test('buscar: sin tildes, por varias palabras y por materia', () => {
  const item = note('Árboles binarios', '<p>El recorrido en <strong>orden</strong></p>', ['examen']);
  assert.ok(found(item, 'arboles'));
  assert.ok(found(item, 'ORDEN arboles'));
  assert.ok(found(item, 'calculo'));
  assert.ok(found(item, '   '));
  assert.ok(!found(item, 'arboles grafos'));
});

test('buscar: el formato del apunte no cuenta', () => {
  const item = note('Hola', '<p style="color:red"><strong>uno</strong><img src="data:image/png;base64,abcfoto"></p>');
  for (const word of ['strong', 'style', 'red', 'base64', 'abcfoto']) assert.ok(!found(item, word), word);
});

test('buscar: «#etiqueta» mira solo las etiquetas', () => {
  const item = note('Límites', '<p>para la clase</p>', ['examen', 'Teoría']);
  assert.ok(found(item, '#examen'));
  assert.ok(found(item, '#exa limites'));
  assert.ok(found(item, '#teoria'));
  assert.ok(found(item, '#'));
  assert.ok(!found(item, '#clase'));
});

test('etiquetas propuestas: al escribir «#», las más usadas primero', () => {
  const notes = [note('a', '', ['examen', 'tarea']), note('b', '', ['examen']), note('c', '', ['ensayo'])];
  assert.deepEqual(suggestTags(notes, '#'), ['examen', 'ensayo', 'tarea']);
  assert.deepEqual(suggestTags(notes, 'limites #e'), ['examen', 'ensayo']);
  assert.deepEqual(suggestTags(notes, '#examen'), []);
  assert.deepEqual(suggestTags(notes, 'examen'), []);
  assert.equal(completeTag('limites #e', 'examen'), 'limites #examen');
  assert.equal(completeTag('#', 'tarea'), '#tarea');
});

test('fechas de los apuntes: cerca, en palabras; lejos, con el año', () => {
  const today = new Date(2026, 11, 22, 10);
  const at = (...parts) => new Date(...parts).toISOString();
  assert.equal(shortNoteDate(at(2026, 11, 22, 0, 5), today), 'Hoy');
  assert.equal(shortNoteDate(at(2026, 11, 21, 23, 59), today), 'Ayer');
  assert.match(shortNoteDate(at(2026, 10, 3), today), /^3 nov\.?$/);
  assert.match(shortNoteDate(at(2025, 10, 3), today), /2025$/);
  assert.equal(formatNoteDate(at(2026, 11, 22, 9, 5), today), 'Hoy, 09:05');
  assert.equal(formatNoteDate(at(2026, 11, 22, 9, 5), today, () => '9:05 a. m.'), 'Hoy, 9:05 a. m.');
});

test('adjuntos en palabras', () => {
  assert.equal(attachmentsLabel(0, 0), '');
  assert.equal(attachmentsLabel(1, 0), '1 foto');
  assert.equal(attachmentsLabel(2, 1), '2 fotos y 1 nota de voz');
});

test('copiar texto conserva párrafos, viñetas y casillas', () => {
  const html =
    '<h2>Definición</h2><p>Uno <strong>dos</strong></p><ul><li><p>a</p></li><li><p>b</p></li></ul>' +
    '<ul data-type="taskList"><li data-checked="true"><p>lista</p></li><li data-checked="false"><p>falta</p></li></ul>';
  assert.equal(noteTextLines(html), 'Definición\nUno dos\n• a\n• b\n[x] lista\n[ ] falta');
});

test('extracto: el título no se pega con la frase siguiente', () => {
  assert.equal(parseNotePreview('<h2>Definición</h2><p>La derivada</p>').cleanText, 'Definición: La derivada');
  assert.equal(parseNotePreview('<h2>¿Qué es?</h2><p>Algo</p>').cleanText, '¿Qué es? Algo');
  assert.equal(parseNotePreview('<h2>Solo título</h2>').cleanText, 'Solo título');
  // Las viñetas y los renglones sin punto final se separan; lo que ya termina en punto, no
  assert.equal(
    parseNotePreview('<p>Se deriva <strong>por fuera</strong>.</p><ul><li><p>Potencias</p></li><li><p><em>Productos</em></p></li></ul><blockquote><p>Repasar.</p></blockquote>').cleanText,
    'Se deriva por fuera. Potencias\u00a0· Productos\u00a0· Repasar.'
  );
  assert.equal(parseNotePreview('<p>Una línea</p>').cleanText, 'Una línea');
});

test('nombres de archivo: la extensión se conserva al cambiarlo', () => {
  assert.equal(extensionOf('Guía.PDF'), 'pdf');
  assert.equal(extensionOf('LEEME'), 'bin');
  assert.equal(baseNameOf('Guía 1.pdf', 'pdf'), 'Guía 1');
  assert.equal(renamedFile('Límites', 'IMG_20.JPG', 'jpg'), 'Límites.JPG');
  assert.equal(renamedFile('Límites.pdf', 'Guía.pdf', 'pdf'), 'Límites.pdf');
  assert.equal(renamedFile('  ', 'Guía.pdf', 'pdf'), 'Guía.pdf');
  assert.equal(renamedFile('Diapositivas', 'Drive', 'url'), 'Diapositivas');
});

test('enlaces: nombre del sitio', () => {
  assert.equal(siteNameOf('https://drive.google.com/abc'), 'Google Drive');
  assert.equal(siteNameOf('https://youtu.be/abc'), 'YouTube');
  assert.equal(siteNameOf('https://www.uni.edu/x'), 'uni.edu');
  assert.equal(siteNameOf('https://nodropbox.com/x'), 'nodropbox.com');
});

test('formatos: fotos y extensiones raras', () => {
  assert.equal(fileFormatOf('JPG').kind, 'photos');
  assert.equal(fileFormatOf('zip').label, 'ZIP');
  assert.equal(fileFormatOf('bin').label, 'Archivo');
  assert.equal(fileFormatOf('url', true).kind, 'links');
});

test('archivos: buscar, filtrar y ordenar', () => {
  const doc = (id, subjectId, name, fileExtension, sizeBytes, createdAt, extra = {}) => ({ id, subjectId, name, fileExtension, mimeType: '', sizeBytes, createdAt, ...extra });
  const docs = [
    doc('1', 'm', 'Guía 10.pdf', 'pdf', 10, '2026-01-01'),
    doc('2', 'm', 'Guía 2.pdf', 'pdf', 30, '2026-01-03'),
    doc('3', 'borrada', 'pizarrón.jpg', 'jpg', 20, '2026-01-02'),
  ];
  const subjectOf = (id) => (id === 'm' ? { name: 'Cálculo', code: 'MAT-101' } : undefined);
  const ids = (query) => listDocuments(docs, { text: '', subject: 'all', kind: 'all', sort: 'newest', ...query }, subjectOf).map((d) => d.id);
  assert.deepEqual(ids({}), ['2', '3', '1']);
  assert.deepEqual(ids({ sort: 'name' }), ['2', '1', '3']);
  assert.deepEqual(ids({ sort: 'largest' }), ['2', '3', '1']);
  assert.deepEqual(ids({ text: 'calculo guia' }), ['2', '1']);
  assert.deepEqual(ids({ text: 'foto' }), ['3']);
  assert.deepEqual(ids({ subject: NO_SUBJECT }), ['3']);
  assert.deepEqual(ids({ subject: 'm', kind: 'photos' }), []);
});
