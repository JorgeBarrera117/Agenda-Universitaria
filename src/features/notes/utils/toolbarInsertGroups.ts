import {
  ClipboardPaste,
  Hash,
  FileX2,
  Camera,
  Mic,
  Link as LinkIcon,
  Table as TableIcon,
  Omega,
  SeparatorHorizontal,
  Radical,
  ScissorsLineDashed,
  ImagePlus,
  CalendarPlus,
  FilePlus2,
  Shapes,
  Workflow,
} from 'lucide-react';
import type { ToolbarGroup } from '../types/editorToolbar';
import { leaveWord } from './editorInsert';
import type { ToolbarContext } from '../types/toolbarContext';
import { insertCoverPage } from './apaDocument';
import { offWhen } from './optionHelp';

const PHOTO_BUSY = 'Espera un momento: se está preparando otra foto.';
const NESTED_TABLE = 'No se puede poner una tabla dentro de otra. Lleva el cursor fuera de esta.';

/** Apartado «Insertar»: páginas, tablas, fotos y voz, vínculos, fecha y símbolos. */
export function buildInsertGroups(context: ToolbarContext): ToolbarGroup[] {
  const { editor, docked, format, menus, isProcessingImage, openCamera, openGallery, openShapes, openDiagram, onRecordVoice, canPasteImage, pasteImage } = context;
  const { openLinkDialog, openDatePicker, openFormula, apa, pageLayout, onPageLayoutChange } = context;
  const { inTable } = format;
  const { openMenu, toggleMenu, openAnchoredMenu } = menus;
  const chain = () => editor.chain().focus();

  return docked
    ? [
        {
          label: 'Páginas',
          actions: [],
          rows: [
            [
              ...(apa ? [{ id: 'cover', label: 'Portada', icon: FilePlus2, labeled: true, run: () => insertCoverPage(editor, apa.cover) }] : []),
              {
                id: 'blank-page',
                label: 'Página en blanco',
                icon: FileX2,
                labeled: true,
                run: () => chain().insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }, { type: 'pageBreak' }]).run(),
              },
            ],
            [{ id: 'page-break', label: 'Salto de página (Ctrl+Enter)', shortLabel: 'Salto de página', icon: ScissorsLineDashed, labeled: true, run: () => chain().setPageBreak().run() }],
          ],
        },
        {
          label: 'Tablas',
          actions: [],
          rows: [
            [
              {
                id: 'table',
                label: 'Insertar tabla',
                shortLabel: 'Tabla',
                icon: TableIcon,
                labeled: true,
                run: () => openAnchoredMenu('tablegrid', 'Insertar tabla'),
                isActive: openMenu === 'tablegrid',
                menuTrigger: true,
                ...offWhen(inTable, NESTED_TABLE),
              },
            ],
          ],
        },
        {
          label: 'Ilustraciones',
          actions: [],
          rows: [
            [
              { id: 'ins-gallery', label: 'Imagen de la galería', shortLabel: 'Imagen', icon: ImagePlus, labeled: true, run: openGallery, ...offWhen(isProcessingImage, PHOTO_BUSY) },
              { id: 'ins-camera', label: 'Foto con la cámara', shortLabel: 'Foto', icon: Camera, labeled: true, run: openCamera, ...offWhen(isProcessingImage, PHOTO_BUSY) },
            ],
            [
              { id: 'ins-shape', label: 'Formas', icon: Shapes, labeled: true, run: openShapes },
              { id: 'ins-diagram', label: 'Diagrama (objetos unidos con flechas)', shortLabel: 'Diagrama', icon: Workflow, labeled: true, run: openDiagram },
              ...(onRecordVoice ? [{ id: 'ins-voice', label: 'Nota de voz', icon: Mic, labeled: true, run: onRecordVoice }] : []),
              ...(canPasteImage
                ? [{ id: 'paste-image', label: 'Pegar imagen', icon: ClipboardPaste, labeled: true, run: () => void pasteImage(), ...offWhen(isProcessingImage, PHOTO_BUSY) }]
                : []),
            ],
          ],
        },
        {
          label: 'Vínculos',
          actions: [],
          rows: [[{ id: 'link', label: editor.isActive('link') ? 'Editar vínculo' : 'Vínculo', icon: LinkIcon, labeled: true, run: openLinkDialog, isActive: editor.isActive('link') }]],
        },
        {
          label: 'Texto',
          actions: [],
          rows: [
            [{ id: 'date', label: 'Fecha (calendario)', shortLabel: 'Fecha', icon: CalendarPlus, labeled: true, run: openDatePicker }],
            [{ id: 'divider', label: 'Línea divisoria', shortLabel: 'Línea', icon: SeparatorHorizontal, labeled: true, run: () => chain().command(leaveWord).setHorizontalRule().run() }],
          ],
        },
        ...(pageLayout && onPageLayoutChange
          ? [
              {
                label: 'Encabezado y pie',
                actions: [],
                rows: [
                  [
                    {
                      id: 'page-numbers',
                      label: pageLayout.pageNumbers ? 'Número de página (activado)' : 'Número de página',
                      shortLabel: 'Número de página',
                      icon: Hash,
                      labeled: true,
                      run: () => onPageLayoutChange({ pageNumbers: !pageLayout.pageNumbers }),
                      isActive: pageLayout.pageNumbers,
                    },
                  ],
                ],
              },
            ]
          : []),
        {
          label: 'Símbolos',
          actions: [],
          rows: [
            [{ id: 'formula', label: 'Ecuación (fórmula matemática)', shortLabel: 'Ecuación', icon: Radical, labeled: true, run: openFormula }],
            [{ id: 'symbol', label: 'Símbolo (π, ±, √…)', shortLabel: 'Símbolo', icon: Omega, labeled: true, run: () => toggleMenu('symbol'), isActive: openMenu === 'symbol', menuTrigger: true }],
          ],
        },
      ]
    : [
    {
      label: 'Fotos y voz',
      actions: [
        { id: 'ins-camera', label: 'Foto con la cámara', shortLabel: 'Cámara', icon: Camera, run: openCamera, ...offWhen(isProcessingImage, PHOTO_BUSY) },
        { id: 'ins-gallery', label: 'Imagen de la galería', shortLabel: 'Galería', icon: ImagePlus, run: openGallery, ...offWhen(isProcessingImage, PHOTO_BUSY) },
        { id: 'ins-shape', label: 'Formas', icon: Shapes, run: openShapes },
        { id: 'ins-diagram', label: 'Diagrama (objetos unidos con flechas)', shortLabel: 'Diagrama', icon: Workflow, run: openDiagram },
        ...(onRecordVoice ? [{ id: 'ins-voice', label: 'Nota de voz', icon: Mic, run: onRecordVoice }] : []),
        // En Android siempre visible: lee el portapapeles del teléfono (fotos copiadas aquí o en
        // otra app); en la web, solo cuando hay una foto copiada dentro del editor
        ...(canPasteImage
          ? [{ id: 'paste-image', label: 'Pegar imagen', icon: ClipboardPaste, run: () => void pasteImage(), ...offWhen(isProcessingImage, PHOTO_BUSY) }]
          : []),
      ],
    },
    {
      label: 'Contenido',
      actions: [
        { id: 'table', label: 'Tabla', icon: TableIcon, run: () => toggleMenu('tablegrid'), isActive: openMenu === 'tablegrid', menuTrigger: true, ...offWhen(inTable, NESTED_TABLE) },
        { id: 'formula', label: 'Fórmula matemática', shortLabel: 'Fórmula', icon: Radical, run: openFormula },
        { id: 'link', label: editor.isActive('link') ? 'Editar enlace' : 'Enlace', icon: LinkIcon, run: openLinkDialog, isActive: editor.isActive('link') },
        { id: 'symbol', label: 'Símbolo (π, ±, √…)', shortLabel: 'Símbolo', icon: Omega, run: () => toggleMenu('symbol'), isActive: openMenu === 'symbol', menuTrigger: true },
        { id: 'date', label: 'Fecha (calendario)', shortLabel: 'Fecha', icon: CalendarPlus, run: openDatePicker },
      ],
    },
    {
      label: 'Página',
      actions: [
        { id: 'divider', label: 'Línea divisoria', shortLabel: 'Línea', icon: SeparatorHorizontal, run: () => chain().command(leaveWord).setHorizontalRule().run() },
        { id: 'page-break', label: 'Salto de página (Ctrl+Enter)', shortLabel: 'Salto de página', icon: ScissorsLineDashed, run: () => chain().setPageBreak().run() },
      ],
    },
  ];
}
