import React from 'react';
import { Check } from 'lucide-react';
import { HIGHLIGHT_COLORS, type HighlightColor } from '../../extensions/NoteHighlight';
import { TEXT_COLORS } from '../../utils/editorToolbarOptions';

const SWATCH = 'hit-44 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95';
const CURRENT = 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--color-md-surface-container-high)]';
const PLAIN = 'ring-1 ring-black/10 dark:ring-white/15';

interface HighlightSwatchesProps {
  /** El color de donde está el cursor. */
  current: HighlightColor | null;
  /** El último usado: se marca suavemente. */
  last?: HighlightColor;
  /** Lo que hace, para el lector de pantalla: «Resaltar en amarillo». */
  verb: string;
  onChoose: (color: HighlightColor) => void;
}

/** Los tonos del resaltador (también los del sombreado de las tablas). */
export const HighlightSwatches: React.FC<HighlightSwatchesProps> = ({ current, last, verb, onChoose }) => (
  <div className="flex items-center gap-2">
    {HIGHLIGHT_COLORS.map((color) => (
      <button
        key={color.id}
        type="button"
        data-color={color.id}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onChoose(color.id)}
        aria-label={`${verb} en ${color.label.toLowerCase()}`}
        aria-pressed={current === color.id}
        title={color.label}
        className={`${SWATCH} note-hl-swatch ${current === color.id ? CURRENT : color.id === last ? 'ring-2 ring-[var(--color-md-outline)]' : PLAIN}`}
      >
        {current === color.id && <Check className="h-4 w-4 text-[var(--color-md-on-surface)]" aria-hidden="true" />}
      </button>
    ))}
  </div>
);

interface TextColorSwatchesProps {
  current: string | null;
  onChoose: (value: string) => void;
  className: string;
}

/** Los colores de la letra. */
export const TextColorSwatches: React.FC<TextColorSwatchesProps> = ({ current, onChoose, className }) => (
  <div className={className}>
    {TEXT_COLORS.map((color) => (
      <button
        key={color.id}
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => onChoose(color.value)}
        aria-label={`Texto en ${color.label.toLowerCase()}`}
        aria-pressed={current === color.value}
        title={color.label}
        style={{ backgroundColor: color.value }}
        className={`${SWATCH} ${current === color.value ? CURRENT : PLAIN}`}
      >
        {current === color.value && <Check className="h-4 w-4 text-white" aria-hidden="true" />}
      </button>
    ))}
  </div>
);
