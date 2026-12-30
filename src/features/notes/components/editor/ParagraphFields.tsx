import React from 'react';
import type { Editor } from '@tiptap/react';
import type { ParagraphFormatValues } from '../../extensions/ParagraphFormat';

/** Disposición › Párrafo: sangría (cm) y espaciado (pt) del bloque donde está el cursor. En dos renglones, como las demás pestañas: con títulos aparte la cinta crecía y movía la hoja. */
export const ParagraphFields: React.FC<{ editor: Editor }> = ({ editor }) => {
  const blockFormat = (editor.isActive('heading') ? editor.getAttributes('heading') : editor.getAttributes('paragraph')) as Partial<ParagraphFormatValues>;
  const paragraphField = (key: keyof ParagraphFormatValues, label: string, unit: 'cm' | 'pt', step: number, max: number) => {
    const value = blockFormat[key];
    return (
      <label className="flex items-center gap-1.5 text-11px text-[var(--color-md-on-surface-variant)]">
        <span className="w-28 shrink-0 whitespace-nowrap">{label}</span>
        <input
          type="number"
          min={0}
          max={max}
          step={step}
          value={typeof value === 'number' ? value : ''}
          placeholder={unit === 'pt' ? 'Auto' : '0'}
          onChange={(event) => {
            const raw = event.target.value;
            const next = raw === '' ? null : Math.min(max, Math.max(0, Number(raw)));
            editor.commands.setParagraphFormat({ [key]: next });
          }}
          aria-label={`${label} (${unit})`}
          className="h-7 w-16 rounded-md border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] px-1.5 text-xs tabular-nums text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)] focus:ring-0"
        />
        <span className="w-4">{unit}</span>
      </label>
    );
  };
  return (
    <div className="flex items-start gap-4">
      <div className="flex flex-col gap-0.5">
        {paragraphField('indentLeft', 'Sangría izquierda', 'cm', 0.5, 10)}
        {paragraphField('indentRight', 'Sangría derecha', 'cm', 0.5, 10)}
      </div>
      <div className="flex flex-col gap-0.5">
        {paragraphField('spaceBefore', 'Espacio antes', 'pt', 6, 72)}
        {paragraphField('spaceAfter', 'Espacio después', 'pt', 6, 72)}
      </div>
    </div>
  );
};
