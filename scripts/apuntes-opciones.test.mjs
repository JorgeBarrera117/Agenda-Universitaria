/**
 * Pruebas del buscador de opciones del editor de apuntes (ADR 058).
 *   npm run test:apuntes
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileCommandLabel, searchOptions, sectionOptions, splitLabel } from '../src/features/notes/utils/editorOptions.ts';
import { looksLikeLink, normalizeLinkUrl } from '../src/features/notes/utils/editorText.ts';

const run = () => {};
const action = (id, label, extra = {}) => ({ id, label, icon: null, run, ...extra });
const options = [
  ...sectionOptions({ id: 'inicio', label: 'Inicio' }, [
    { label: 'Estilo de texto', actions: [action('bold', 'Negrita (Ctrl+B)'), action('highlight', 'Resaltar (elige el color)', { menuTrigger: true }), action('color', 'Color del texto')] },
    { label: 'Fuente', actions: [action('font', 'Fuente: Con serifa')] },
  ]),
  ...sectionOptions({ id: 'insertar', label: 'Insertar' }, [
    { label: 'Fotos y voz', actions: [action('ins-gallery', 'Imagen de la galería', { shortLabel: 'Galería' }), action('ins-voice', 'Nota de voz')] },
    { label: 'Contenido', actions: [], rows: [[action('table', 'Tabla')], [action('formula', 'Fórmula matemática', { shortLabel: 'Fórmula' })]] },
  ]),
  ...sectionOptions({ id: 'apa', label: 'Referencias' }, [{ label: 'Tabla de contenido', actions: [action('toc', 'Tabla de contenido')] }]),
  ...sectionOptions({ id: 'formato', label: 'Formato de imagen' }, [{ label: 'Tamaño', actions: [action('size', 'Tamaño de la imagen', { shortLabel: '45 %' })] }]),
];
const ids = (query) => searchOptions(options, query).map((option) => option.id);

test('el nombre va sin el atajo ni el valor actual', () => {
  assert.deepEqual(splitLabel('Negrita (Ctrl+B)'), { name: 'Negrita', detail: 'Ctrl+B' });
  assert.deepEqual(splitLabel('Fuente: Con serifa'), { name: 'Fuente', detail: 'Con serifa' });
  assert.deepEqual(splitLabel('Tabla'), { name: 'Tabla', detail: '' });
});

test('cada opción se llama por su nombre corto, menos cuando es un valor', () => {
  const name = (id) => options.find((option) => option.id === id)?.name;
  assert.equal(name('ins-gallery'), 'Galería');
  assert.equal(name('size'), 'Tamaño de la imagen');
  assert.equal(fileCommandLabel({ id: 'docx', label: 'Word' }), 'Exportar a Word');
  assert.equal(fileCommandLabel({ id: 'export', label: 'Exportar' }), 'Exportar');
});

test('se encuentra sin tildes, a medio escribir y con otras palabras', () => {
  assert.equal(ids('formu')[0], 'formula');
  assert.equal(ids('ecuación')[0], 'formula');
  assert.equal(ids('negrilla')[0], 'bold');
  assert.equal(ids('poner una foto')[0], 'ins-gallery');
  assert.equal(ids('grabar audio')[0], 'ins-voice');
  assert.equal(ids('cuadro')[0], 'table');
});

test('primero lo que se llama así y luego lo que se le parece', () => {
  assert.deepEqual(ids('tabla'), ['table', 'toc']);
  assert.equal(ids('color')[0], 'color');
  assert.ok(ids('color').includes('highlight'));
});

test('sin nada escrito o sin parecidos no sale nada', () => {
  assert.deepEqual(ids('  '), []);
  assert.deepEqual(ids('zzz'), []);
  assert.deepEqual(ids('tabla zzz'), []);
});

test('una dirección se reconoce y una frase no', () => {
  for (const text of ['unal.edu.co', 'https://unal.edu.co/a?b=1', 'yo@correo.co', 'mailto:yo@correo.co']) assert.ok(looksLikeLink(text), text);
  for (const text of ['hola', 'hola mundo.', 'ver unal.edu.co', 'fin.', '']) assert.ok(!looksLikeLink(text), text);
  assert.equal(normalizeLinkUrl('unal.edu.co'), 'https://unal.edu.co');
});
