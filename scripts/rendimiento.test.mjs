/**
 * Pruebas del modo ligero automático y de la decoración animada de temporada.
 * Sin dependencias: node --test scripts/rendimiento.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { isModestHardware, isPerformanceModeAuto, isPerformanceModeOn } from '../src/shared/utils/deviceProfile.ts';
import { createFlakes, flakeAt, sparkAt } from '../src/shared/seasons/seasonScenes.ts';

const pc = (memory, threads) => isModestHardware({ memory, threads, computer: true });
const phone = (memory, threads = 8) => isModestHardware({ memory, threads, computer: false });

test('una computadora con pocos recursos activa sola el modo ligero', () => {
  assert.ok(pc(4, 8), '4 GB');
  assert.ok(pc(16, 2), 'procesador de 2 hilos');
  assert.ok(pc(8, 4), '4 hilos y 8 GB');
  assert.ok(pc(undefined, 2), 'sin saber la memoria');
});

test('una computadora normal conserva todos los efectos', () => {
  assert.ok(!pc(16, 12));
  assert.ok(!pc(8, 8));
  assert.ok(!pc(16, 4));
  assert.ok(!pc(undefined, undefined), 'lo que no se sabe no cuenta en contra');
  assert.ok(!pc(undefined, 4));
});

test('en los teléfonos la regla sigue igual: solo la memoria', () => {
  assert.ok(phone(2));
  assert.ok(!phone(4));
  assert.ok(!phone(4, 2));
  assert.ok(!phone(undefined));
});

test('si el estudiante eligió, se respeta', () => {
  assert.equal(isPerformanceModeOn({ performanceMode: false, performanceModeChosen: true }), false);
  assert.equal(isPerformanceModeOn({ performanceMode: true, performanceModeChosen: true }), true);
  assert.equal(isPerformanceModeAuto({ performanceMode: false, performanceModeChosen: true }), false);
});

test('la nieve es siempre la misma, ya empezada y repartida por toda la altura', () => {
  const flakes = createFlakes();
  assert.equal(flakes.length, 30);
  assert.deepEqual(flakes, createFlakes());
  const heights = flakes.map((flake) => flakeAt(flake, { time: 0, width: 1000, height: 1000 }).y);
  assert.ok(Math.min(...heights) < 250 && Math.max(...heights) > 750);
});

test('cada copo cae sin saltos y vuelve a empezar fuera de la vista', () => {
  const view = { width: 1000, height: 1000 };
  for (const flake of createFlakes()) {
    let previous = flakeAt(flake, { time: 0, ...view }).y;
    for (let time = 0.05; time < 30; time += 0.05) {
      const { y } = flakeAt(flake, { time, ...view });
      if (y < previous) assert.ok(previous > 1000 + flake.size && y < -flake.size, 'solo salta fuera de la ventana');
      else assert.ok(y - previous < 7, `paso de ${y - previous}px`);
      previous = y;
    }
  }
});

test('los fuegos se abren, se apagan del todo y esperan', () => {
  assert.equal(sparkAt(0.2), null);
  assert.equal(sparkAt(0.7), null);
  assert.ok(sparkAt(0).opacity === 0 && sparkAt(0.199).opacity < 0.02, 'aparece y desaparece sin corte');
  let distance = 0;
  for (let p = 0; p < 0.2; p += 0.01) {
    const spark = sparkAt(p);
    assert.ok(spark.distance >= distance);
    distance = spark.distance;
  }
});
