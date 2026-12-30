// Pruebas del sitio de una tabla a lo ancho del texto (arrastrarla, botones y CSS).
// Node 24 quita los tipos de TypeScript al importar, así que se prueba el mismo archivo de la app.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignTable,
  dragPlacement,
  hasTextBesideTable,
  parsePlace,
  placeFor,
  placementStyle,
  resizePlacement,
  tableLeft,
  tablePlacementLabel,
  tidyPlacement,
  toggleBeside,
} from '../src/features/notes/utils/tablePlacement.ts';

const FULL = { width: null, place: null, beside: false };
const HALF = { width: 50, place: null, beside: false };

test('se arrastra a cualquier sitio y se pega a los lados y al centro', () => {
  assert.equal(dragPlacement(HALF, 10).place, 10);
  assert.equal(dragPlacement(HALF, 24).place, 'center');
  assert.equal(dragPlacement(HALF, 49).place, 'right');
  assert.equal(dragPlacement(HALF, 300).place, 'right');
  assert.equal(dragPlacement({ ...HALF, place: 'right' }, -300).place, null);
  assert.equal(dragPlacement({ ...HALF, place: 10 }, 20).place, 30);
});

test('un desvío pequeño al subirla o bajarla no la mueve de lado', () => {
  assert.equal(dragPlacement(HALF, 3), HALF);
  assert.equal(dragPlacement(FULL, -11), FULL);
});

test('una tabla de todo el ancho se encoge hacia donde la llevan', () => {
  assert.deepEqual(dragPlacement(FULL, 30), { width: 70, place: 'right', beside: false });
  assert.deepEqual(dragPlacement(FULL, -30), { width: 70, place: null, beside: false });
  assert.equal(dragPlacement(FULL, 95).width, 40);
});

test('nunca se sale del texto', () => {
  for (const width of [20, 47, 66, 95, 100]) {
    for (let dx = -120; dx <= 120; dx += 7) {
      for (const place of [null, 'center', 'right', 12]) {
        const moved = tidyPlacement(dragPlacement(tidyPlacement({ width, place, beside: false }), dx));
        const left = tableLeft(moved);
        assert.ok(left >= 0 && left + (moved.width ?? 100) <= 100.001, JSON.stringify({ width, dx, place, moved }));
        const resized = resizePlacement(moved, dx);
        assert.ok(tableLeft(resized) + (resized.width ?? 100) <= 100.001, JSON.stringify({ moved, dx, resized }));
      }
    }
  }
});

test('al cambiar el ancho, el borde izquierdo no se mueve; al centro crece por los dos lados', () => {
  assert.deepEqual(resizePlacement({ width: 40, place: 20, beside: false }, 10), { width: 50, place: 20, beside: false });
  assert.deepEqual(resizePlacement({ width: 40, place: 20, beside: false }, 90), { width: 80, place: 'right', beside: false });
  assert.deepEqual(resizePlacement({ width: 40, place: 'center', beside: false }, 5), { width: 50, place: 'center', beside: false });
  assert.deepEqual(resizePlacement(HALF, 60), FULL);
});

test('los botones de lado sirven también con una tabla de todo el ancho', () => {
  assert.deepEqual(alignTable(FULL, 'right'), { width: 60, place: 'right', beside: false });
  assert.deepEqual(alignTable({ ...HALF, beside: true }, 'center'), { width: 50, place: 'center', beside: false });
});

test('«Texto al lado» deja sitio para leer y se quita con el mismo botón', () => {
  const beside = toggleBeside(FULL);
  assert.deepEqual(beside, { width: 50, place: null, beside: true });
  assert.ok(hasTextBesideTable(beside));
  assert.ok(!hasTextBesideTable(toggleBeside(beside)));
  assert.equal(toggleBeside({ width: 90, place: 'right', beside: false }).place, 'right');
  assert.equal(resizePlacement(beside, 40).width, 65);
});

test('los sitios guardados se leen igual y lo desconocido va a la izquierda', () => {
  for (const place of ['center', 'right', 33]) assert.equal(parsePlace(String(place)), place);
  for (const value of [null, '', 'arriba', '0', '-5', '100', '250']) assert.equal(parsePlace(value), null);
  assert.equal(placeFor(null, 40), null);
});

test('el estilo y la frase dicen dónde está', () => {
  assert.deepEqual(placementStyle(FULL, 3, 75), {});
  assert.equal(placementStyle({ width: 40, place: 25, beside: false }, 3, 75)['margin-left'], 'min(25%, max(0px, 100% - 75px))');
  assert.equal(placementStyle({ width: 40, place: 'right', beside: true }, 3, 75).float, 'right');
  assert.equal(tablePlacementLabel({ width: 40, place: 'right', beside: true }), 'A la derecha, con el texto al lado');
  assert.equal(tablePlacementLabel(FULL), 'A todo el ancho');
});
