/**
 * Pruebas de Ajustes: buscador, nombre del semestre que sigue, comparación antes de restaurar una copia
 * y código de recuperación del bloqueo. Sin dependencias: node --test scripts/ajustes.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { SETTINGS_SEARCH_ITEMS, searchSettings } from '../src/features/settings/utils/settingsSearch.ts';
import { permissionsTitle, permissionsValue } from '../src/features/settings/utils/permissionsSummary.ts';
import { nextSemesterName } from '../src/features/settings/utils/semesterName.ts';
import { compareBackup, describeBackup, safetyCopyName } from '../src/shared/utils/backupSummary.ts';
import { parseBackupPayload } from '../src/shared/utils/backupSchema.ts';
import { ACCESSORY_GROUPS, AVATAR_ACCESSORIES, TOP_ACCESSORY_IDS, backAccessory, topAccessory } from '../src/shared/avatar/accessories.ts';

const titles = (query, desktop = true) => searchSettings(query, { desktop }).map((item) => item.title);

test('el buscador encuentra por otras palabras y sin tildes', () => {
  assert.deepEqual(titles('letra'), ['Tamaño del texto']);
  assert.ok(titles('huella').includes('Bloqueo con PIN'));
  assert.ok(titles('NAVIDAD').includes('Decoración de temporada'));
  assert.ok(titles('dias').includes('Días visibles'));
  assert.equal(titles('restaurar')[0], 'Restaurar una copia');
  assert.deepEqual(titles('   '), []);
  assert.deepEqual(titles('zzzz'), []);
});

test('lo que solo existe en Windows no se ofrece en el navegador ni en el teléfono', () => {
  assert.ok(titles('windows').includes('Iniciar con Windows'));
  assert.ok(!titles('windows', false).includes('Iniciar con Windows'));
});

test('cada opción del buscador tiene un título distinto', () => {
  assert.equal(new Set(SETTINGS_SEARCH_ITEMS.map((item) => item.title)).size, SETTINGS_SEARCH_ITEMS.length);
});

test('sugiere el semestre que sigue', () => {
  assert.equal(nextSemesterName('Semestre 2026-I'), 'Semestre 2026-II');
  assert.equal(nextSemesterName('Semestre 2026-II'), 'Semestre 2027-I');
  assert.equal(nextSemesterName('2026-2'), '2027-1');
  assert.equal(nextSemesterName('Sexto semestre'), 'Séptimo semestre');
  assert.equal(nextSemesterName('Semestre 3'), 'Semestre 4');
  assert.equal(nextSemesterName('Verano intensivo'), null);
  assert.equal(nextSemesterName(''), null);
});

const COPY = {
  version: 2,
  exportedAt: '2026-12-01T10:00:00.000Z',
  data: { subjects: [{ id: 's1', name: 'Cálculo' }], scheduleSlots: [], notes: [] },
};
const NOW = { subjects: 6, scheduleSlots: 12, notes: 0, professors: 3, agendaEvents: 9, documents: 2, studySessions: 0 };

test('antes de restaurar se compara lo de ahora con la copia', () => {
  const preview = describeBackup(COPY, parseBackupPayload(COPY, { sanitizeHtml: (html) => html }), null, false);
  assert.equal(preview.exportedAt?.toISOString(), COPY.exportedAt);
  const rows = Object.fromEntries(compareBackup(NOW, preview.counts).map((row) => [row.label, [row.now, row.incoming]]));
  assert.deepEqual(rows.Materias, [6, 1]);
  assert.deepEqual(rows['Clases del horario'], [12, 0]);
  // La copia no trae agenda ni archivos: lo de ahora se queda
  assert.deepEqual(rows['Actividades de la agenda'], [9, null]);
  assert.deepEqual(rows.Archivos, [2, null]);
  // Vacío en los dos lados: no se muestra
  assert.ok(!('Apuntes' in rows));
});

test('una fecha no válida en la copia no rompe la comparación', () => {
  const copy = { ...COPY, exportedAt: 'ayer' };
  assert.equal(describeBackup(copy, parseBackupPayload(copy, { sanitizeHtml: (html) => html }), 0, true).exportedAt, null);
});

test('la copia previa no pisa la de hoy y Windows acepta su nombre', () => {
  const name = safetyCopyName(new Date(2026, 11, 5, 9, 4, 7));
  assert.equal(name, 'agenda_universitaria_copia_completa_2026-12-05-090407.json');
  const source = readFileSync(new URL('../electron/main.cjs', import.meta.url), 'utf8');
  const pattern = /BACKUP_FILE_PATTERN = \/(.+)\/;/.exec(source);
  assert.ok(pattern);
  assert.match(name, new RegExp(pattern[1]));
});

test('el código de recuperación nuevo sirve y el anterior deja de servir', async () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => void store.set(key, String(value)),
    removeItem: (key) => void store.delete(key),
  };
  globalThis.window = new EventTarget();
  const lock = await import('../src/features/security/services/appLockService.ts');
  const first = await lock.enableLock('4826');
  const second = await lock.renewRecoveryCode();
  assert.notEqual(first, second);
  assert.equal(await lock.verifyRecoveryCode(first), false);
  assert.equal(await lock.verifyRecoveryCode(second.toLowerCase()), true);
  assert.equal(await lock.verifyPin('4826'), true);
});

test('los permisos opcionales no cuentan como pendientes', () => {
  assert.equal(permissionsTitle(0, 0), 'Todo activado');
  assert.equal(permissionsTitle(2, 0), 'Lo recomendado está activado');
  assert.equal(permissionsTitle(3, 1), 'Falta 1 permiso recomendado');
  assert.equal(permissionsValue(2, 0), '2 opcionales');
  assert.equal(permissionsValue(3, 1), 'Falta 1');
});

// Adornos de la foto (ADR 065)
test('los adornos: identificadores únicos, trazos válidos y dentro de la foto', () => {
  assert.equal(new Set(AVATAR_ACCESSORIES.map((item) => item.id)).size, AVATAR_ACCESSORIES.length);
  assert.equal(new Set(AVATAR_ACCESSORIES.map((item) => item.label)).size, AVATAR_ACCESSORIES.length);
  for (const item of AVATAR_ACCESSORIES) {
    assert.ok(ACCESSORY_GROUPS.some((group) => group.id === item.group), item.id);
    assert.ok(item.art.length > 0, item.id);
    // Más allá de esto, el adorno se saldría de la barra superior
    assert.ok(item.size <= 64 && Math.abs(item.x) <= 18 && Math.abs(item.y) <= 25, item.id);
    for (const shape of item.art) {
      assert.match(shape.d, /^M[-\d. MLCQAZ]+$/, item.id);
      assert.match(shape.color, /^#[0-9A-F]{6}$/, item.id);
    }
  }
});

test('siguen existiendo los adornos que ya se podían elegir en Android', () => {
  const before = 'party santa holly crown grad bow cat straw-hat ninja-band fox-ears fox-mask oni-horns ahoge magic-tiara witch-hat buns bunny-ears trainer-cap hachimaki goggles halo sakura kasa sweat-drop anger';
  for (const id of before.split(' ')) assert.ok(TOP_ACCESSORY_IDS.includes(id), id);
});

test('el adorno que se enseña: el elegido, ninguno o el de la temporada', () => {
  assert.equal(topAccessory(undefined, 'christmas')?.id, 'holly');
  assert.equal(topAccessory('auto', 'newyear')?.id, 'party');
  assert.equal(topAccessory('auto', null), undefined);
  assert.equal(topAccessory('none', 'christmas'), undefined);
  assert.equal(topAccessory('halo', 'christmas')?.id, 'halo');
  // Cada uno en su sitio: unas alas no van encima ni un gorro detrás
  assert.equal(topAccessory('angel-wings', null), undefined);
  assert.equal(backAccessory('angel-wings')?.id, 'angel-wings');
  assert.equal(backAccessory('halo'), undefined);
  assert.equal(backAccessory(undefined), undefined);
});
