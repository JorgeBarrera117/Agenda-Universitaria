import React, { useMemo, useRef, useState } from 'react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/atoms';
import { SegmentedControl } from '../../../shared/components/form/SegmentedControl';
import { FORMULA_TEMPLATE_GROUPS, latexError, renderLatex } from '../utils/mathRender';

export type FormulaKind = 'inline' | 'block';

interface FormulaModalProps {
  /** Al editar una fórmula existente: su LaTeX y si va en la línea o aparte. */
  initialLatex?: string;
  initialKind?: FormulaKind;
  /** Si existe, se muestra «Quitar fórmula». */
  onDelete?: () => void;
  onClose: () => void;
  onSave: (latex: string, kind: FormulaKind) => void;
}

/**
 * Editor de fórmulas en notación matemática (LaTeX). Las plantillas se ven ya dibujadas, así no hace
 * falta saber LaTeX: se tocan y se completan los valores. La vista previa avisa si algo está mal.
 */
export const FormulaModal: React.FC<FormulaModalProps> = ({ initialLatex = '', initialKind = 'inline', onDelete, onClose, onSave }) => {
  const [latex, setLatex] = useState(initialLatex);
  const [kind, setKind] = useState<FormulaKind>(initialKind);
  const [group, setGroup] = useState(FORMULA_TEMPLATE_GROUPS[0].label);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  const preview = useMemo(() => (latex.trim() ? renderLatex(latex, kind === 'block') : ''), [latex, kind]);
  const error = useMemo(() => latexError(latex), [latex]);
  const templates = FORMULA_TEMPLATE_GROUPS.find((item) => item.label === group)?.items ?? [];
  // Las plantillas se dibujan una sola vez (no cambian)
  const renderedTemplates = useMemo(
    () => new Map(FORMULA_TEMPLATE_GROUPS.flatMap((item) => item.items).map((template) => [template.latex, renderLatex(template.latex, false)])),
    []
  );

  /** Pone la plantilla donde está el cursor del campo (o al final). */
  const insertTemplate = (snippet: string) => {
    const field = fieldRef.current;
    const start = field?.selectionStart ?? latex.length;
    const end = field?.selectionEnd ?? latex.length;
    const spaced = latex && start > 0 && !/\s$/.test(latex.slice(0, start)) ? ` ${snippet}` : snippet;
    const next = `${latex.slice(0, start)}${spaced}${latex.slice(end)}`;
    setLatex(next);
    window.requestAnimationFrame(() => {
      field?.focus();
      const caret = start + spaced.length;
      field?.setSelectionRange(caret, caret);
    });
  };

  return (
    <Modal isOpen onClose={onClose} title={initialLatex ? 'Editar fórmula' : 'Insertar fórmula'} maxWidth="lg">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (latex.trim()) onSave(latex.trim(), kind);
        }}
        noValidate
        className="space-y-3"
      >
        <SegmentedControl
          value={kind}
          onChange={setKind}
          ariaLabel="Dónde va la fórmula"
          options={[
            { value: 'inline', label: 'En la línea' },
            { value: 'block', label: 'Centrada aparte' },
          ]}
        />

        {/* Vista previa: así quedará en el apunte */}
        <div
          className="flex min-h-[72px] items-center justify-center overflow-x-auto rounded-2xl bg-[var(--color-md-surface-container)] px-3 py-3 text-lg text-[var(--color-md-on-surface)]"
          aria-live="polite"
        >
          {preview ? (
            <span dangerouslySetInnerHTML={{ __html: preview }} />
          ) : (
            <span className="text-sm text-[var(--color-md-on-surface-variant)]">Toca una plantilla o escribe en LaTeX</span>
          )}
        </div>

        <label className="block text-xs font-bold text-[var(--color-md-on-surface-variant)]">
          Fórmula en LaTeX
          <textarea
            ref={fieldRef}
            value={latex}
            onChange={(event) => setLatex(event.target.value)}
            rows={2}
            autoFocus
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="\frac{a}{b} + \sqrt{x}"
            className="mt-1 w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-3 py-2 font-mono text-sm text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
          />
        </label>
        {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">Revisa la fórmula: {error}</p>}

        {/* Plantillas por grupo, dibujadas como se verán */}
        <div>
          <div role="tablist" aria-label="Plantillas" className="mb-2 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {FORMULA_TEMPLATE_GROUPS.map((item) => (
              <button
                key={item.label}
                type="button"
                role="tab"
                aria-selected={group === item.label}
                onClick={() => setGroup(item.label)}
                className={`h-8 shrink-0 rounded-full px-3 text-xs font-bold transition-colors ${
                  group === item.label
                    ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                    : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
            {templates.map((template) => (
              <button
                key={template.latex}
                type="button"
                onClick={() => insertTemplate(template.latex)}
                title={template.label}
                aria-label={`Insertar ${template.label.toLowerCase()}`}
                className="flex h-12 items-center justify-center overflow-hidden rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-1 text-[13px] text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container-high)] active:scale-95"
              >
                <span dangerouslySetInnerHTML={{ __html: renderedTemplates.get(template.latex) ?? '' }} />
              </button>
            ))}
          </div>
        </div>

        <ModalActions>
          {onDelete && (
            <Button type="button" variant="ghost" size="sm" onClick={onDelete}>
              Quitar fórmula
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" size="sm" disabled={!latex.trim()}>
            {initialLatex ? 'Guardar' : 'Insertar'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
};
