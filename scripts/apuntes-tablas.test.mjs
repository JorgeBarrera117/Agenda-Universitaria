// Pruebas del ancho de las columnas y el alto de las filas en las tablas de los apuntes.
// Node 24 quita los tipos de TypeScript al importar, así que se prueba el mismo archivo de la app.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampRowHeight,
  columnShares,
  growColumns,
  heightLabel,
  moveColumnEdge,
  snapTableWidth,
  storedShares,
  storedWidths,
  widthLabel,
} from '../src/features/notes/utils/tableSizing.ts';

const sum = (list) => list.reduce((total, item) => total + item, 0);
const close = (actual, expected) => actual.forEach((item, index) => assert.ok(Math.abs(item - expected[index]) < 1e-9, `${actual} ≠ ${expected}`));

test('una tabla sin medidas reparte el ancho por igual', () => {
  assert.deepEqual(storedWidths([{ colspan: 1, colwidth: null }, { colspan: 2 }]), [null, null, null]);
  close(columnShares([null, null, null, null]), [0.25, 0.25, 0.25, 0.25]);
});

test('una columna nueva toma el ancho medio de las demás', () => {
  close(columnShares([600, 200, null]), [0.5, 200 / 1200, 400 / 1200]);
});

test('los anchos en píxeles de una tabla pegada de Word o Excel conservan su proporción', () => {
  assert.deepEqual(storedWidths([{ colspan: 2, colwidth: [80, 160] }, { colspan: 1, colwidth: [240] }]), [80, 160, 240]);
  close(columnShares([80, 160, 240]), [1 / 6, 1 / 3, 1 / 2]);
});

test('lo que se guarda son enteros que siempre suman mil', () => {
  for (const shares of [[1 / 3, 1 / 3, 1 / 3], [0.123, 0.456, 0.421], Array(7).fill(1 / 7)]) {
    const stored = storedShares(shares);
    assert.equal(sum(stored), 1000);
    assert.ok(stored.every(Number.isInteger));
  }
});

test('arrastrar un borde solo cambia las dos columnas que separa', () => {
  close(moveColumnEdge([0.25, 0.25, 0.5], 0, 0.1, 0.05), [0.35, 0.15, 0.5]);
  close(moveColumnEdge([0.25, 0.25, 0.5], 0, 0.9, 0.05), [0.45, 0.05, 0.5]);
  close(moveColumnEdge([0.25, 0.25, 0.5], 0, -0.9, 0.05), [0.05, 0.45, 0.5]);
  // El borde derecho de la tabla no separa columnas
  close(moveColumnEdge([0.5, 0.5], 1, 0.2, 0.05), [0.5, 0.5]);
});

test('dos columnas que ya no caben con el mínimo se reparten lo que tienen', () => {
  close(moveColumnEdge([0.02, 0.04, 0.94], 0, 0.5, 0.05), [0.03, 0.03, 0.94]);
});

test('con − y + crece la columna elegida y las demás ceden en proporción', () => {
  const next = growColumns([0.25, 0.25, 0.5], [0], 0.05, 0.05);
  close([next[0], sum(next)], [0.3, 1]);
  assert.ok(Math.abs(next[2] / next[1] - 2) < 1e-9);
  // Todas elegidas: no hay de dónde tomar
  close(growColumns([0.5, 0.5], [0, 1], 0.1, 0.05), [0.5, 0.5]);
});

test('ninguna columna baja del mínimo por mucho que crezca otra', () => {
  let shares = [0.2, 0.05, 0.75];
  for (let step = 0; step < 40; step++) shares = growColumns(shares, [0], 0.03, 0.05);
  assert.ok(shares.every((share) => share >= 0.05 - 1e-9), String(shares));
  assert.ok(Math.abs(sum(shares) - 1) < 1e-9);
});

test('el ancho de la tabla se pega a las medidas habituales', () => {
  assert.equal(snapTableWidth(49), 50);
  assert.equal(snapTableWidth(99), 100);
  assert.equal(snapTableWidth(60.4), 60);
  assert.equal(snapTableWidth(3), 20);
  assert.equal(snapTableWidth(140), 100);
});

test('el alto de la fila tiene un mínimo y un máximo, y se lee en centímetros', () => {
  assert.equal(clampRowHeight(2), 24);
  assert.equal(clampRowHeight(5000), 900);
  assert.equal(heightLabel(96), '2,5 cm');
  assert.equal(widthLabel(0.334), '33 %');
});
