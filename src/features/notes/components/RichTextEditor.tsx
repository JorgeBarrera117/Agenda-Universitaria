import React, { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { EditorContent, Editor } from '@tiptap/react';
import type { EditorApa, EditorCommand, EditorPageLayout, FormulaEdit, PageLayoutChange } from '../types/editorToolbar';
import { EditorDialogs } from './editor/EditorDialogs';
import { FormatToolbar } from './editor/FormatToolbar';
import type { ToolbarContext } from '../types/toolbarContext';
import { LinkDialog } from './editor/LinkDialog';
import { MediaToolbar } from './editor/MediaToolbar';
import { NavigationPane } from './editor/NavigationPane';
import { PhoneSectionPicker } from './editor/PhoneSectionPicker';
import { RibbonTabs } from './editor/RibbonTabs';
import { SearchPanel } from './editor/SearchPanel';
import { TextContextMenu } from './editor/TextContextMenu';
import { type HighlightColor } from '../extensions/NoteHighlight';

import { type NoteImageAttrs } from '../extensions/NoteImage';
import { useEditorNotice } from '../hooks/useEditorNotice';
import { useEditorSearch } from '../hooks/useEditorSearch';
import { useImageLongPress } from '../hooks/useImageLongPress';
import { useNoteImageInsertion } from '../hooks/useNoteImageInsertion';
import { useTextContextMenu } from '../hooks/useTextContextMenu';
import { useNoteTiptapEditor } from '../hooks/useNoteTiptapEditor';
import { useMoveMode } from '../hooks/useMoveMode';
import { useNavigationPane } from '../hooks/useNavigationPane';
import { useCaretReveal, useKeyboardInset } from '../hooks/useEditorViewport';
import { useFormatPainter } from '../hooks/useFormatPainter';
import { readLastHighlight } from '../utils/editorPreferences';
import { readLinkDraft, type LinkDraft } from '../utils/editorLink';
import { useSelectedMedia } from '../hooks/useSelectedMedia';
import { useToolbarMenus } from '../hooks/useToolbarMenus';
import { useToolbarSections } from '../hooks/useToolbarSections';
import { useRovingToolbar, useToolbarScroll } from '../hooks/useToolbarNavigation';
import { readTextFormat } from '../utils/textFormat';
import { type ShadeTarget } from '../utils/tableShading';
import { ImageEditModal } from './ImageEditModal';
import { Check, Search, Loader2, Move, MoreVertical } from 'lucide-react';
import { IMAGE_ACCEPT } from '../../../shared/utils/imageFormats';
import { ImageZoomModal } from '../../../shared/components/ImageZoomModal';
import { Capacitor } from '@capacitor/core';

export type { EditorCommand } from '../types/editorToolbar';

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  /** Texto discreto en el pie de la barra (p. ej. contador de palabras). */
  statusSlot?: React.ReactNode;
  onEditorReady?: (editor: Editor) => void;
  onImageError?: (message: string) => void;
  /** Clase de animación de la barra (va en un portal y no hereda la animación del editor). */
  toolbarMotionClass?: string;
  /**
   * PC: hueco bajo la barra de título donde se acopla la cinta, como en Word. Sin él (teléfono),
   * la barra va fija abajo, en la zona del pulgar.
   */
  toolbarHost?: HTMLElement | null;
  /** PC: hueco de la barra de estado inferior donde va el pie (avisos y contador). */
  statusHost?: HTMLElement | null;
  /**
   * Barra de título del documento. PC: va en la fila de pestañas, como en Word. Teléfono: es la
   * segunda fila de la barra de abajo (no hay cabecera arriba). A la izquierda (volver)…
   */
  ribbonLeading?: React.ReactNode;
  /** …en el centro (título y estado del guardado)… */
  ribbonCenter?: React.ReactNode;
  /** …y a la derecha (deshacer y rehacer; en el teléfono, también la vista). */
  ribbonTrailing?: React.ReactNode;
  /** Si existe, la barra muestra el micrófono para grabar una nota de voz. */
  onRecordVoice?: () => void;
  /** Apartado «Vista» de la barra (vista de hoja, modo enfoque…). */
  viewCommands?: EditorCommand[];
  /** Apartado «Archivo» de la barra (compartir, exportar, imprimir…). */
  fileCommands?: EditorCommand[];
  /** PC: «Archivo» abre una pantalla completa (como la de Word) en vez de una fila de la cinta. */
  onOpenBackstage?: () => void;
  /** PC: configuración de página del apunte (pestaña Disposición y número de página en Insertar). */
  pageLayout?: EditorPageLayout;
  onPageLayoutChange?: PageLayoutChange;
  /** Normas APA del apunte: si existe, la barra muestra el apartado «APA». */
  apa?: EditorApa;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  content,
  onChange,
  placeholder = 'Comienza a redactar tu apunte aquí…',
  statusSlot,
  onRecordVoice,
  onEditorReady,
  onImageError,
  toolbarMotionClass = '',
  toolbarHost = null,
  statusHost = null,
  ribbonLeading,
  ribbonCenter,
  ribbonTrailing,
  viewCommands = [],
  fileCommands = [],
  onOpenBackstage,
  pageLayout,
  onPageLayoutChange,
  apa,
}) => {
  const { isProcessingImage, insertImageFiles, cameraInputRef, galleryInputRef, openCamera, openGallery } = useNoteImageInsertion(onImageError);
  const { moving, setMoving, movingRef } = useMoveMode();
  const { notice, showNotice } = useEditorNotice();

  // La barra de formato (la usa el desplazamiento del cursor para saber dónde empieza)
  const toolbarRef = useRef<HTMLDivElement>(null);
  // Editor de fórmulas: nueva (sin pos) o la que se tocó en el texto (con su posición). Va antes de
  // useEditor porque la extensión de fórmulas abre este editor al tocar una fórmula
  const [formulaEdit, setFormulaEdit] = useState<FormulaEdit | null>(null);

  const editor = useNoteTiptapEditor({
    content,
    onChange,
    placeholder,
    onImageError,
    insertImageFiles,
    toolbarRef,
    movingRef,
    onMoveFinished: () => setMoving(null),
    showNotice,
    onEditFormula: setFormulaEdit,
  });

  useEffect(() => {
    if (editor && onEditorReady) onEditorReady(editor);
  }, [editor, onEditorReady]);

  const media = useSelectedMedia({ editor, insertImageFiles, startMove: setMoving, showNotice });
  const { selectedMedia, mediaKind, imageClip, setImageClip, zoomedImage, setZoomedImage, editingImage, setEditingImage, handleImageInsert, saveEditedImage, pasteImage } = media;
  useImageLongPress(editor, setImageClip, showNotice);

  // PC: la cinta va acoplada arriba (ver toolbarHost)
  const docked = toolbarHost !== null;
  const search = useEditorSearch(editor, docked);
  const { searchMode, openSearch } = search;
  const { navOpen, chromeBottom, toggleNav } = useNavigationPane(docked, toolbarHost);
  const { painterMarks, togglePainter } = useFormatPainter(editor);
  // PC: mostrar las marcas de párrafo (¶), solo a la vista
  const [showMarks, setShowMarks] = useState(false);
  const { contextMenu, contextMenuRef, openContextMenu, closeContextMenu } = useTextContextMenu(editor);
  const keyboardInset = useKeyboardInset();

  useCaretReveal(editor, toolbarRef);

  // Menús sobre la barra (tipo de bloque, resaltador, color de texto): uno abierto a la vez.
  const menus = useToolbarMenus(docked);
  const { openMenu, setOpenMenu, toggleMenu, menuRef, menuClass } = menus;
  // Del resaltador se recuerda el último color usado entre apuntes
  const [lastHighlight, setLastHighlight] = useState<HighlightColor>(readLastHighlight);
  // Sombreado de tabla: a qué se aplica (celda, fila o columna)
  const [shadeTarget, setShadeTarget] = useState<ShadeTarget>('cell');
  // Generador de referencias APA
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  // Calendario para insertar una fecha
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  // Enlace en edición: null = cuadro cerrado
  const [linkDraft, setLinkDraft] = useState<LinkDraft | null>(null);
  const scroll = useToolbarScroll();
  const roving = useRovingToolbar(menuRef);

  const sections = useToolbarSections({
    editor,
    docked,
    media,
    available: {
      disposicion: Boolean(pageLayout && onPageLayoutChange),
      apa: Boolean(apa),
      vista: viewCommands.length > 0,
      archivo: docked && fileCommands.length > 0,
    },
    onOpenBackstage,
    closeMenus: () => setOpenMenu(null),
    resetScroll: scroll.resetScroll,
  });
  const { activeSection } = sections;

  if (!editor) return null;

  const format = readTextFormat(editor);

  /** Abre el cuadro del enlace con lo que ya hay (si el cursor está en un enlace, para editarlo). */
  const openLinkDialog = () => {
    setOpenMenu(null);
    setLinkDraft(readLinkDraft(editor));
  };

  const toolbarContext: ToolbarContext = {
    editor,
    docked,
    format,
    menus,
    showNotice,
    lastHighlight,
    painterActive: painterMarks !== null,
    togglePainter,
    showMarks,
    toggleMarks: () => setShowMarks((on) => !on),
    openSearch,
    isProcessingImage,
    openCamera,
    openGallery,
    onRecordVoice,
    // En Android siempre visible: lee el portapapeles del teléfono (fotos copiadas aquí o en
    // otra app); en la web, solo cuando hay una foto copiada dentro del editor
    canPasteImage: Boolean(imageClip) || Capacitor.isNativePlatform(),
    pasteImage,
    openLinkDialog,
    openDatePicker: () => setIsDatePickerOpen(true),
    openFormula: () => setFormulaEdit({ latex: '', kind: 'inline' }),
    openReference: () => setIsReferenceOpen(true),
    apa,
    pageLayout,
    onPageLayoutChange,
    viewCommands,
    fileCommands,
    navOpen,
    toggleNav,
  };
  const liveNotices = (
    <>
      {notice && (
        <span className="mr-auto line-clamp-2 text-[var(--color-md-on-surface)]" role="status">
          {notice.text}
        </span>
      )}
      {isProcessingImage && (
        <span className="inline-flex items-center gap-1" role="status">
          <Loader2 className="h-3 w-3 animate-spin text-[var(--color-md-primary)]" aria-hidden="true" />
          Procesando imagen…
        </span>
      )}
    </>
  );
  const statusRow = (
    <>
      {liveNotices}
      {statusSlot}
    </>
  );

  // Pestañas de la cinta (PC) y selector de apartado (teléfono): se usan en la barra normal y en la de la foto
  const dockedTabsRow = docked ? <RibbonTabs sections={sections} search={search} leading={ribbonLeading} center={ribbonCenter} trailing={ribbonTrailing} /> : null;
  const phoneSectionPicker = <PhoneSectionPicker docked={docked} sections={sections} menus={menus} mediaKind={mediaKind} />;

  return (
    <div className="relative flex w-full flex-1 flex-col">
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleImageInsert} className="hidden" />
      <input ref={galleryInputRef} type="file" accept={IMAGE_ACCEPT} onChange={handleImageInsert} className="hidden" />

      <div
        onClick={(event) => {
          // Los controles de una nota de voz no deben llevar el cursor (ni el scroll) a otra parte
          if (event.target instanceof Element && event.target.closest('button, input, [data-node-view-wrapper]')) return;
          if (!editor.isFocused) editor.chain().focus().run();
        }}
        // Teléfono: menú del sistema (solo con la cinta acoplada se abre el propio)
        onContextMenu={docked ? openContextMenu : undefined}
        className={`flex w-full flex-1 cursor-text flex-col ${apa?.enabled ? 'note-apa' : ''} ${showMarks ? 'note-show-marks' : ''} ${painterMarks ? 'note-painter' : ''}`}
      >
        <EditorContent
          editor={editor}
          className="flex w-full flex-1 flex-col [&>.ProseMirror]:w-full [&>.ProseMirror]:flex-1"
        />
      </div>

      {/* Barra de formato inferior, en la zona del pulgar. Va en un portal a <body>: si un ancestro
          anima transform, un position:fixed dentro de él dejaría de anclarse a la pantalla. */}
      {createPortal(
      <div
        ref={toolbarRef}
        style={
          docked
            ? undefined
            : {
                paddingLeft: 'max(0.5rem, env(safe-area-inset-left, 0px))',
                paddingRight: 'max(0.5rem, env(safe-area-inset-right, 0px))',
                // Encima del teclado en el navegador del teléfono (ver keyboardInset)
                bottom: keyboardInset,
              }
        }
        className={
          docked
            ? 'relative border-b border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-4 pb-1 pt-1'
            : // Suave (ADR 021): cápsula flotante como la barra de navegación (con margen, porque
              // `bottom` va en línea para subir sobre el teclado)
              `fixed bottom-0 left-0 right-0 z-30 ${toolbarMotionClass} border-t border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)]/95 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur-xl sm:px-6 soft:mx-2 soft:mb-[max(0.5rem,env(safe-area-inset-bottom))] soft:rounded-3xl soft:border-t-0 soft:bg-[var(--color-md-card-bg)]/95 soft:pb-1.5 soft:pt-1.5 soft:shadow-[0_1px_2px_rgb(0_0_0/0.06),0_10px_30px_-8px_rgb(0_0_0/0.25)]`
        }
      >
        {moving ? (
          /* Modo «Mover»: el siguiente toque en el texto elige el sitio nuevo */
          <div role="status" className="m3-menu-enter mx-auto flex max-w-3xl items-center gap-2 py-0.5 lg:max-w-[1280px]">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
              <Move className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <p className="min-w-0 flex-1 text-xs font-semibold leading-snug text-[var(--color-md-on-surface)]">
              Toca en el texto dónde quieres poner {moving.kind === 'image' ? 'la imagen' : 'la nota de voz'}.
            </p>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setMoving(null)}
              className="hit-44 min-h-[38px] shrink-0 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]"
            >
              Cancelar
            </button>
          </div>
        ) : selectedMedia && mediaKind && activeSection === 'formato' ? (
          /* Apartado «Formato de imagen»: las acciones de la foto o nota de voz seleccionada */
          <>
          {dockedTabsRow}
          <MediaToolbar editor={editor} docked={docked} media={media} mediaKind={mediaKind} sectionPicker={phoneSectionPicker} showNotice={showNotice} />
          </>
        ) : (
        <>
        {/* Apartados, como las pestañas de Word en el teléfono */}
        {searchMode && <SearchPanel editor={editor} docked={docked} search={search} />}
        {dockedTabsRow}
        <FormatToolbar
          context={toolbarContext}
          sections={sections}
          scroll={scroll}
          roving={roving}
          sectionPicker={phoneSectionPicker}
          setLastHighlight={setLastHighlight}
          shadeTarget={shadeTarget}
          setShadeTarget={setShadeTarget}
        />
        </>
        )}

        {/* Teléfono: avisos sobre la fila del documento (en la PC van en la barra de estado) */}
        {!statusHost && (notice || isProcessingImage) && (
          <div className="mx-auto flex max-w-3xl items-center justify-end gap-2 px-1 pt-0.5 text-11px font-medium text-[var(--color-md-on-surface-variant)]">
            {liveNotices}
          </div>
        )}
        {/* Teléfono: la fila del documento (sin cabecera arriba, todo el alto queda para escribir) */}
        {!docked && (
          <div className="relative mx-auto flex max-w-3xl items-center gap-0.5 pt-0.5">
            {ribbonLeading}
            <div className="min-w-0 flex-1">{ribbonCenter}</div>
            {ribbonTrailing}
            <button
              type="button"
              data-menu-trigger="true"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu('more')}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'more'}
              aria-label="Más opciones: buscar, compartir y exportar"
              title="Más opciones"
              className={`hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors active:scale-95 ${
                openMenu === 'more'
                  ? 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]'
                  : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]'
              }`}
            >
              <MoreVertical className="h-5 w-5" aria-hidden="true" />
            </button>
            {openMenu === 'more' && (
              <div ref={menuRef} role="menu" aria-label="Más opciones del apunte" className={`${menuClass} right-0 max-h-[70dvh] w-64 overflow-y-auto p-1.5`}>
                {statusSlot && (
                  <p className="px-3 pb-1.5 pt-1 text-11px font-medium text-[var(--color-md-on-surface-variant)]">{statusSlot}</p>
                )}
                {(
                  [
                    { id: 'search', label: 'Buscar y reemplazar', icon: Search, run: () => openSearch('find'), isActive: searchMode !== null },
                    ...fileCommands,
                  ] as EditorCommand[]
                ).map((command, index) => {
                  const CommandIcon = command.icon;
                  const isFirstFile = index > 0 && command.id === fileCommands[0]?.id;
                  return (
                    <React.Fragment key={command.id}>
                      {isFirstFile && <div className="my-1 h-px bg-[var(--color-md-outline-variant)]" role="separator" />}
                      <button
                        type="button"
                        role={command.isActive === undefined ? 'menuitem' : 'menuitemcheckbox'}
                        aria-checked={command.isActive === undefined ? undefined : command.isActive}
                        disabled={command.disabled}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setOpenMenu(null);
                          command.run();
                        }}
                        className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container)] disabled:opacity-40"
                      >
                        <CommandIcon className="h-[18px] w-[18px] shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
                        <span className="flex-1">{fileCommands.some((item) => item.id === command.id) && command.id !== 'share' && command.id !== 'print' ? `Exportar a ${command.label}` : command.label}</span>
                        {command.isActive && <Check className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>,
      toolbarHost ?? document.body
      )}
      {docked && navOpen && <NavigationPane editor={editor} top={chromeBottom} onClose={toggleNav} />}
      {docked && contextMenu && (
        <TextContextMenu editor={editor} menu={contextMenu} menuRef={contextMenuRef} onClose={closeContextMenu} onSearch={() => openSearch('find')} showNotice={showNotice} />
      )}
      {statusHost && createPortal(<div className="flex min-w-0 flex-1 items-center gap-3">{statusRow}</div>, statusHost)}

      <EditorDialogs
        editor={editor}
        formulaEdit={formulaEdit}
        setFormulaEdit={setFormulaEdit}
        isReferenceOpen={isReferenceOpen}
        setIsReferenceOpen={setIsReferenceOpen}
        isDatePickerOpen={isDatePickerOpen}
        setIsDatePickerOpen={setIsDatePickerOpen}
        showNotice={showNotice}
      />
      <LinkDialog editor={editor} linkDraft={linkDraft} setLinkDraft={setLinkDraft} />

      {/* También en un portal: así queda por encima de la barra inferior (que vive en <body>) */}
      {editingImage &&
        typeof (editingImage.attrs as NoteImageAttrs).src === 'string' && (
          <ImageEditModal
            src={(editingImage.attrs as NoteImageAttrs).src}
            onCancel={() => setEditingImage(null)}
            onSave={saveEditedImage}
          />
        )}

      {zoomedImage &&
        createPortal(
          <ImageZoomModal src={zoomedImage.src} alt={zoomedImage.alt} onClose={() => setZoomedImage(null)} />,
          document.body
        )}
    </div>
  );
};
