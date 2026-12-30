import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { keepEditorFocus, redoEdit, undoEdit } from '../features/notes/utils/editorHistory';
import type { Editor } from '@tiptap/react';
import { ArrowLeft, Pencil, FileDown, FileText, Redo2, Undo2 } from 'lucide-react';
import { RichTextEditor, type EditorCommand } from '../features/notes/components/RichTextEditor';
import { applyCardSurface, applyTheme } from '../shared/utils/theme';
import { sanitizeNoteHtml } from '../shared/utils/sanitizeHtml';
import type { MaterialColorTheme } from '../features/settings/types';
import { BACK_PRIORITY, useBackButton } from '../shared/hooks/useBackButton';
import { backButtonManager } from '../shared/services/backButtonManager';
import { shareFileBaseName } from '../shared/utils/sharePackage';
import { VoiceNotesSection, VoiceRecorderModal } from '../features/notes/components/VoiceNotes';
import { useNoteAudios } from '../features/notes/hooks/useNoteAudios';
import { insertBlockNodeInView } from '../features/notes/utils/editorInsert';
import { connectEditorPreferences } from '../features/notes/utils/editorPreferences';
import { compactPageSetup, PAPER_SIZES, resolvePageSetup } from '../features/notes/utils/pageSetup';
import type { NotePageSetup } from '../features/notes/types';
import { IMAGE_ACCEPT } from '../shared/utils/imageFormats';
import { compressImage } from '../features/notes/utils/imageCompression';
import { NoteReader } from './NoteReader';
import { blobToBase64 } from './blobBase64';
import { preloadAudios, receiveAudio, receiveAudioAdded } from './islandNoteAudios';
import { DEMO_NOTE, hasNativeBridge, listenToNative, postToNative, type IslandDocument, type IslandExportFormat, type IslandNote, type IslandReaderAction } from './bridge';
import { DocumentCanvas } from './DocumentView';
import { subjectAndTags } from './subjectAndTags';
import { useDocumentView } from './useDocumentView';
import { useSheetZoom, useWideEditor } from './useWideEditor';
import { WideBackButton, WideRuler, WideStatusBar, WideTitle, WideUndoRedo } from './WideChrome';

/** Tema de la app nativa en la isla: claro u oscuro, y su paleta si la web la conoce. */
function applyNativeTheme(dark: boolean, palette?: string): void {
  applyTheme(dark ? 'dark' : 'light', (palette ?? 'default') as MaterialColorTheme);
}

/** Pausa al escribir tras la que se guarda solo (como en NoteEditor). */
const SAVE_DELAY_MS = 700;

const PHONE_BAR_BUTTON =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-surface-container-high)] active:scale-95 disabled:opacity-40';

type SaveState = 'saved' | 'pending';

/**
 * Vista previa y editor de apuntes de la app nativa (ADR 024). Android guarda el documento
 * y edita el nombre, la materia y las etiquetas.
 */
export const IslandEditor: React.FC = () => {
  // Sin puente (probando en el navegador) se abre de una vez el apunte de ejemplo
  const [note, setNote] = useState<IslandNote | null>(() => (hasNativeBridge() ? null : DEMO_NOTE));
  const [title, setTitle] = useState(() => (hasNativeBridge() ? '' : DEMO_NOTE.title));
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [meta, setMeta] = useState('');
  const [course, setCourse] = useState('');
  const [palette, setPalette] = useState<MaterialColorTheme>('paper');
  const [apa, setApa] = useState(false);
  const [setup, setSetup] = useState<NotePageSetup>();
  const page = resolvePageSetup(setup, apa);
  // Tableta (ADR 042): el diseño de escritorio de la PWA, con la cinta arriba y la barra de estado
  const wide = useWideEditor();
  const view = useDocumentView(wide);
  const sheetZoom = useSheetZoom();
  const [toolbarHost, setToolbarHost] = useState<HTMLDivElement | null>(null);
  const [statusHost, setStatusHost] = useState<HTMLDivElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const exportInFlight = useRef(false);
  const exportCommand = useRef<(format: IslandExportFormat) => void>(() => {});
  const [isRecorderOpen, setIsRecorderOpen] = useState(false);
  const [addingPhoto, setAddingPhoto] = useState(false);
  const readerCamera = useRef<HTMLInputElement>(null);
  const readerGallery = useRef<HTMLInputElement>(null);
  const readerAction = useRef<(action: IslandReaderAction) => void>(() => {});
  // En la compilación de la isla es islandNoteAudios.ts (ADR 030): guarda en la app nativa
  const { audios, addAudio, renameAudio, removeAudio } = useNoteAudios(note?.id);
  const [, setRevision] = useState(0);
  const documentRef = useRef<IslandDocument>({ html: hasNativeBridge() ? '' : DEMO_NOTE.html });
  const timerRef = useRef<number | null>(null);
  // Al abrir, el editor normaliza el HTML y avisa de un «cambio» que nadie hizo: guardarlo pondría
  // fecha de hoy a un apunte solo leído. Hasta que el alumno interactúe, se conserva el HTML original.
  const userActedRef = useRef(false);

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
      postToNative({ type: 'save', ...documentRef.current });
      setSaveState('saved');
    }
  }, []);

  const close = useCallback(() => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = null;
    postToNative({ type: 'close', ...documentRef.current });
  }, []);

  // Mensajes de la app nativa: abrir un apunte, cambiar el título o el tema, y el botón Atrás
  useEffect(() => {
    const stop = listenToNative((message) => {
      switch (message.type) {
        case 'load':
          applyNativeTheme(message.note.dark, message.note.palette);
          setPalette((message.note.palette ?? 'paper') as MaterialColorTheme);
          const { html, docFormat, pageSetup } = message.note;
          documentRef.current = { html, docFormat, pageSetup };
          setApa(docFormat === 'apa');
          setSetup(pageSetup ?? undefined);
          userActedRef.current = false;
          setTitle(message.note.title);
          setMeta(message.note.meta ?? '');
          setCourse(message.note.course ?? '');
          preloadAudios(message.note.audioIds ?? []);
          connectEditorPreferences(message.note.preferences ?? {}, (key, value) => postToNative({ type: 'preference', key, value }));
          setNote(message.note);
          setSaveState('saved');
          break;
        case 'title':
          setTitle(message.title);
          break;
        case 'meta':
          setMeta(message.meta);
          setCourse(message.course);
          break;
        case 'audio':
          receiveAudio(message.id, message.audio);
          break;
        case 'audioAdded':
          receiveAudioAdded(message.requestId, message.audio, message.error);
          break;
        case 'theme':
          applyNativeTheme(message.dark, message.palette);
          setPalette((message.palette ?? 'paper') as MaterialColorTheme);
          break;
        case 'readerAction':
          readerAction.current(message.action);
          break;
        case 'exportCommand':
          exportCommand.current(message.format);
          break;
        case 'back':
          void backButtonManager.handleBackPress();
          break;
      }
    });
    applyCardSurface();
    if (hasNativeBridge()) postToNative({ type: 'ready' });
    else applyNativeTheme(DEMO_NOTE.dark, 'paper');
    return stop;
  }, []);

  // Lo que hace el estudiante (tocar, escribir, pegar, soltar) habilita contar los cambios
  useEffect(() => {
    const acted = () => {
      userActedRef.current = true;
    };
    const events = ['pointerdown', 'keydown', 'paste', 'drop'] as const;
    events.forEach((name) => document.addEventListener(name, acted, true));
    return () => events.forEach((name) => document.removeEventListener(name, acted, true));
  }, []);

  // Si el sistema pausa la app (cambiar de app, apagar la pantalla), se guarda lo pendiente
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [flush]);

  // Último nivel de la pila del botón Atrás: con nada abierto encima, cierra el editor
  useBackButton(() => close(), BACK_PRIORITY.SUBVIEW, note !== null);

  // Deshacer/rehacer se habilitan según el historial del editor
  useEffect(() => {
    if (!editor) return;
    const bump = () => setRevision((value) => value + 1);
    editor.on('transaction', bump);
    return () => {
      editor.off('transaction', bump);
    };
  }, [editor]);

  const queueSave = useCallback(() => {
    setSaveState('pending');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(flush, SAVE_DELAY_MS);
  }, [flush]);

  const handleChange = useCallback((html: string) => {
    if (!userActedRef.current) return;
    documentRef.current.html = html;
    queueSave();
  }, [queueSave]);

  const toggleApa = () => {
    setApa(!apa);
    documentRef.current.docFormat = apa ? null : 'apa';
    queueSave();
  };

  const changePageSetup = (change: Partial<NotePageSetup>) => {
    const next = compactPageSetup({ ...documentRef.current.pageSetup, ...change });
    setSetup(next);
    documentRef.current.pageSetup = next ?? null;
    queueSave();
  };

  // El lector y el editor usan el mismo panel de Android y los servicios de exportación de la web.
  const runFileCommand = async (id: IslandExportFormat) => {
    if (!editor || exportInFlight.current) return;
    if (id === 'agnote') {
      postToNative({ type: 'share', html: note?.readOnly ? documentRef.current.html : editor.getHTML() });
      return;
    }
    const name = title.trim() || 'Apunte';
    exportInFlight.current = true;
    setIsExporting(true);
    try {
      if (id === 'print') {
        const { buildPrintHtml } = await import('../features/notes/services/notePrintService');
        const options = { apa, pageSize: PAPER_SIZES[page.size].css, marginCm: page.marginCm, pageNumbers: page.pageNumbers };
        postToNative({ type: 'print', html: buildPrintHtml(name, editor.getHTML(), meta, options), jobName: name });
      } else {
        const { noteToDocxBlob, noteToMarkdown } = await import('../features/notes/services/noteExportService');
        const blob =
          id === 'docx'
            ? await noteToDocxBlob(name, editor.getJSON(), { apa, pageWidthCm: page.widthCm, pageHeightCm: page.heightCm, marginCm: page.marginCm, pageNumbers: page.pageNumbers })
            : new Blob([noteToMarkdown(name, editor.getHTML())], { type: 'text/markdown' });
        postToNative({ type: 'export', format: id, fileName: `${shareFileBaseName(name, 'Apunte')}.${id}`, base64: await blobToBase64(blob) });
      }
    } catch (err: unknown) {
      postToNative({ type: 'notice', text: err instanceof Error ? err.message : 'No se pudo preparar el archivo.' });
    } finally {
      exportInFlight.current = false;
      setIsExporting(false);
    }
  };
  // Los avisos de Android usan siempre la versión de este dibujo, con el apunte al día
  useEffect(() => {
    exportCommand.current = (format) => void runFileCommand(format);
  });

  const openExportMenu = () => {
    if (editor && !exportInFlight.current) postToNative({ type: 'showExportMenu' });
  };
  const fileCommands: EditorCommand[] = [
    { id: 'export', label: 'Exportar', icon: FileDown, run: openExportMenu, disabled: !editor || isExporting },
  ];

  // Notas de voz del apunte que no tienen reproductor en el texto (las de antes, o si se quitó del
  // texto sin borrarla): van en una sección arriba, como en NoteEditor de la web
  const embeddedAudioIds = new Set<string>();
  editor?.state.doc.descendants((node) => {
    if (node.type.name === 'voiceNote' && typeof node.attrs.audioId === 'string') embeddedAudioIds.add(node.attrs.audioId);
  });
  const looseAudios = audios.filter((audio) => !embeddedAudioIds.has(audio.id));
  const insertVoiceNote = (audio: { id: string; name: string }) => {
    const type = editor?.schema.nodes.voiceNote;
    if (editor && type) insertBlockNodeInView(editor.view, type.create({ audioId: audio.id, name: audio.name }));
  };

  // Palabras y caracteres, arriba del menú ⋮ (como en la web)
  const editorText = editor ? editor.getText().trim() : '';
  const words = editorText ? editorText.split(/\s+/).filter(Boolean).length : 0;
  const chars = editorText.replace(/\s+/g, ' ').length;

  // El apunte puede venir de otra persona (.agnote importado en la app nativa): se limpia con
  // DOMPurify antes de abrirlo, como hace la web al importar
  const safeHtml = useMemo(() => (note ? sanitizeNoteHtml(note.html) : ''), [note]);

  const appendInReader = (element: HTMLElement) => {
    const added = element.outerHTML;
    documentRef.current.html += added;
    editor?.commands.insertContentAt(editor.state.doc.content.size, added, { updateSelection: false });
    postToNative({ type: 'readerSave', ...documentRef.current });
  };

  const addReaderPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || addingPhoto) return;
    setAddingPhoto(true);
    try {
      const { blob, mimeType } = await compressImage(file);
      const image = document.createElement('img');
      image.src = `data:${mimeType};base64,${await blobToBase64(blob)}`;
      image.alt = 'Foto del apunte';
      appendInReader(image);
      postToNative({ type: 'notice', text: 'Foto añadida al apunte.' });
    } catch {
      postToNative({ type: 'notice', text: 'No se pudo añadir la foto.' });
    } finally {
      setAddingPhoto(false);
    }
  };

  useEffect(() => {
    readerAction.current = (action) => {
      if (!note?.readOnly) return;
      switch (action) {
        case 'camera':
          if (!addingPhoto) readerCamera.current?.click();
          break;
        case 'gallery':
          if (!addingPhoto) readerGallery.current?.click();
          break;
        case 'record':
          setIsRecorderOpen(true);
          break;
        case 'copy':
          if (editorText) postToNative({ type: 'copy', text: editorText });
          else postToNative({ type: 'notice', text: 'Este apunte no tiene texto para copiar.' });
          break;
      }
    };
  });

  const recorder = (
    <VoiceRecorderModal
      isOpen={isRecorderOpen}
      onClose={() => setIsRecorderOpen(false)}
      saveLabel="Poner en el apunte"
      onSave={async ({ blob, mimeType, durationMs, name }) => {
        const audio = await addAudio(blob, mimeType, durationMs, name);
        if (note?.readOnly) {
          const embed = document.createElement('div');
          embed.dataset.voiceNote = audio.id;
          embed.dataset.name = audio.name;
          appendInReader(embed);
        } else insertVoiceNote(audio);
      }}
    />
  );

  const onReaderReady = useCallback((instance: Editor) => {
    setEditor(instance);
    window.requestAnimationFrame(() => postToNative({ type: 'readerRendered' }));
  }, []);

  if (!note) {
    return <div className="min-h-[100dvh]" aria-busy="true" />;
  }

  if (note.readOnly) {
    return (
      <NoteReader
        info={note.readerInfo}
        title={title}
        apa={apa}
        exporting={isExporting}
        onExport={openExportMenu}
      >
        <input ref={readerCamera} type="file" accept="image/*" capture="environment" onChange={addReaderPhoto} className="hidden" />
        <input ref={readerGallery} type="file" accept={IMAGE_ACCEPT} onChange={addReaderPhoto} className="hidden" />
        <RichTextEditor content={safeHtml} onChange={handleChange} onEditorReady={onReaderReady} placeholder="" readOnly />
        <VoiceNotesSection audios={looseAudios} readOnly onRecord={() => setIsRecorderOpen(true)} onRename={renameAudio} onDelete={(audio) => removeAudio(audio.id)} />
        {recorder}
      </NoteReader>
    );
  }

  const statusText = saveState === 'pending' ? 'Guardando…' : 'Guardado';
  const wideMode = view.focus ? 'focus' : view.sheet ? 'sheet' : 'normal';
  const { subject, tags } = subjectAndTags(meta);
  const openDetails = () => postToNative({ type: 'details' });

  return (
    <div
      className={`relative flex min-h-[100dvh] w-full flex-1 flex-col text-[var(--color-md-on-surface)] ${
        wide && view.sheet ? 'bg-[var(--color-md-surface-container-high)]' : 'bg-[var(--color-md-surface)]'
      }`}
    >
      {/* Tableta: la cinta y la regla pegadas arriba en un solo bloque, como en Word */}
      {wide && (
        <div className="sticky top-0 z-40">
          <div ref={setToolbarHost} />
          {view.sheet && !view.focus && <WideRuler page={page} zoom={sheetZoom.shownZoom} whitePaper={view.whitePaper} />}
        </div>
      )}
      <DocumentCanvas
        sheet={view.sheet}
        whitePaper={view.whitePaper}
        page={page}
        palette={palette}
        wide={wide}
        userZoom={wide ? sheetZoom.userZoom : null}
        onZoom={sheetZoom.setShownZoom}
      >
        {!view.focus && (
        <VoiceNotesSection
          audios={looseAudios}
          title="Notas de voz fuera del texto"
          onRecord={() => setIsRecorderOpen(true)}
          onRename={renameAudio}
          onDelete={(audio) => removeAudio(audio.id)}
          onInsert={insertVoiceNote}
          className="mb-4 shrink-0"
        />
        )}
        <RichTextEditor
          key={note.id}
          content={safeHtml}
          onChange={handleChange}
          onEditorReady={setEditor}
          placeholder="Escribe tu apunte…"
          toolbarHost={wide ? toolbarHost : null}
          statusHost={wide ? statusHost : null}
          viewCommands={view.commands}
          pageLayout={{ size: page.size, margins: page.margins, pageNumbers: page.pageNumbers, apa }}
          onPageLayoutChange={changePageSetup}
          apa={{ enabled: apa, onToggle: toggleApa, cover: { title, course } }}
          fileCommands={fileCommands}
          onOpenBackstage={openExportMenu}
          onRecordVoice={hasNativeBridge() ? () => setIsRecorderOpen(true) : undefined}
          statusSlot={
            <span aria-live="off">
              {words} {words === 1 ? 'palabra' : 'palabras'} · {chars} {chars === 1 ? 'carácter' : 'caracteres'}
            </span>
          }
          ribbonLeading={
            wide ? (
              <WideBackButton onClick={close} />
            ) : (
            <button type="button" aria-label="Volver" className={PHONE_BAR_BUTTON} onClick={close}>
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            )
          }
          ribbonCenter={
            wide ? (
              <WideTitle title={title} status={statusText} onDetails={openDetails} />
            ) : (
            <button type="button" onClick={openDetails} className="block w-full min-w-0 px-1 text-left">
              <span className="flex min-w-0 items-center gap-1 text-sm font-semibold leading-tight">
                <span className="truncate">{title || 'Apunte sin título'}</span>
                <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </span>
              <span className="block truncate text-11px font-medium leading-tight text-[var(--color-md-on-surface-variant)]" aria-live="polite">
                {statusText}
              </span>
            </button>
            )
          }
          ribbonTrailing={
            wide ? (
              <WideUndoRedo editor={editor} />
            ) : (
            <div className="flex shrink-0 items-center">
              <button
                type="button"
                onMouseDown={keepEditorFocus} onClick={() => undoEdit(editor)}
                disabled={!editor?.can().undo()}
                title="Deshacer"
                aria-label="Deshacer"
                className={PHONE_BAR_BUTTON}
              >
                <Undo2 className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onMouseDown={keepEditorFocus} onClick={() => redoEdit(editor)}
                disabled={!editor?.can().redo()}
                title="Rehacer"
                aria-label="Rehacer"
                className={PHONE_BAR_BUTTON}
              >
                <Redo2 className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={view.toggleSheet}
                aria-pressed={view.sheet}
                aria-label="Cambiar vista de hoja"
                title="Cambiar vista de hoja"
                className={`${PHONE_BAR_BUTTON} ${view.sheet ? 'bg-[var(--color-md-secondary-container)]' : ''}`}
              >
                <FileText className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            )
          }
        />
      </DocumentCanvas>
      {/* Tableta: barra de estado como la de Word */}
      {wide && (
        <WideStatusBar
          statusHostRef={setStatusHost}
          subject={subject}
          tags={tags}
          onDetails={openDetails}
          mode={wideMode}
          onMode={(mode) => {
            view.setFocus(mode === 'focus');
            if (mode !== 'focus') view.setSheet(mode === 'sheet');
          }}
          zoom={sheetZoom}
        />
      )}
      {recorder}
    </div>
  );
};
