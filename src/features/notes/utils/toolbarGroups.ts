import type { Node as PMNode } from '@tiptap/pm/model';
import { TextSelection, type EditorState, type Selection, type Transaction } from '@tiptap/pm/state';
import { TableMap, isInTable, selectedRect } from '@tiptap/pm/tables';
import {
  ArrowDown,
  ArrowUp,
  Hash,
  Columns2,
  ListTree,
  PanelLeft,
  BetweenHorizontalEnd,
  BetweenVerticalEnd,
  BetweenVerticalStart,
  TableRowsSplit,
  Table2,
  Move,
  ArrowRightFromLine,
  ArrowLeftFromLine,
  ArrowUpFromLine,
  ArrowDownFromLine,
  TableColumnsSplit,
  Grid2x2X,
  Columns3,
  Rows3,
  Ruler,
  RemoveFormatting,
  PaintBucket,
  PanelTop,
  IndentIncrease,
  TableCellsMerge,
  TableCellsSplit,
  BetweenHorizontalStart,
  GraduationCap,
  FilePlus2,
  Library,
  BookPlus,
  WrapText,
  ArrowDownAZ,
  Scaling,
} from 'lucide-react';
import type { ToolbarAction, ToolbarGroup, ToolbarSection } from '../types/editorToolbar';
import type { ToolbarContext } from '../types/toolbarContext';
import { ensureReferencesSection, focusReferences, insertCoverPage, sortReferences } from './apaDocument';
import { VIEW_GROUPS } from './editorToolbarOptions';
import { MARGIN_PRESETS, PAPER_SIZES } from './pageSetup';
import { insertTableOfContents } from './tableOfContents';
import { ImageCenterIcon, ImageLeftIcon, ImageRightIcon, TextBesideIcon } from './imageLayoutIcons';
import { offWhen } from './optionHelp';
import { canMergeWith, mergeWith, type MergeSide } from './tableMerge';
import { hasTextBesideTable } from './tablePlacement';
import {
  canShiftTable,
  clearTableSizes,
  equalColumns,
  equalRows,
  placeTable,
  placedTable,
  readTableSize,
  shiftTable,
  tableHasSizes,
  toggleTableBeside,
  type TableSize,
} from './tableSizeCommands';
import { buildHomeGroups } from './toolbarHomeGroups';
import { buildInsertGroups } from './toolbarInsertGroups';

/** ¿La tabla del cursor tiene la primera fila como encabezado? (Aunque el cursor esté en otra fila.) */
function hasHeaderRow(editor: ToolbarContext['editor']): boolean {
  return currentTable(editor.state.selection)?.table.firstChild?.firstChild?.type.name === 'tableHeader';
}

/** La tabla donde está el cursor y dónde empieza su contenido. */
function currentTable({ $from }: Selection): { table: PMNode; start: number } | null {
  for (let depth = $from.depth; depth > 0; depth--) {
    if ($from.node(depth).type.name === 'table') return { table: $from.node(depth), start: $from.start(depth) };
  }
  return null;
}

/** Tras agregar o quitar una fila: la primera es el encabezado y la segunda, una fila normal. */
function headerOnFirstRow({ tr }: { tr: Transaction }): boolean {
  const found = currentTable(tr.selection);
  if (!found) return true;
  const { tableHeader, tableCell } = tr.doc.type.schema.nodes;
  found.table.forEach((row, rowOffset, index) => {
    if (index > 1) return;
    // Cambiar el tipo de una celda no mueve las posiciones de las demás
    row.forEach((cell, cellOffset) => tr.setNodeMarkup(found.start + rowOffset + 1 + cellOffset, index === 0 ? tableHeader : tableCell, cell.attrs));
  });
  return true;
}

/** Filas y columnas elegidas (o las del cursor). */
const tableRect = (state: EditorState) => (isInTable(state) ? selectedRect(state) : null);

/** Lleva el cursor a la celda de esa fila y columna de la tabla. */
function cursorToCell(row = 0, col = 0) {
  return ({ tr }: { tr: Transaction }): boolean => {
    const found = currentTable(tr.selection);
    if (!found) return true;
    const map = TableMap.get(found.table);
    if (row < map.height && col < map.width) tr.setSelection(TextSelection.near(tr.doc.resolve(found.start + map.map[row * map.width + col] + 1)));
    return true;
  };
}

/** Ancho de los menús de «Tabla». */
const TABLE_MENU_PX = 320;

/** Apartado «Tabla» (solo con el cursor dentro de una tabla). */
function buildTableGroups(context: ToolbarContext): ToolbarGroup[] {
  const { editor, format, menus, docked, showNotice } = context;
  const { activeShade } = format;
  const { openMenu, toggleMenu, openAnchoredMenu } = menus;
  const chain = () => editor.chain().focus();
  const resize = (change: (from: ToolbarContext['editor'], size: TableSize) => void) => () => {
    const size = readTableSize(editor);
    if (size) change(editor, size);
  };
  // Con una sola celda no hay qué combinar: en vez de quedarse apagado, el botón ofrece unirla con su vecina
  const canMerge = editor.can().mergeCells();
  const mergeSide = (side: MergeSide, id: string, label: string, shortLabel: string, icon: ToolbarAction['icon'], where: string): ToolbarAction => ({
    id,
    label,
    shortLabel,
    icon,
    run: () => mergeWith(editor, side),
    ...offWhen(!canMergeWith(editor.state, side), `${where} no hay una celda que se pueda unir con esta.`),
  });
  const cellActions: ToolbarAction[] = [
    {
      id: 'shade',
      label: 'Sombrear celdas, filas o columnas',
      shortLabel: 'Sombreado',
      icon: PaintBucket,
      run: () => toggleMenu('shade'),
      isActive: openMenu === 'shade',
      indicatorColor: activeShade ?? undefined,
      menuTrigger: true,
    },
    {
      id: 'header-row',
      label: 'Primera fila como encabezado',
      shortLabel: 'Encabezado',
      icon: PanelTop,
      run: () => chain().toggleHeaderRow().run(),
      isActive: hasHeaderRow(editor),
    },
    {
      id: 'merge',
      label: 'Combinar celdas',
      shortLabel: 'Combinar celdas',
      icon: TableCellsMerge,
      run: canMerge ? () => chain().mergeCells().run() : () => openAnchoredMenu('tablemerge', 'Combinar celdas', TABLE_MENU_PX),
      isActive: canMerge ? undefined : openMenu === 'tablemerge',
      menuTrigger: !canMerge,
      menuActions: [
        mergeSide('left', 'merge-left', 'Unir con la celda de la izquierda', 'Unir a la izquierda', ArrowLeftFromLine, 'A la izquierda'),
        mergeSide('right', 'merge-right', 'Unir con la celda de la derecha', 'Unir a la derecha', ArrowRightFromLine, 'A la derecha'),
        mergeSide('up', 'merge-up', 'Unir con la celda de arriba', 'Unir arriba', ArrowUpFromLine, 'Arriba'),
        mergeSide('down', 'merge-down', 'Unir con la celda de abajo', 'Unir abajo', ArrowDownFromLine, 'Debajo'),
      ],
    },
    { id: 'split', label: 'Dividir celda', shortLabel: 'Dividir celda', icon: TableCellsSplit, run: () => chain().splitCell().run(), ...offWhen(!editor.can().splitCell(), 'Solo se divide una celda que antes combinaste.') },
  ];
  // El encabezado es siempre la primera fila: una fila nueva encima lo pasa a ser, y al quitarlo lo es la siguiente
  const inHeader = hasHeaderRow(editor) && editor.isActive('tableHeader');
  const at = tableRect(editor.state);
  // El cursor pasa a la fila o columna nueva, para escribir en ella; así «Quitar» quita la recién puesta, no la de antes
  const addRowAbove = () => {
    const added = chain().addRowBefore();
    (inHeader ? added.command(headerOnFirstRow) : added).command(cursorToCell(at?.top, at?.left)).run();
  };
  const removeRow = () => {
    // Quitar la única fila es quitar la tabla: antes el botón no hacía nada
    if (currentTable(editor.state.selection)?.table.childCount === 1) chain().deleteTable().run();
    else if (inHeader) chain().deleteRow().command(headerOnFirstRow).run();
    else chain().deleteRow().run();
  };
  const lineActions: ToolbarAction[] = [
    { id: 'row-before', label: 'Agregar fila arriba', shortLabel: 'Fila arriba', icon: BetweenHorizontalStart, run: addRowAbove },
    { id: 'row-add', label: 'Agregar fila debajo', shortLabel: 'Fila debajo', icon: BetweenHorizontalEnd, run: () => chain().addRowAfter().command(cursorToCell(at?.bottom, at?.left)).run() },
    { id: 'row-del', label: 'Quitar esta fila', shortLabel: 'Quitar fila', icon: TableRowsSplit, run: removeRow },
    { id: 'col-before', label: 'Agregar columna a la izquierda', shortLabel: 'Columna izquierda', icon: BetweenVerticalStart, run: () => chain().addColumnBefore().command(cursorToCell(at?.top, at?.left)).run() },
    { id: 'col-add', label: 'Agregar columna a la derecha', shortLabel: 'Columna derecha', icon: BetweenVerticalEnd, run: () => chain().addColumnAfter().command(cursorToCell(at?.top, at?.right)).run() },
    { id: 'col-del', label: 'Quitar esta columna', shortLabel: 'Quitar columna', icon: TableColumnsSplit, run: () => chain().deleteColumn().run() },
  ];
  const deleteTable: ToolbarAction = {
    id: 'table-del',
    label: 'Eliminar la tabla',
    shortLabel: 'Eliminar tabla',
    icon: Grid2x2X,
    danger: true,
    run: () => {
      chain().deleteTable().run();
      showNotice('Tabla eliminada. Si fue sin querer, toca «Deshacer».');
    },
  };

  const sizeActions: ToolbarAction[] = [
    { id: 'equal-cols', label: 'Igualar el ancho de las columnas', shortLabel: 'Igualar columnas', icon: Columns3, run: resize(equalColumns) },
    { id: 'equal-rows', label: 'Igualar el alto de las filas', shortLabel: 'Igualar filas', icon: Rows3, run: resize(equalRows) },
    { id: 'clear-sizes', label: 'Quitar las medidas de la tabla', shortLabel: 'Quitar medidas', icon: RemoveFormatting, run: resize(clearTableSizes), ...offWhen(!tableHasSizes(editor.state), 'La tabla ya tiene sus medidas de siempre.') },
  ];

  // Lo mismo que arrastrarla desde su esquina, para quien no puede o no quiere arrastrar
  const placed = placedTable(editor.state);
  const sideAction = (id: string, side: string, icon: ToolbarAction['icon'], place: 'center' | 'right' | null): ToolbarAction => ({
    id,
    label: `Tabla ${side}`,
    shortLabel: side.charAt(0).toUpperCase() + side.slice(1),
    icon,
    run: resize((from, size) => placeTable(from, size, place)),
    isActive: placed !== null && placed.place === place,
  });
  const placeActions: ToolbarAction[] = [
    sideAction('table-left', 'a la izquierda', ImageLeftIcon, null),
    sideAction('table-center', 'al centro', ImageCenterIcon, 'center'),
    sideAction('table-right', 'a la derecha', ImageRightIcon, 'right'),
    { id: 'table-beside', label: 'Texto al lado de la tabla', shortLabel: 'Texto al lado', icon: TextBesideIcon, run: resize(toggleTableBeside), isActive: placed !== null && hasTextBesideTable(placed) },
    { id: 'table-up', label: 'Subir la tabla un párrafo', shortLabel: 'Subir tabla', icon: ArrowUp, run: resize((from, size) => shiftTable(from, size, -1)), ...offWhen(!canShiftTable(editor.state, -1), 'La tabla ya está al principio.') },
    { id: 'table-down', label: 'Bajar la tabla un párrafo', shortLabel: 'Bajar tabla', icon: ArrowDown, run: resize((from, size) => shiftTable(from, size, 1)), ...offWhen(!canShiftTable(editor.state, 1), 'La tabla ya está al final.') },
  ];

  const tableActions: ToolbarAction[] = [
    { id: 'table-cells', label: 'Filas y columnas', icon: Table2, run: () => openAnchoredMenu('tablecells', 'Filas y columnas', TABLE_MENU_PX), isActive: openMenu === 'tablecells', menuTrigger: true, menuOnly: true, menuActions: lineActions },
    { id: 'table-size', label: 'Tamaño de la celda (ancho y alto)', shortLabel: 'Tamaño', icon: Ruler, run: () => openAnchoredMenu('tablesize', 'Tamaño de la celda', TABLE_MENU_PX), isActive: openMenu === 'tablesize', menuTrigger: true, menuActions: sizeActions },
    { id: 'table-place', label: 'Posición de la tabla', shortLabel: 'Posición', icon: Move, run: () => openAnchoredMenu('tableplace', 'Posición de la tabla', TABLE_MENU_PX), isActive: openMenu === 'tableplace', menuTrigger: true, menuOnly: true, menuActions: placeActions },
  ];
  // «Eliminar tabla» va aparte y al final: no se toca por error al quitar una fila
  const group = (label: string, actions: ToolbarAction[], firstRow: number): ToolbarGroup => {
    if (!docked) return { label, actions };
    const named = actions.map((action) => ({ ...action, labeled: true }));
    return { label, actions: [], rows: [named.slice(0, firstRow), named.slice(firstRow)].filter((row) => row.length > 0) };
  };
  return [group('Tabla', tableActions, 2), group('Celdas', cellActions, 2), group('Eliminar', [deleteTable], 1)];
}

/** Apartado «APA» (en la PC, «Referencias»). */
function buildApaGroups(context: ToolbarContext): ToolbarGroup[] {
  const { editor, docked, apa, openReference, showNotice } = context;
  const chain = () => editor.chain().focus();

  return apa && docked
    ? [
        {
          label: 'Tabla de contenido',
          actions: [],
          rows: [[{ id: 'toc', label: 'Insertar tabla de contenido (con los títulos actuales)', shortLabel: 'Tabla de contenido', icon: ListTree, labeled: true, run: () => insertTableOfContents(editor, showNotice) }]],
        },
        {
          label: 'Citas y bibliografía',
          actions: [],
          rows: [
            [
              { id: 'apa-format', label: apa.enabled ? 'Formato APA activado' : 'Formato APA', shortLabel: 'Formato APA', icon: GraduationCap, labeled: true, run: apa.onToggle, isActive: apa.enabled },
              { id: 'apa-new-ref', label: 'Nueva referencia', icon: BookPlus, labeled: true, run: openReference },
              {
                id: 'apa-references',
                label: 'Ir a las referencias',
                shortLabel: 'Referencias',
                icon: Library,
                labeled: true,
                run: () => {
                  ensureReferencesSection(editor);
                  focusReferences(editor);
                },
              },
            ],
            [
              {
                id: 'apa-sort',
                label: 'Ordenar las referencias A–Z',
                shortLabel: 'Ordenar A–Z',
                icon: ArrowDownAZ,
                labeled: true,
                run: () => {
                  const count = sortReferences(editor);
                  showNotice(count > 1 ? `Referencias ordenadas (${count}).` : 'No hay referencias para ordenar.');
                },
              },
              { id: 'apa-hanging', label: 'Sangría francesa', icon: WrapText, labeled: true, run: () => chain().toggleHangingIndent().run(), isActive: editor.isActive('paragraph', { hanging: true }) },
            ],
          ],
        },
      ]
    : apa
    ? [
        {
          label: 'Tabla de contenido',
          actions: [{ id: 'toc', label: 'Tabla de contenido', icon: ListTree, run: () => insertTableOfContents(editor, showNotice) }],
        },
        {
          label: 'Normas APA',
          actions: [
            { id: 'apa-format', label: apa.enabled ? 'Formato APA activado' : 'Formato APA', icon: GraduationCap, run: apa.onToggle, isActive: apa.enabled },
            { id: 'apa-cover', label: 'Portada', icon: FilePlus2, run: () => insertCoverPage(editor, apa.cover) },
            {
              id: 'apa-references',
              label: 'Referencias',
              icon: Library,
              run: () => {
                ensureReferencesSection(editor);
                focusReferences(editor);
              },
            },
            { id: 'apa-new-ref', label: 'Nueva referencia', icon: BookPlus, run: openReference },
            { id: 'apa-hanging', label: 'Sangría francesa', icon: WrapText, run: () => chain().toggleHangingIndent().run(), isActive: editor.isActive('paragraph', { hanging: true }) },
            {
              id: 'apa-sort',
              label: 'Ordenar A–Z',
              icon: ArrowDownAZ,
              run: () => {
                const count = sortReferences(editor);
                showNotice(count > 1 ? `Referencias ordenadas (${count}).` : 'No hay referencias para ordenar.');
              },
            },
          ],
        },
      ]
    : [];
}

/** Apartado «Disposición»: márgenes, tamaño de la hoja y párrafo. */
function buildLayoutGroups(context: ToolbarContext): ToolbarGroup[] {
  const { docked, menus, pageLayout, onPageLayoutChange } = context;
  const { openMenu, toggleMenu, openAnchoredMenu } = menus;

  return docked && pageLayout && onPageLayoutChange
      ? [
          {
            label: 'Configurar página',
            actions: [],
            rows: [
              [
                {
                  id: 'margins',
                  label: pageLayout.apa ? 'Márgenes (APA: 2,54 cm)' : `Márgenes: ${MARGIN_PRESETS[pageLayout.margins].label}`,
                  shortLabel: 'Márgenes',
                  icon: Scaling,
                  labeled: true,
                  run: () => openAnchoredMenu('margins', 'Márgenes'),
                  isActive: openMenu === 'margins',
                  menuTrigger: true,
                },
                {
                  id: 'pagesize',
                  label: `Tamaño de la hoja: ${PAPER_SIZES[pageLayout.size].label}`,
                  shortLabel: 'Tamaño',
                  icon: Columns2,
                  labeled: true,
                  run: () => openAnchoredMenu('pagesize', 'Tamaño de la hoja'),
                  isActive: openMenu === 'pagesize',
                  menuTrigger: true,
                },
              ],
            ],
          },
          { label: 'Párrafo', actions: [], paragraphFields: true },
        ]
      : pageLayout && onPageLayoutChange
      ? [
          {
            label: 'Configurar página',
            actions: [
              {
                id: 'margins',
                label: pageLayout.apa ? 'Márgenes: APA' : `Márgenes: ${MARGIN_PRESETS[pageLayout.margins].label}`,
                icon: Scaling,
                run: () => toggleMenu('margins'),
                isActive: openMenu === 'margins',
                menuTrigger: true,
              },
              {
                id: 'pagesize',
                label: `Tamaño: ${PAPER_SIZES[pageLayout.size].label}`,
                icon: Columns2,
                run: () => toggleMenu('pagesize'),
                isActive: openMenu === 'pagesize',
                menuTrigger: true,
              },
              {
                id: 'page-numbers',
                label: 'Número de página',
                icon: Hash,
                run: () => onPageLayoutChange({ pageNumbers: !pageLayout.pageNumbers }),
                isActive: pageLayout.pageNumbers,
              },
            ],
          },
          {
            label: 'Párrafo',
            actions: [
              { id: 'paragraph', label: 'Sangría y espaciado', icon: IndentIncrease, run: () => toggleMenu('paragraph'), isActive: openMenu === 'paragraph', menuTrigger: true },
            ],
          },
        ]
      : [];
}

/** Apartado «Vista»: hoja, modo enfoque, zoom y, en la PC, el panel de navegación. */
function buildViewGroups(context: ToolbarContext): ToolbarGroup[] {
  const { docked, viewCommands, navOpen, toggleNav } = context;

  return docked
    ? VIEW_GROUPS.map((groupName) => {
        const actions: ToolbarAction[] = [
          ...viewCommands.filter((command) => (command.group ?? 'Vistas') === groupName).map((command) => ({ ...command, labeled: true })),
          ...(groupName === 'Mostrar' ? [{ id: 'nav-panel', label: 'Panel de navegación', icon: PanelLeft, labeled: true, run: toggleNav, isActive: navOpen }] : []),
        ];
        const half = Math.ceil(actions.length / 2);
        return { label: groupName, actions: [], rows: [actions.slice(0, half), actions.slice(half)].filter((row) => row.length > 0) };
      })
    : [{ label: 'Vista', actions: viewCommands }];
}

/** Los grupos de herramientas del apartado abierto. */
export function buildToolbarGroups(section: ToolbarSection, context: ToolbarContext): ToolbarGroup[] {
  switch (section) {
    case 'inicio':
      return buildHomeGroups(context);
    case 'insertar':
      return buildInsertGroups(context);
    case 'tabla':
      return buildTableGroups(context);
    case 'apa':
      return buildApaGroups(context);
    case 'disposicion':
      return buildLayoutGroups(context);
    case 'vista':
      return buildViewGroups(context);
    case 'archivo':
      return [{ label: 'Archivo', actions: context.fileCommands }];
    case 'formato':
      // «Formato de imagen» tiene su propia barra (MediaToolbar), dibujada aparte
      return [];
  }
}
