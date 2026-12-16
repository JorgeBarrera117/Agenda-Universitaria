import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { MathfieldElement } from 'mathlive';
import { Code2, Loader2, Check, Trash2, X } from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/atoms';
import { SegmentedControl } from '../../../shared/components/form/SegmentedControl';
import { FORMULA_TEMPLATE_GROUPS, latexError, renderLatex, type FormulaTemplate } from '../utils/mathRender';
import { ScrollRow } from '../../../shared/components/ScrollRow';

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

/** MathLive se descarga solo al abrir el editor de fórmulas, con sus fuentes empaquetadas (sin internet). */
let mathliveReady: Promise<void> | null = null;
function loadMathlive(): Promise<void> {
  mathliveReady ??= Promise.all([import('mathlive'), import('mathlive/fonts.css')]).then(([module]) => {
    // Las fuentes vienen del CSS empaquetado; sin sonidos de teclas
    module.MathfieldElement.fontsDirectory = null;
    module.MathfieldElement.soundsDirectory = null;
  });
  return mathliveReady;
}

/**
 * Editor de fórmulas en notación matemática. El campo es VISUAL (MathLive): la fórmula se ve dibujada
 * y se edita ahí mismo (tocar el numerador de una fracción o un exponente y escribir). En el teléfono
 * trae su propio teclado matemático. Las plantillas insertan casillas para rellenar. Por dentro se
 * guarda LaTeX, que también se puede ver y editar a mano («LaTeX»).
 */
export const FormulaModal: React.FC<FormulaModalProps> = ({ initialLatex = '', initialKind = 'inline', onDelete, onClose, onSave }) => {
  const [latex, setLatex] = useState(initialLatex);
  const [kind, setKind] = useState<FormulaKind>(initialKind);
  const [group, setGroup] = useState(FORMULA_TEMPLATE_GROUPS[0].label);
  const [ready, setReady] = useState(false);
  const [showLatex, setShowLatex] = useState(false);
  const fieldRef = useRef<MathfieldElement | null>(null);
  // Alto del teclado matemático de MathLive: la ventana se apoya encima y sus botones quedan a la vista
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const initialLatexRef = useRef(initialLatex);

  useEffect(() => {
    let alive = true;
    void loadMathlive().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Al montarse el campo visual: su valor inicial y escuchar lo que se escribe en él
  useEffect(() => {
    const field = fieldRef.current;
    if (!ready || !field) return;
    field.value = initialLatexRef.current;
    field.mathVirtualKeyboardPolicy = 'auto';
    const onInput = () => setLatex(field.value);
    field.addEventListener('input', onInput);
    window.requestAnimationFrame(() => field.focus());
    return () => field.removeEventListener('input', onInput);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const keyboard = window.mathVirtualKeyboard;
    const onGeometry = () => setKeyboardHeight(keyboard.visible ? Math.round(keyboard.boundingRect.height) : 0);
    keyboard.addEventListener('geometrychange', onGeometry);
    return () => {
      keyboard.removeEventListener('geometrychange', onGeometry);
      // Al cerrar el editor, el teclado matemático también se cierra
      keyboard.hide();
    };
  }, [ready]);

  const error = useMemo(() => (showLatex ? latexError(latex) : null), [latex, showLatex]);
  const templates = FORMULA_TEMPLATE_GROUPS.find((item) => item.label === group)?.items ?? [];
  const renderedTemplates = useMemo(
    () => new Map(FORMULA_TEMPLATE_GROUPS.flatMap((item) => item.items).map((template) => [template.latex, renderLatex(template.latex, false)])),
    []
  );

  /** Inserta la plantilla en el cursor del campo visual, con la primera casilla seleccionada. */
  const insertTemplate = (template: FormulaTemplate) => {
    const field = fieldRef.current;
    if (!field) {
      setLatex((prev) => `${prev}${prev && !/\s$/.test(prev) ? ' ' : ''}${template.latex}`);
      return;
    }
    field.insert(template.insert ?? template.latex, { selectionMode: 'placeholder', focus: true });
    setLatex(field.value);
  };

  /** Cambios escritos a mano en LaTeX: se reflejan en el campo visual. */
  const editLatex = (value: string) => {
    setLatex(value);
    if (fieldRef.current) fieldRef.current.value = value;
  };

  // Lo que se guarda: sin casillas vacías sueltas
  const finalLatex = latex.replace(/\\placeholder\{\}/g, '').trim();

  return (
    <Modal isOpen onClose={onClose} title={initialLatex ? 'Editar fórmula' : 'Insertar fórmula'} maxWidth="lg" bottomInset={keyboardHeight}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (finalLatex) onSave(finalLatex, kind);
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

        {/* Campo visual: la fórmula se ve y se edita dibujada */}
        <div className="rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] focus-within:border-[var(--color-md-primary)]">
          {ready ? (
            <math-field ref={fieldRef} aria-label="Fórmula" className="note-math-field" />
          ) : (
            <div className="flex min-h-[72px] items-center justify-center gap-2 text-sm text-[var(--color-md-on-surface-variant)]">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Preparando el editor de fórmulas…
            </div>
          )}
        </div>
        <p className="text-11px text-[var(--color-md-on-surface-variant)]">
          Toca una casilla para escribir números o letras. Usa ↵ o las flechas para pasar de una casilla a otra.
        </p>

        {/* Plantillas por grupo, dibujadas como se verán */}
        <div>
          <ScrollRow role="tablist" aria-label="Plantillas" className="mb-2 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {FORMULA_TEMPLATE_GROUPS.map((item) => (
              <button
                key={item.label}
                type="button"
                role="tab"
                aria-selected={group === item.label}
                onClick={() => setGroup(item.label)}
                className={`hit-44 h-8 shrink-0 rounded-full px-3 text-xs font-bold transition-colors ${
                  group === item.label
                    ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                    : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </ScrollRow>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
            {templates.map((template) => (
              <button
                key={template.latex}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => insertTemplate(template)}
                title={template.label}
                aria-label={`Insertar ${template.label.toLowerCase()}`}
                className="flex h-12 items-center justify-center overflow-hidden rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-1 text-[13px] text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-surface-container-high)] active:scale-95"
              >
                <span dangerouslySetInnerHTML={{ __html: renderedTemplates.get(template.latex) ?? '' }} />
              </button>
            ))}
          </div>
        </div>

        {/* LaTeX a mano (opcional, para quien lo conoce) */}
        <button
          type="button"
          onClick={() => setShowLatex((open) => !open)}
          aria-expanded={showLatex}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-primary)]/10"
        >
          <Code2 className="h-4 w-4" aria-hidden="true" />
          {showLatex ? 'Ocultar LaTeX' : 'Ver o escribir en LaTeX'}
        </button>
        {showLatex && (
          <>
            <textarea
              value={latex}
              onChange={(event) => editLatex(event.target.value)}
              rows={2}
              spellCheck={false}
              autoCapitalize="none"
              autoCorrect="off"
              aria-label="Fórmula en LaTeX"
              className="w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-3 py-2 font-mono text-sm text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]"
            />
            {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">Revisa la fórmula: {error}</p>}
          </>
        )}

        <ModalActions>
          {onDelete && (
            <Button icon={<Trash2 className="h-4 w-4" aria-hidden="true" />} type="button" variant="ghost" size="sm" onClick={onDelete}>
              Quitar fórmula
            </Button>
          )}
          <Button icon={<X className="h-4 w-4" aria-hidden="true" />} type="button" variant="outline" size="sm" onClick={onClose}>
            Cancelar
          </Button>
          <Button icon={<Check className="h-4 w-4" aria-hidden="true" />} type="submit" variant="primary" size="sm" disabled={!finalLatex}>
            {initialLatex ? 'Guardar' : 'Insertar'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
};
