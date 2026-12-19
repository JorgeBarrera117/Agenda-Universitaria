import React, { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { EditorContent, Editor } from '@tiptap/react';
import type { BlockType, EditorApa, EditorCommand, EditorPageLayout, FormulaEdit, PageLayoutChange } from '../types/editorToolbar';
import { BLOCK_TYPES, STYLE_PREVIEW_CLASS } from '../utils/editorToolbarOptions';
import { ColorMenus } from './editor/ColorMenus';
import { EditorDialogs } from './editor/EditorDialogs';
import { InsertMenus } from './editor/InsertMenus';
import { LinkDialog } from './editor/LinkDialog';
import { MediaToolbar } from './editor/MediaToolbar';
import { NavigationPane } from './editor/NavigationPane';
import { PageMenus } from './editor/PageMenus';
import { ParagraphFields } from './editor/ParagraphFields';
import { SearchPanel } from './editor/SearchPanel';
import { TextContextMenu } from './editor/TextContextMenu';
import { TextMenus } from './editor/TextMenus';
import { ToolbarButton } from './editor/ToolbarButton';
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
import { buildToolbarGroups } from '../utils/toolbarGroups';
import { readTextFormat, setBlockType } from '../utils/textFormat';
import { type ShadeTarget } from '../utils/tableShading';
import { ImageEditModal } from './ImageEditModal';
import {
  Check,
  Search,
  Camera,
  Plus,
  Image as ImageIcon,
  Mic,
  Loader2,
  ChevronDown,
  Move,
  MoreVertical,
} from 'lucide-react';
import { IMAGE_ACCEPT } from '../../../shared/utils/imageFormats';
import { ImageZoomModal } from '../../../shared/components/ImageZoomModal';
import { Capacitor } from '@capacitor/core';
import { ScrollArrow } from '../../../shared/components/ScrollRow';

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
  const { searchMode, openSearch, closeSearch } = search;
  const { navOpen, chromeBottom, toggleNav } = useNavigationPane(docked, toolbarHost);
  const { painterMarks, togglePainter } = useFormatPainter(editor);
  // PC: mostrar las marcas de párrafo (¶), solo a la vista
  const [showMarks, setShowMarks] = useState(false);
  const { contextMenu, contextMenuRef, openContextMenu, closeContextMenu } = useTextContextMenu(editor);
  const keyboardInset = useKeyboardInset();

  useCaretReveal(editor, toolbarRef);

  // Menús sobre la barra (tipo de bloque, resaltador, color de texto): uno abierto a la vez.
  const menus = useToolbarMenus(docked);
  const { openMenu, setOpenMenu, toggleMenu, openAnchoredMenu, menuRef, menuClass, setComboAnchor } = menus;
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
  const { setFormatScroller, formatOverflow, scrollFormat, resetScroll } = useToolbarScroll();
  const { formatToolbarRef, handleToolbarKeyDown, handleToolbarFocus } = useRovingToolbar(menuRef);

  const { visibleSections, activeSection, activeSectionLabel, mediaSelected, chooseSection, handleTabKeyDown } = useToolbarSections({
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
    resetScroll,
  });

  if (!editor) return null;

  const format = readTextFormat(editor);
  const { currentBlock, currentBlockInfo, activeFont, activeSize } = format;

  const chooseBlock = (block: BlockType) => {
    setOpenMenu(null);
    setBlockType(editor, currentBlock, block);
  };

  /** Abre el cuadro del enlace con lo que ya hay (si el cursor está en un enlace, para editarlo). */
  const openLinkDialog = () => {
    setOpenMenu(null);
    setLinkDraft(readLinkDraft(editor));
  };

  const toolbarGroups = buildToolbarGroups(activeSection, {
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
  });
  const labeledSection = activeSection === 'vista' || activeSection === 'archivo' || activeSection === 'apa' || (!docked && activeSection === 'disposicion');
  /** PC: la fuente y el tamaño se ven como cuadros desplegables con el valor actual. */
  const renderCombo = (id: 'font' | 'size', run: () => void) => {
    const open = openMenu === id;
    return (
      <button
        key={id}
        type="button"
        data-menu-trigger="true"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(event) => {
          const toolbar = formatToolbarRef.current?.getBoundingClientRect();
          setComboAnchor(toolbar ? event.currentTarget.getBoundingClientRect().left - toolbar.left : null);
          run();
        }}
        aria-label={id === 'font' ? `Fuente: ${activeFont.label}` : `Tamaño de letra: ${activeSize.label} (${activeSize.px})`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={id === 'font' ? 'Fuente' : 'Tamaño de letra'}
        className={`hit-44 flex h-7 shrink-0 items-center justify-between gap-1 rounded-md border px-2 text-xs transition-colors duration-150 ${
          id === 'font' ? 'w-24 min-[1100px]:w-36' : 'w-14'
        } ${
          open
            ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
        }`}
      >
        <span className="truncate" style={id === 'font' ? { fontFamily: activeFont.value ?? undefined } : undefined}>
          {id === 'font' ? activeFont.label : activeSize.px}
        </span>
        <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
    );
  };
  /** PC: nombre del grupo bajo sus botones, como en la cinta de Word. */
  const groupCaption = (label: string) =>
    docked ? (
      <span className="mt-0.5 whitespace-nowrap text-11px leading-none text-[var(--color-md-on-surface-variant)]" aria-hidden="true">
        {label}
      </span>
    ) : null;
  // PC: «Buscar» al final de la fila de pestañas
  const searchButton = docked ? (
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (searchMode ? closeSearch() : openSearch('find'))}
        aria-expanded={searchMode !== null}
        title="Buscar y reemplazar (Ctrl+F / Ctrl+H)"
        aria-label="Buscar y reemplazar"
        className={`hit-44 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-bold transition-colors min-[1100px]:px-3 ${
          searchMode
            ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
            : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
        }`}
      >
        <Search className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden min-[1100px]:inline">Buscar</span>
      </button>
  ) : null;
  // PC: galería de Estilos (grupo de Inicio, entre Párrafo y Edición)
  const stylesGallery = (
    <>
    {/* Tableta vertical: el estilo actual y su menú */}
    <button
      type="button"
      data-menu-trigger="true"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => openAnchoredMenu('block', 'Tipo de bloque')}
      aria-label={`Tipo de bloque: ${currentBlockInfo.label}`}
      aria-haspopup="menu"
      aria-expanded={openMenu === 'block'}
      className={`flex h-[58px] w-20 flex-col items-center justify-center gap-0.5 rounded-md border px-1 min-[1100px]:hidden ${
        openMenu === 'block'
          ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
          : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
      }`}
    >
      <span className={`leading-none ${STYLE_PREVIEW_CLASS[currentBlock]}`} aria-hidden="true">
        Aa
      </span>
      <span className="flex items-center gap-0.5 text-11px leading-none">
        {currentBlockInfo.short}
        <ChevronDown className="h-3 w-3" aria-hidden="true" />
      </span>
    </button>
    <div className="hidden items-stretch gap-1 min-[1100px]:flex">
      {BLOCK_TYPES.map((block) => {
        const isCurrent = block.id === currentBlock;
        return (
          <button
            key={block.id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => chooseBlock(block.id)}
            aria-pressed={isCurrent}
            title={block.label}
            className={`flex h-[58px] w-14 flex-col items-center justify-center gap-0.5 rounded-md border px-1 transition-colors duration-150 ${
              isCurrent
                ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
            }`}
          >
            <span className={`leading-none ${STYLE_PREVIEW_CLASS[block.id]}`} aria-hidden="true">
              Aa
            </span>
            <span className="w-full truncate text-center text-11px leading-none">{block.short}</span>
          </button>
        );
      })}
    </div>
    </>
  );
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
  const dockedTabsRow = docked ? (
          <div className="flex items-center gap-2 pb-1">
            {ribbonLeading}
            <div role="tablist" aria-label="Apartados de herramientas" className="flex shrink-0 items-center gap-0.5">
              {visibleSections.map((item, index) => {
                const selected = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => chooseSection(item.id)}
                    className={`hit-44 h-7 shrink-0 rounded-full px-3 text-xs font-bold transition-colors duration-150 ${
                      selected
                        ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                        : item.id === 'formato'
                          ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] ring-1 ring-[var(--color-md-primary)]/40 hover:brightness-95'
                          : item.id === 'tabla'
                          ? 'text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]'
                          : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <div className="min-w-0 flex-1 px-3">{ribbonCenter}</div>
            {ribbonTrailing}
            {searchButton}
          </div>
  ) : null;
  const phoneSectionPicker = (
    <>
          {/* Teléfono: el apartado (Inicio, Insertar, APA, Tabla) en un selector en vez de una fila de pestañas */}
          {!docked && (
            <button
              type="button"
              data-menu-trigger="true"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleMenu('section')}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'section'}
              aria-label={`Apartado: ${activeSectionLabel}. Cambiar de apartado`}
              title="Cambiar de apartado"
              className="flex h-[38px] shrink-0 items-center gap-0.5 rounded-full bg-[var(--color-md-primary)] pl-3 pr-2 text-xs font-bold text-[var(--color-md-on-primary)] transition-transform duration-150 active:scale-95"
            >
              {activeSectionLabel}
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${openMenu === 'section' ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
          )}
          {/* Teléfono: con una foto seleccionada, un atajo resaltado a «Formato de imagen» (no se abre solo) */}
          {!docked && mediaSelected && activeSection !== 'formato' && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => chooseSection('formato')}
              className="flex h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-primary-container)] px-3 text-xs font-bold text-[var(--color-md-on-primary-container)] ring-1 ring-[var(--color-md-primary)]/40 transition-transform duration-150 active:scale-95"
            >
              {mediaKind === 'voiceNote' ? <Mic className="h-3.5 w-3.5" aria-hidden="true" /> : <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />}
              {mediaKind === 'voiceNote' ? 'Nota de voz' : 'Imagen'}
            </button>
          )}
          {openMenu === 'section' && (
            <div ref={menuRef} role="menu" aria-label="Apartados de herramientas" className={`${menuClass} left-0 w-52 p-1.5`}>
              {visibleSections.map((item) => {
                const selected = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => chooseSection(item.id)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-sm transition-colors ${
                      selected
                        ? 'bg-[var(--color-md-secondary-container)] font-bold text-[var(--color-md-on-secondary-container)]'
                        : item.id === 'formato'
                          ? 'bg-[var(--color-md-primary-container)] font-bold text-[var(--color-md-on-primary-container)]'
                          : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container)]'
                    }`}
                  >
                    {item.label}
                    {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
    </>
  );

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
        <div
          ref={formatToolbarRef}
          role="toolbar"
          aria-orientation="horizontal"
          onKeyDown={handleToolbarKeyDown}
          onFocus={handleToolbarFocus}
          aria-label={`Herramientas: ${visibleSections.find((item) => item.id === activeSection)?.label ?? ''}`} className={docked ? 'relative flex items-center gap-2 py-0.5' : 'relative mx-auto flex max-w-3xl items-center gap-2 py-0.5 lg:max-w-[1280px]'}>
          <TextMenus editor={editor} menus={menus} format={format} chooseBlock={chooseBlock} />
          <InsertMenus editor={editor} menus={menus} isProcessingImage={isProcessingImage} openCamera={openCamera} openGallery={openGallery} onRecordVoice={onRecordVoice} />
          <PageMenus editor={editor} menus={menus} pageLayout={pageLayout} onPageLayoutChange={onPageLayoutChange} />
          <ColorMenus editor={editor} menus={menus} format={format} lastHighlight={lastHighlight} setLastHighlight={setLastHighlight} shadeTarget={shadeTarget} setShadeTarget={setShadeTarget} />
          {phoneSectionPicker}
          {/* Formato: se desplaza de lado si no cabe; los degradados avisan que hay más botones */}
          <div className="relative min-w-0 flex-1">
            <div
              ref={setFormatScroller}
              className={`flex items-center overflow-x-auto ${docked ? 'gap-0.5 min-[1100px]:gap-1' : 'gap-1.5'} [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
            >
              {/* Tipo de bloque (solo en Inicio): muestra el actual (Texto, Título 1…) y abre el menú */}
              {!docked && activeSection === 'inicio' && (
              <>
              <div className={docked ? 'flex shrink-0 flex-col items-center' : 'contents'}>
              <button
                type="button"
                data-menu-trigger="true"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggleMenu('block')}
                aria-label={`Tipo de bloque: ${currentBlockInfo.label}`}
                aria-haspopup="menu"
                aria-expanded={openMenu === 'block'}
                title="Tipo de bloque"
                className={`flex h-[38px] shrink-0 items-center gap-1 rounded-xl pl-2 pr-1.5 text-xs font-bold transition-all duration-150 ease-out active:scale-95 ${
                  openMenu === 'block'
                    ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                    : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)]'
                }`}
              >
                <currentBlockInfo.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">{currentBlockInfo.short}</span>
                <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${openMenu === 'block' ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {groupCaption('Estilos')}
              </div>
              <span className={`mx-0.5 w-px shrink-0 bg-[var(--color-md-outline-variant)] ${docked ? 'h-10' : 'h-6'}`} aria-hidden="true" />
              </>
              )}
              {toolbarGroups.map((group, index) => (
                <React.Fragment key={group.label}>
                  {index > 0 && <span className={`mx-0.5 w-px shrink-0 bg-[var(--color-md-outline-variant)] ${docked ? (group.rows || group.gallery || group.paragraphFields ? 'h-[72px]' : 'h-10') : 'h-6'}`} aria-hidden="true" />}
                  <div role="group" aria-label={group.label} className={docked ? 'flex shrink-0 flex-col items-center' : 'flex shrink-0 items-center gap-1.5'}>
                    {group.gallery ? (
                      stylesGallery
                    ) : group.paragraphFields ? (
                      <ParagraphFields editor={editor} />
                    ) : group.rows ? (
                      <div className="flex flex-col gap-0.5">
                        {group.rows.map((row, rowIndex) => (
                          <div key={rowIndex} className="flex items-center gap-0.5">
                            {row.map(({ id, run, ...action }) =>
                              id === 'font' || id === 'size' ? renderCombo(id, run) : <ToolbarButton key={id} {...action} onClick={run} compact />
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                    <div className={docked ? 'flex items-center gap-0.5' : 'contents'}>
                      {group.actions.map(({ id, run, ...action }) =>
                        docked && (id === 'font' || id === 'size') ? (
                          renderCombo(id, run)
                        ) : (
                          <ToolbarButton key={id} {...action} onClick={run} showLabel={labeledSection} />
                        )
                      )}
                    </div>
                    )}
                    {(docked || !labeledSection) && groupCaption(group.label)}
                  </div>
                </React.Fragment>
              ))}
            </div>
            {formatOverflow.left && (
              <span
                className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-[var(--color-md-surface-container)] to-transparent"
                aria-hidden="true"
              />
            )}
            {formatOverflow.right && (
              <span
                className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[var(--color-md-surface-container)] to-transparent"
                aria-hidden="true"
              />
            )}
            {/* Flechas para recorrer la barra con el ratón (como las filas que se deslizan de lado) */}
            {formatOverflow.left && <ScrollArrow direction="left" onClick={() => scrollFormat(-1)} />}
            {formatOverflow.right && <ScrollArrow direction="right" onClick={() => scrollFormat(1)} />}
          </div>

          {/* Fotos y voz: a la vista en un contenedor tonal M3. En Insertar no se repiten (ya están ahí,
              con los mismos nombres). En el teléfono solo en Inicio y como un único botón «+», para que
              la fila de formato tenga sitio (los tres botones ocupaban un tercio del ancho) */}
          {activeSection !== 'insertar' && !docked && (
            <>
              {activeSection === 'inicio' && (
                <div className="shrink-0 rounded-2xl bg-[var(--color-md-secondary-container)] p-0.5 sm:hidden">
                  <ToolbarButton tonal menuTrigger isActive={openMenu === 'media'} label="Añadir foto o nota de voz" icon={Plus} onClick={() => toggleMenu('media')} />
                </div>
              )}
              <div className={docked ? 'flex shrink-0 flex-col items-center' : 'contents'}>
              <div role="group" aria-label="Fotos y voz" className="hidden shrink-0 items-center gap-0.5 rounded-2xl bg-[var(--color-md-secondary-container)] p-0.5 sm:flex">
                <ToolbarButton tonal label="Foto con la cámara" icon={Camera} onClick={openCamera} disabled={isProcessingImage} />
                <ToolbarButton tonal label="Imagen de la galería" icon={ImageIcon} onClick={openGallery} disabled={isProcessingImage} />
                {onRecordVoice && <ToolbarButton tonal label="Nota de voz" icon={Mic} onClick={onRecordVoice} />}
              </div>
              {groupCaption('Fotos y voz')}
              </div>
            </>
          )}
        </div>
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
