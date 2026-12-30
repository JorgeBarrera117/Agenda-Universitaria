import React from 'react';
import type { Editor } from '@tiptap/react';
import { Minus, Plus } from 'lucide-react';
import type { ParagraphFormatValues } from '../../extensions/ParagraphFormat';

const FIELDS: { key: keyof ParagraphFormatValues; label: string; unit: 'cm' | 'pt'; step: number; max: number }[] = [
  { key: 'indentLeft', label: 'Sangría izquierda', unit: 'cm', step: 0.5, max: 10 },
  { key: 'indentRight', label: 'Sangría derecha', unit: 'cm', step: 0.5, max: 10 },
  { key: 'spaceBefore', label: 'Espacio antes', unit: 'pt', step: 6, max: 72 },
  { key: 'spaceAfter', label: 'Espacio después', unit: 'pt', step: 6, max: 72 },
];

/** Teléfono: sangría y espaciado con botones − y +, sin abrir el teclado de números. */
export const ParagraphSteppers: React.FC<{ editor: Editor }> = ({ editor }) => {
  const format = (editor.isActive('heading') ? editor.getAttributes('heading') : editor.getAttributes('paragraph')) as Partial<ParagraphFormatValues>;
  const button =
    'flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container-highest)] active:scale-95 disabled:opacity-40';
  return (
    <div className="space-y-1.5">
      {FIELDS.map(({ key, label, unit, step, max }) => {
        const value = format[key] ?? null;
        // El espaciado sin valor es el normal del apunte: bajar de 0 vuelve a él
        const isSpace = unit === 'pt';
        const change = (next: number | null) => editor.commands.setParagraphFormat({ [key]: next === 0 && !isSpace ? null : next });
        const shown = value === null ? (isSpace ? 'Normal' : `0 ${unit}`) : `${String(value).replace('.', ',')} ${unit}`;
        return (
          <div key={key} role="group" aria-label={label} className="flex items-center gap-1">
            <span className="min-w-0 flex-1 px-1 text-sm font-medium text-[var(--color-md-on-surface)]">{label}</span>
            <button
              type="button"
              aria-label={`Menos: ${label.toLowerCase()}`}
              disabled={value === null || (!isSpace && value <= 0)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => change(value === null || value <= 0 ? null : Math.max(0, value - step))}
              className={button}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="w-16 text-center text-sm font-bold tabular-nums text-[var(--color-md-on-surface)]" aria-live="polite">
              {shown}
            </span>
            <button
              type="button"
              aria-label={`Más: ${label.toLowerCase()}`}
              disabled={value !== null && value >= max}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => change(Math.min(max, (value ?? 0) + step))}
              className={button}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
