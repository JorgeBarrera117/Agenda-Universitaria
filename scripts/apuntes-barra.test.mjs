/**
 * Pruebas de la barra del editor: tamaño de letra real, favoritas y últimas usadas (ADR 060).
 *   npm run test:apuntes
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FAVORITES, MAX_RECENTS, addRecentKey, canBeFavorite, parseOptionKeys, pickOptions, toggleFavoriteKey } from '../src/features/notes/utils/editorFavorites.ts';
import { blockFontPx, fontSizeOptions, nextFontSize, parseFontPx } from '../src/features/notes/utils/fontSizes.ts';

test('cada título tiene su tamaño, y con normas APA todos miden lo mismo', () => {
  assert.deepEqual(['h1', 'h2', 'h3', 'paragraph', 'quote'].map((block) => blockFontPx(block)), [24, 20, 17, 16, 16]);
  assert.deepEqual(['h1', 'h2', 'h3', 'paragraph'].map((block) => blockFontPx(block, true)), [16, 16, 16, 16]);
});

test('en un párrafo, «Normal» es quitar el tamaño; en un título, volver al suyo', () => {
  const inText = fontSizeOptions(16);
  assert.equal(inText.find((option) => option.px === 16).value, null);
  const inTitle = fontSizeOptions(24);
  assert.deepEqual(inTitle[0], { id: 'block', label: 'El del título', value: null, px: 24 });
  assert.equal(inTitle.find((option) => option.id === 'normal').value, '16px');
  assert.equal(new Set(inTitle.map((option) => option.px)).size, inTitle.length, 'ningún tamaño sale dos veces');
});

test('agrandar y achicar parten del tamaño que se ve', () => {
  assert.equal(nextFontSize(24, 24, 1).px, 30);
  assert.equal(nextFontSize(24, 24, -1).px, 19);
  // De vuelta al tamaño del título se quita el cambio, no se escribe «24px»
  assert.equal(nextFontSize(19, 24, 1).value, null);
  assert.equal(nextFontSize(20, 20, -1).px, 19);
  assert.equal(nextFontSize(30, 16, 1), null);
  assert.equal(nextFontSize(13, 16, -1), null);
  // Un tamaño pegado de otro sitio también tiene siguiente
  assert.equal(nextFontSize(18, 16, 1).px, 19);
  assert.equal(nextFontSize(48, 16, -1).px, 30);
});

test('se leen píxeles y puntos; lo demás no', () => {
  assert.equal(parseFontPx('19px'), 19);
  assert.equal(parseFontPx('12pt'), 16);
  assert.equal(parseFontPx('1.2em'), null);
  assert.equal(parseFontPx(null), null);
});

test('una favorita se pone y se quita, y no entran más de las que caben', () => {
  assert.deepEqual(toggleFavoriteKey(['inicio/bold'], 'insertar/table'), ['inicio/bold', 'insertar/table']);
  assert.deepEqual(toggleFavoriteKey(['inicio/bold', 'insertar/table'], 'inicio/bold'), ['insertar/table']);
  const full = Array.from({ length: MAX_FAVORITES }, (_, index) => `inicio/${index}`);
  assert.deepEqual(toggleFavoriteKey(full, 'insertar/table'), full);
  assert.equal(toggleFavoriteKey(full, 'inicio/0').length, MAX_FAVORITES - 1);
  assert.equal(canBeFavorite('formato/size'), false);
});

test('la última usada va primero, sin repetirse', () => {
  assert.deepEqual(addRecentKey(['a/1', 'a/2'], 'a/2'), ['a/2', 'a/1']);
  const many = Array.from({ length: 20 }, (_, index) => `a/${index}`).reduce((list, key) => addRecentKey(list, key), []);
  assert.equal(many.length, MAX_RECENTS);
  assert.equal(many[0], 'a/19');
});

test('una lista guardada dañada empieza vacía', () => {
  assert.deepEqual(parseOptionKeys('{mal', 8), []);
  assert.deepEqual(parseOptionKeys('{"a":1}', 8), []);
  assert.deepEqual(parseOptionKeys(null, 8), []);
  assert.deepEqual(parseOptionKeys('["inicio/bold", 3, "suelta", "inicio/bold"]', 8), ['inicio/bold']);
});

test('las que ahora no existen no salen, y las demás conservan su orden', () => {
  const options = [{ key: 'inicio/bold' }, { key: 'insertar/table' }];
  assert.deepEqual(pickOptions(options, ['insertar/table', 'tabla/merge', 'inicio/bold']).map((option) => option.key), ['insertar/table', 'inicio/bold']);
});
