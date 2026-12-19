/**
 * Traslado de la lista de archivos de la Biblioteca (localStorage → Dexie, ADR 049).
 *   npm run test:biblioteca
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createDocumentsMigration, parseLegacyDocuments } from '../src/features/subjects/utils/legacyDocuments.ts';

const legacy = [
  { id: 'd1', subjectId: 's1', name: 'Guía (prueba)', fileExtension: 'url', mimeType: 'text/uri-list', createdAt: '2026-12-01T10:00:00Z', isExternalLink: true, externalUrl: 'https://example.com/a' },
  { id: 'd2', subjectId: 's1', name: 'Taller (prueba)', fileExtension: 'pdf', mimeType: 'application/pdf', sizeBytes: 10, createdAt: '2026-12-02T10:00:00Z' },
];

function setup(raw = JSON.stringify(legacy)) {
  const state = { marked: false, saved: new Map(), inQuery: false, failures: 0, saves: 0 };
  const migration = createDocumentsMigration({
    readLegacy: () => raw,
    isMarkedDone: () => state.marked,
    markDone: () => {
      state.marked = true;
    },
    saveMissing: async (docs) => {
      // Igual que Dexie: escribir dentro de una consulta de useLiveQuery es un error
      if (state.inQuery) throw new Error('ReadOnlyError');
      if (state.failures > 0) {
        state.failures -= 1;
        throw new Error('sin espacio');
      }
      state.saves += 1;
      docs.forEach((doc) => state.saved.has(doc.id) || state.saved.set(doc.id, doc));
    },
  });
  return { state, migration };
}

test('pedido desde una consulta viva, guarda después y fuera de ella', async () => {
  const { state, migration } = setup();
  state.inQuery = true;
  migration.schedule();
  migration.schedule();
  state.inQuery = false;
  assert.equal(state.saved.size, 0);
  await new Promise((done) => setTimeout(done, 5));
  assert.deepEqual([...state.saved.keys()], ['d1', 'd2']);
  assert.equal(state.saves, 1);
  assert.equal(state.marked, true);
});

test('si el guardado falla no se da por hecho y se reintenta', async () => {
  const { state, migration } = setup();
  state.failures = 1;
  await assert.rejects(migration.ensure());
  assert.equal(state.marked, false);
  await migration.ensure();
  assert.equal(state.saved.size, 2);
  assert.equal(state.marked, true);
});

test('corre una sola vez, aunque se pida varias a la vez', async () => {
  const { state, migration } = setup();
  await Promise.all([migration.ensure(), migration.ensure()]);
  state.saved.delete('d1');
  await migration.ensure();
  assert.equal(state.saves, 1);
  assert.equal(state.saved.has('d1'), false);
});

test('una lista vacía o dañada no bloquea la app', async () => {
  for (const raw of [null, '', '{roto', '{}', '[{"id":""}]']) {
    assert.deepEqual(parseLegacyDocuments(raw), []);
    const { state, migration } = setup(raw);
    await migration.ensure();
    assert.equal(state.marked, true);
  }
});

test('conserva los datos de enlaces y archivos', () => {
  const [link, file] = parseLegacyDocuments(JSON.stringify(legacy));
  assert.equal(link.externalUrl, 'https://example.com/a');
  assert.equal(file.sizeBytes, 10);
  assert.equal(file.createdAt, '2026-12-02T10:00:00Z');
});
