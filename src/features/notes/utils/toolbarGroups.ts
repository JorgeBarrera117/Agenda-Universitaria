import type { Node as PMNode } from '@tiptap/pm/model';
import type { Selection, Transaction } from '@tiptap/pm/state';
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

/** Apartado «Tabla» (solo con el cursor dentro de una tabla). */
function buildTableGroups(context: ToolbarContext): ToolbarGroup[] {
  const { editor, format, menus, docked } = context;
  const { activeShade } = format;
  const { openMenu, toggleMenu, openAnchoredMenu } = menus;
  const chain = () => editor.chain().focus();
  const resize = (change: (from: ToolbarContext['editor'], size: TableSize) => void) => () => {
    const size = readTableSize(editor);
    if (size) change(editor, size);
  };
  /** PC: los botones van con nombre y en dos filas; los iconos de filas y columnas se parecen mucho. */
  const ribbonRows = (actions: ToolbarAction[]) => {
    if (!docked) return undefined;
    const half = Math.ceil(actions.length / 2);
    const named = actions.map((action) => ({ ...action, labeled: true }));
    return [named.slice(0, half), named.slice(half)];
  };

  const formatActions: ToolbarAction[] = [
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
    { id: 'merge', label: 'Combinar celdas seleccionadas', shortLabel: 'Combinar celdas', icon: TableCellsMerge, run: () => chain().mergeCells().run(), disabled: !editor.can().mergeCells() },
    { id: 'split', label: 'Dividir celda', shortLabel: 'Dividir celda', icon: TableCellsSplit, run: () => chain().splitCell().run(), disabled: !editor.can().splitCell() },
  ];
  // El encabezado es siempre la primera fila: una fila nueva encima lo pasa a ser, y al quitarlo lo es la siguiente
  const inHeader = hasHeaderRow(editor) && editor.isActive('tableHeader');
  const addRowAbove = () => (inHeader ? chain().addRowBefore().command(headerOnFirstRow).run() : chain().addRowBefore().run());
  const removeRow = () => {
    // Quitar la única fila es quitar la tabla: antes el botón no hacía nada
    if (currentTable(editor.state.selection)?.table.childCount === 1) chain().deleteTable().run();
    else if (inHeader) chain().deleteRow().command(headerOnFirstRow).run();
    else chain().deleteRow().run();
  };
  const cellActions: ToolbarAction[] = [
    { id: 'row-before', label: 'Agregar fila arriba', shortLabel: 'Fila arriba', icon: BetweenHorizontalStart, run: addRowAbove },
    { id: 'row-add', label: 'Agregar fila debajo', shortLabel: 'Fila debajo', icon: BetweenHorizontalEnd, run: () => chain().addRowAfter().run() },
    { id: 'col-before', label: 'Agregar columna a la izquierda', shortLabel: 'Columna izquierda', icon: BetweenVerticalStart, run: () => chain().addColumnBefore().run() },
    { id: 'col-add', label: 'Agregar columna a la derecha', shortLabel: 'Columna derecha', icon: BetweenVerticalEnd, run: () => chain().addColumnAfter().run() },
    { id: 'row-del', label: 'Quitar esta fila', shortLabel: 'Quitar fila', icon: TableRowsSplit, run: removeRow },
    { id: 'col-del', label: 'Quitar esta columna', shortLabel: 'Quitar columna', icon: TableColumnsSplit, run: () => chain().deleteColumn().run() },
    { id: 'table-del', label: 'Eliminar la tabla', shortLabel: 'Eliminar tabla', icon: Grid2x2X, run: () => chain().deleteTable().run() },
  ];

  const sizeActions: ToolbarAction[] = [
    {
      id: 'table-size',
      label: 'Tamaño de la celda (ancho y alto)',
      shortLabel: 'Tamaño',
      icon: Ruler,
      run: () => openAnchoredMenu('tablesize', 'Tamaño de la celda'),
      isActive: openMenu === 'tablesize',
      menuTrigger: true,
    },
    { id: 'equal-cols', label: 'Igualar el ancho de las columnas', shortLabel: 'Igualar columnas', icon: Columns3, run: resize(equalColumns) },
    { id: 'equal-rows', label: 'Igualar el alto de las filas', shortLabel: 'Igualar filas', icon: Rows3, run: resize(equalRows) },
    { id: 'clear-sizes', label: 'Quitar las medidas de la tabla', shortLabel: 'Quitar medidas', icon: RemoveFormatting, run: resize(clearTableSizes), disabled: !tableHasSizes(editor.state) },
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
    { id: 'table-up', label: 'Subir la tabla un párrafo', shortLabel: 'Subir tabla', icon: ArrowUp, run: resize((from, size) => shiftTable(from, size, -1)), disabled: !canShiftTable(editor.state, -1) },
    { id: 'table-down', label: 'Bajar la tabla un párrafo', shortLabel: 'Bajar tabla', icon: ArrowDown, run: resize((from, size) => shiftTable(from, size, 1)), disabled: !canShiftTable(editor.state, 1) },
  ];

  const group = (label: string, actions: ToolbarAction[]): ToolbarGroup => ({ label, actions: docked ? [] : actions, rows: ribbonRows(actions) });
  const formatGroup = group('Formato de la tabla', formatActions);
  const cellGroup = group('Filas y columnas', cellActions);
  const sizeGroup = group('Tamaño', sizeActions);
  const isBeside = (action: ToolbarAction) => action.id === 'table-beside';
  // En la PC, lados y flechas van sin nombre (el dibujo ya lo dice): así la cinta cabe entera
  const placeGroup: ToolbarGroup = docked
    ? { label: 'Posición', actions: [], rows: [placeActions.filter((action) => !isBeside(action)), placeActions.filter(isBeside).map((action) => ({ ...action, labeled: true }))] }
    : group('Posición', placeActions);
  // En el teléfono caben pocos botones a la vez: primero lo que más se usa
  return docked ? [formatGroup, sizeGroup, placeGroup, cellGroup] : [cellGroup, sizeGroup, placeGroup, formatGroup];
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
