/**
 * Pruebas de las fotos de un apunte (ADR 057): de qué lado quedan, su tamaño y entre qué bloques caen.
 *   npm run test:apuntes
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  alignForDrag,
  clampImageWidth,
  hasTextBeside,
  nearestEdge,
  placeImage,
  placementLabel,
  resizedWidth,
  toggleTextBeside,
} from '../src/features/notes/utils/imageLayout.ts';

import { settleTop } from '../src/features/notes/utils/floatFlow.ts';
import { wordEndOffset } from '../src/features/notes/utils/wordEnd.ts';

const centered = { align: 'center', wrap: true, width: null };

test('arrastrar a un lado cambia la foto de lado', () => {
  // Una foto a todo lo ancho (centro en 300 de 600)
  assert.equal(alignForDrag('center', 300, -150, 600), 'left');
  assert.equal(alignForDrag('center', 300, 150, 600), 'right');
  // De la izquierda (centro en 135) al medio y al otro lado
  assert.equal(alignForDrag('left', 135, 165, 600), 'center');
  assert.equal(alignForDrag('left', 135, 330, 600), 'right');
  assert.equal(alignForDrag('right', 465, -330, 600), 'left');
});

test('subirla o bajarla sin ir recto no la cambia de lado', () => {
  for (const align of ['left', 'center', 'right']) {
    for (const dx of [-35, 0, 35]) assert.equal(alignForDrag(align, 150, dx, 300), align);
    assert.equal(alignForDrag(align, 300, 60, 600), align);
  }
  assert.equal(alignForDrag('left', 0, 500, 0), 'left');
});

test('con el texto al lado, la foto cede sitio', () => {
  assert.deepEqual(placeImage(centered, { align: 'left' }), { align: 'left', wrap: true, width: 45 });
  assert.deepEqual(placeImage({ ...centered, width: 100 }, { align: 'right' }), { align: 'right', wrap: true, width: 45 });
  assert.equal(placeImage({ ...centered, width: 60 }, { align: 'right' }).width, 60);
  // Sola en su línea puede ocupar todo el ancho
  assert.equal(placeImage({ ...centered, width: 100 }, { align: 'left', wrap: false }).width, 100);
  assert.equal(hasTextBeside(centered), false);
});

test('«Texto al lado» se pone y se quita', () => {
  const beside = toggleTextBeside(centered);
  assert.deepEqual(beside, { align: 'left', wrap: true, width: 45 });
  const alone = toggleTextBeside(beside);
  assert.deepEqual(alone, { align: 'left', wrap: false, width: 45 });
  assert.equal(toggleTextBeside({ ...alone, width: 100 }).width, 45);
  assert.equal(placementLabel(alone), 'A la izquierda, sola en su línea');
});

test('el tamaño se pega a las medidas habituales y no se pasa', () => {
  assert.equal(resizedWidth(304, 600, 100), 50);
  assert.equal(resizedWidth(330, 600, 100), 55);
  assert.equal(resizedWidth(900, 600, 100), 100);
  assert.equal(resizedWidth(580, 600, 70), 70);
  assert.equal(resizedWidth(10, 600, 100), 20);
  assert.equal(clampImageWidth(33.6), 34);
});

test('cae en el borde entre bloques más cercano', () => {
  const edges = [{ pos: 0, y: 100 }, { pos: 10, y: 200 }, { pos: 10, y: 212 }, { pos: 40, y: 500 }];
  assert.equal(nearestEdge(edges, 120).pos, 0);
  assert.equal(nearestEdge(edges, 230).pos, 10);
  assert.equal(nearestEdge(edges, 900).pos, 40);
  // Con dos en la misma línea, después de lo que ya estaba
  assert.equal(nearestEdge([{ pos: 5, y: 50 }, { pos: 9, y: 50 }], 50).pos, 9);
  assert.equal(nearestEdge([], 50), null);
});

test('una foto baja solo si no cabe junto a las que ya están a los lados', () => {
  const beside = [{ bottom: 400, width: 330 }];
  // Cabe al otro lado: no se mueve
  assert.equal(settleTop(beside, 100, 640, 300), 100);
  // No cabe: pasa debajo de la primera
  assert.equal(settleTop(beside, 100, 640, 460), 400);
  // Sola en su línea: debajo de todas
  assert.equal(settleTop([...beside, { bottom: 520, width: 200 }], 100, 640, null), 520);
  // Las que ya terminaron no cuentan
  assert.equal(settleTop(beside, 450, 640, 640), 450);
});

test('una tabla o una foto no parte la palabra del cursor', () => {
  const text = 'objetos mediante aristas. (Fin)';
  assert.equal(wordEndOffset(text, 12), 17); // medi|ante
  assert.equal(wordEndOffset(text, 16), 17); // al final de la palabra: tras su espacio
  assert.equal(wordEndOffset(text, 17), 17); // ya entre palabras
  assert.equal(wordEndOffset(text, 20), 26); // ari|stas. con su punto
  assert.equal(wordEndOffset(text, 0), 0);
  assert.equal(wordEndOffset(text, text.length), text.length);
  assert.equal(wordEndOffset('canción', 5), 7);
});
