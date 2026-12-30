import type { ReactNode } from 'react';
import { keepEditorFocus, redoEdit, undoEdit } from '../features/notes/utils/editorHistory';
import type { Editor } from '@tiptap/react';
import { AlignLeft, ArrowLeft, BookOpen, FileText, Maximize2, Pencil, Redo2, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import type { ResolvedPage } from '../features/notes/utils/pageSetup';
import { ZOOM_STEPS, type useSheetZoom } from './useWideEditor';

/*
 * Editor de apuntes en tableta (ADR 042): con al menos 768 × 560 px, la isla toma el diseño de
 * escritorio de la PWA (NoteEditor.tsx): cinta acoplada arriba con el título, regla, hoja centrada y
 * barra de estado abajo con el contador, la materia, las etiquetas, las vistas y el zoom.
 * En el teléfono (también girado, que no llega a 560 px de alto) sigue la barra de abajo.
 */


const BAR_ICON_BUTTON =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)] disabled:opacity-40';

/** «Volver» a la izquierda de las pestañas de la cinta. */
export function WideBackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Volver"
      aria-label="Volver"
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-md-outline-variant)] bg-[var(--color-md-card-bg)] text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-surface-container-high)] active:scale-95"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/** Título del apunte y estado del guardado, en la fila de pestañas como en Word. */
export function WideTitle({ title, status, onDetails }: { title: string; status: string; onDetails: () => void }) {
  return (
    <div className="flex min-w-0 items-baseline justify-center gap-2">
      <h1 className="min-w-0 text-sm font-bold text-[var(--color-md-on-surface)]">
        <button
          type="button"
          onClick={onDetails}
          title="Cambiar nombre, materia y etiquetas"
          className="group inline-flex max-w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 transition-colors hover:bg-[var(--color-md-surface-container-high)]"
        >
          <span className="truncate">{title || 'Apunte sin título'}</span>
          <Pencil className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-on-surface-variant)] opacity-60 group-hover:opacity-100" aria-hidden="true" />
          <span className="sr-only">: cambiar nombre, materia y etiquetas</span>
        </button>
      </h1>
      {/* En tableta vertical el título necesita el espacio: el estado queda para el lector de pantalla */}
      <span className="sr-only shrink-0 text-11px text-[var(--color-md-on-surface-variant)] min-[1100px]:not-sr-only" aria-live="polite">
        {status}
      </span>
    </div>
  );
}

/** Deshacer y rehacer, a la derecha de la fila de pestañas. */
export function WideUndoRedo({ editor }: { editor: Editor | null }) {
  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        onMouseDown={keepEditorFocus} onClick={() => undoEdit(editor)}
        disabled={!editor?.can().undo()}
        aria-label="Deshacer"
        title="Deshacer"
        className={BAR_ICON_BUTTON}
      >
        <Undo2 className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onMouseDown={keepEditorFocus} onClick={() => redoEdit(editor)}
        disabled={!editor?.can().redo()}
        aria-label="Rehacer"
        title="Rehacer"
        className={BAR_ICON_BUTTON}
      >
        <Redo2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Regla en centímetros sobre la hoja, con los márgenes en el color del papel. */
export function WideRuler({ page, zoom, whitePaper }: { page: ResolvedPage; zoom: number; whitePaper: boolean }) {
  const writable = Math.floor(page.widthCm - page.marginCm * 2);
  return (
    <div aria-hidden="true" className="flex overflow-hidden border-b border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] px-6 py-0.5">
      <div className="relative mx-auto h-5 shrink-0" style={{ zoom, width: `${page.widthCm}cm` }}>
        <div
          className="absolute inset-y-0"
          style={{ left: `${page.marginCm}cm`, right: `${page.marginCm}cm`, backgroundColor: whitePaper ? '#ffffff' : 'var(--color-md-surface)' }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-1.5"
          style={{ backgroundImage: 'repeating-linear-gradient(to right, var(--color-md-outline) 0 1px, transparent 1px 0.25cm)' }}
        />
        {Array.from({ length: writable }, (_, index) => index + 1).map((cm) => (
          <span
            key={cm}
            className="absolute top-0 -translate-x-1/2 text-11px leading-none text-[var(--color-md-on-surface-variant)]"
            style={{ left: `${page.marginCm + cm}cm` }}
          >
            {cm}
          </span>
        ))}
      </div>
    </div>
  );
}

type ViewMode = 'normal' | 'sheet' | 'focus';

interface WideStatusBarProps {
  /** Hueco donde RichTextEditor pone el contador de palabras y sus avisos. */
  statusHostRef: (element: HTMLDivElement | null) => void;
  /** Materia (o «Personal») y etiquetas: se cambian en la ventana de datos de la app nativa. */
  subject: string;
  tags: string[];
  onDetails: () => void;
  mode: ViewMode;
  onMode: (mode: ViewMode) => void;
  zoom: ReturnType<typeof useSheetZoom>;
}

/** Barra de estado como la de Word: contador, materia y etiquetas; vistas y zoom a la derecha. */
export function WideStatusBar({ statusHostRef, subject, tags, onDetails, mode, onMode, zoom }: WideStatusBarProps) {
  const options: ReadonlyArray<{ id: ViewMode; label: string; icon: typeof AlignLeft }> = [
    { id: 'normal', label: 'Normal', icon: AlignLeft },
    { id: 'sheet', label: 'Hoja', icon: FileText },
    { id: 'focus', label: 'Enfoque', icon: Maximize2 },
  ];
  const shown = Math.round(zoom.shownZoom * 100);
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex h-9 items-center gap-3 border-t border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-4 text-11px font-medium text-[var(--color-md-on-surface-variant)]">
      <div ref={statusHostRef} className="flex shrink-0 items-center" />
      <button
        type="button"
        onClick={onDetails}
        title="Cambiar nombre, materia y etiquetas"
        aria-label={`Materia: ${subject}. Etiquetas: ${tags.length > 0 ? tags.join(', ') : 'ninguna'}. Cambiar`}
        className="flex min-w-0 flex-1 items-center gap-2 border-l border-[var(--color-md-outline-variant)] pl-3 text-left"
      >
        <Chip strong>
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
          <span className="truncate">{subject}</span>
        </Chip>
        <span className="flex min-w-0 items-center gap-1 overflow-hidden">
          {tags.map((tag) => (
            <Chip key={tag}>#{tag}</Chip>
          ))}
          <span className="shrink-0 px-1">{tags.length === 0 ? '#Añadir etiqueta' : '#etiqueta'}</span>
        </span>
      </button>
      <div role="radiogroup" aria-label="Vista del apunte" className="flex items-center gap-0.5">
        {options.map((option) => {
          const OptionIcon = option.icon;
          const selected = option.id === mode;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              title={option.id === 'focus' ? 'Modo enfoque: solo el título y el texto' : `Vista ${option.label.toLowerCase()}`}
              onClick={() => onMode(option.id)}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2 transition-colors duration-150 ${
                selected
                  ? 'bg-[var(--color-md-secondary-container)] font-bold text-[var(--color-md-on-secondary-container)]'
                  : 'hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)]'
              }`}
            >
              <OptionIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden min-[1000px]:inline">{option.label}</span>
            </button>
          );
        })}
      </div>
      {/* Zoom de la hoja (solo en la vista Hoja, donde hay páginas que escalar) */}
      {mode === 'sheet' && (
        <div className="flex items-center gap-0.5 border-l border-[var(--color-md-outline-variant)] pl-3" role="group" aria-label="Zoom de la hoja">
          <button
            type="button"
            onClick={() => zoom.step(-1)}
            disabled={zoom.shownZoom <= ZOOM_STEPS[0] + 0.001}
            aria-label="Alejar"
            title="Alejar"
            className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)] disabled:opacity-40"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => zoom.change(null)}
            title="Ajustar al ancho de la pantalla"
            aria-label={`Zoom ${shown} %. Ajustar al ancho`}
            className={`h-7 min-w-14 rounded-md px-1.5 tabular-nums transition-colors hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)] ${
              zoom.userZoom === null ? '' : 'font-bold text-[var(--color-md-on-surface)]'
            }`}
          >
            {shown} %
          </button>
          <button
            type="button"
            onClick={() => zoom.step(1)}
            disabled={zoom.shownZoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1] - 0.001}
            aria-label="Acercar"
            title="Acercar"
            className="flex h-7 w-7 items-center justify-center rounded-md transition-colors hover:bg-[var(--color-md-surface-container-high)] hover:text-[var(--color-md-on-surface)] disabled:opacity-40"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

function Chip({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <span
      className={`inline-flex min-w-0 shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        strong
          ? 'max-w-[260px] border border-[var(--color-md-outline-variant)] bg-[var(--color-md-card-bg)] text-[var(--color-md-on-surface)]'
          : 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]'
      }`}
    >
      {children}
    </span>
  );
}
