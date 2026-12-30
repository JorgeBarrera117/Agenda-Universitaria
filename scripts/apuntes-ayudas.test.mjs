/**
 * Pruebas de las ayudas de la barra, los motivos de lo apagado y los menús de «Tabla» (ADR 061).
 *   npm run test:apuntes
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offWhen, optionHelp, tipParts, tipProps } from '../src/features/notes/utils/optionHelp.ts';
import { searchOptions, sectionOptions } from '../src/features/notes/utils/editorOptions.ts';

const run = () => {};
const action = (id, label, extra = {}) => ({ id, label, icon: null, run, ...extra });

test('la ayuda separa el nombre del atajo', () => {
  assert.deepEqual(tipParts('Negrita (Ctrl+B)'), { name: 'Negrita', keys: 'Ctrl+B' });
  assert.deepEqual(tipParts('Salto de página (Ctrl+Enter)'), { name: 'Salto de página', keys: 'Ctrl+Enter' });
  assert.deepEqual(tipParts('Subir un párrafo (Alt + ↑)'), { name: 'Subir un párrafo', keys: 'Alt + ↑' });
  assert.deepEqual(tipParts('Lista numerada'), { name: 'Lista numerada' });
});

test('una aclaración que no es un atajo sobra si hay una frase; sin frase, se queda', () => {
  assert.deepEqual(tipParts('Subíndice (H₂O)', 'Letra pequeña abajo.'), { name: 'Subíndice' });
  assert.deepEqual(tipParts('Subíndice (H₂O)'), { name: 'Subíndice (H₂O)' });
  assert.deepEqual(tipParts('Pegar como texto (Ctrl+V pega con formato)', 'x'), { name: 'Pegar como texto' });
});

test('la foto no toma prestadas las ayudas del texto', () => {
  assert.notEqual(optionHelp('formato', 'size'), optionHelp('inicio', 'size'));
  assert.equal(optionHelp('formato', 'align-justify'), undefined);
  assert.equal(optionHelp('inicio', 'bold'), undefined);
});

test('lo apagado dice por qué; lo encendido, nada', () => {
  assert.deepEqual(offWhen(true, 'Elige texto.'), { disabled: true, offReason: 'Elige texto.' });
  assert.deepEqual(offWhen(false, 'Elige texto.'), { disabled: false });
  assert.equal(tipProps('Copiar (Ctrl+C)', undefined, 'Elige texto.')['data-tip-off'], 'Elige texto.');
});

const table = sectionOptions({ id: 'tabla', label: 'Tabla' }, [
  {
    label: 'Tabla',
    actions: [],
    rows: [
      [
        action('table-cells', 'Filas y columnas', { menuOnly: true, menuTrigger: true, menuActions: [action('row-add', 'Agregar fila debajo', { shortLabel: 'Fila debajo' }), action('row-del', 'Quitar esta fila', { shortLabel: 'Quitar fila' })] }),
        action('table-size', 'Tamaño de la celda (ancho y alto)', { shortLabel: 'Tamaño', menuTrigger: true, menuActions: [action('equal-cols', 'Igualar el ancho de las columnas', { shortLabel: 'Igualar columnas' })] }),
      ],
    ],
  },
  { label: 'Eliminar', actions: [action('table-del', 'Eliminar la tabla', { shortLabel: 'Eliminar tabla', danger: true })] },
]);

test('lo que está dentro de un menú sigue suelto en el panel, con la clave de antes', () => {
  assert.deepEqual(table.map((option) => option.key), ['tabla/row-add', 'tabla/row-del', 'tabla/table-size', 'tabla/equal-cols', 'tabla/table-del']);
  assert.deepEqual(table.map((option) => option.group), ['Filas y columnas', 'Filas y columnas', 'Tamaño', 'Tamaño', 'Eliminar']);
  assert.equal(table.at(-1).danger, true);
});

test('se busca también por lo que hace', () => {
  assert.equal(searchOptions(table, 'mismo ancho')[0].id, 'equal-cols');
  assert.equal(searchOptions(table, 'agregar fila')[0].id, 'row-add');
  assert.equal(searchOptions(table, 'borrar tabla')[0].id, 'table-del');
});
