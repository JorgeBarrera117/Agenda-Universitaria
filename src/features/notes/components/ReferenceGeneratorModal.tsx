import React, { useMemo, useState } from 'react';
import { Quote, X } from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/atoms';
import { SegmentedControl } from '../../../shared/components/form/SegmentedControl';
import {
  REFERENCE_KIND_LABELS,
  buildCitation,
  buildReference,
  type ReferenceInput,
  type ReferenceKind,
  type ReferenceSegment,
} from '../utils/apaReferences';

interface ReferenceGeneratorModalProps {
  onClose: () => void;
  /** Inserta la referencia (y, si se pidió, la cita en el cursor). */
  onInsert: (reference: ReferenceSegment[], citation: string | null) => void;
}

const FIELD =
  'mt-1 h-11 w-full rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] px-3 text-sm font-medium text-[var(--color-md-on-surface)] outline-none focus:border-[var(--color-md-primary)]';
const LABEL = 'block text-xs font-bold text-[var(--color-md-on-surface-variant)]';

const SOURCE_LABEL: Record<ReferenceKind, string> = {
  book: 'Editorial',
  article: 'Revista',
  web: 'Sitio web',
};

const EMPTY: ReferenceInput = { kind: 'book', authors: '', year: '', title: '', source: '', edition: '', volume: '', issue: '', pages: '', link: '' };

/**
 * Generador de referencias APA 7: libro, artículo de revista o página web. Muestra la vista previa
 * con su cursiva y la inserta en «Referencias» (en orden alfabético), y opcionalmente la cita en el
 * texto donde está el cursor.
 */
export const ReferenceGeneratorModal: React.FC<ReferenceGeneratorModalProps> = ({ onClose, onInsert }) => {
  const [input, setInput] = useState<ReferenceInput>(EMPTY);
  const [withCitation, setWithCitation] = useState(true);
  const set = (field: keyof ReferenceInput) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setInput((prev) => ({ ...prev, [field]: event.target.value }));

  const reference = useMemo(() => buildReference(input), [input]);
  const citation = useMemo(() => buildCitation(input), [input]);
  const canInsert = input.title.trim().length > 0;

  return (
    <Modal isOpen onClose={onClose} title="Nueva referencia APA" maxWidth="md">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (canInsert) onInsert(reference, withCitation ? citation : null);
        }}
        noValidate
        className="space-y-3"
      >
        <SegmentedControl
          value={input.kind}
          onChange={(kind) => setInput((prev) => ({ ...prev, kind }))}
          ariaLabel="Tipo de fuente"
          options={(Object.keys(REFERENCE_KIND_LABELS) as ReferenceKind[]).map((kind) => ({ value: kind, label: REFERENCE_KIND_LABELS[kind] }))}
        />

        <label className={LABEL}>
          Autores (uno por línea: Apellido, Nombre)
          <textarea
            value={input.authors}
            onChange={set('authors')}
            rows={2}
            placeholder={'García Márquez, Gabriel\nOrganización Mundial de la Salud'}
            className={`${FIELD} h-auto py-2 leading-snug`}
          />
        </label>

        <div className="grid grid-cols-[7rem_1fr] gap-2">
          <label className={LABEL}>
            {input.kind === 'web' ? 'Fecha' : 'Año'}
            <input type="text" value={input.year} onChange={set('year')} placeholder={input.kind === 'web' ? '2024, 3 de mayo' : '2023'} className={FIELD} />
          </label>
          <label className={LABEL}>
            {input.kind === 'article' ? 'Título del artículo' : input.kind === 'web' ? 'Título de la página' : 'Título del libro'}
            <input type="text" value={input.title} onChange={set('title')} autoFocus className={FIELD} />
          </label>
        </div>

        <div className={input.kind === 'book' ? 'grid grid-cols-[1fr_6rem] gap-2' : ''}>
          <label className={LABEL}>
            {SOURCE_LABEL[input.kind]}
            <input type="text" value={input.source} onChange={set('source')} className={FIELD} />
          </label>
          {input.kind === 'book' && (
            <label className={LABEL}>
              Edición
              <input type="text" value={input.edition} onChange={set('edition')} placeholder="2.ª" className={FIELD} />
            </label>
          )}
        </div>

        {input.kind === 'article' && (
          <div className="grid grid-cols-3 gap-2">
            <label className={LABEL}>
              Volumen
              <input type="text" inputMode="numeric" value={input.volume} onChange={set('volume')} className={FIELD} />
            </label>
            <label className={LABEL}>
              Número
              <input type="text" inputMode="numeric" value={input.issue} onChange={set('issue')} className={FIELD} />
            </label>
            <label className={LABEL}>
              Páginas
              <input type="text" value={input.pages} onChange={set('pages')} placeholder="45–60" className={FIELD} />
            </label>
          </div>
        )}

        <label className={LABEL}>
          DOI o URL (opcional)
          <input type="text" inputMode="url" autoCapitalize="none" spellCheck={false} value={input.link} onChange={set('link')} placeholder="https://doi.org/…" className={FIELD} />
        </label>

        {/* Vista previa con sangría francesa y cursiva, como quedará en el apunte */}
        <div className="rounded-2xl bg-[var(--color-md-surface-container)] p-3">
          <p className="mb-1 text-11px font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">Vista previa</p>
          <p className="apa-ref text-sm leading-relaxed text-[var(--color-md-on-surface)]">
            {canInsert ? reference.map((segment, index) => (segment.italic ? <em key={index}>{segment.text}</em> : <span key={index}>{segment.text}</span>)) : 'Escribe al menos el título.'}
          </p>
          {canInsert && <p className="mt-2 text-xs text-[var(--color-md-on-surface-variant)]">Cita en el texto: {citation}</p>}
        </div>

        <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-[var(--color-md-on-surface)]">
          <input type="checkbox" checked={withCitation} onChange={(event) => setWithCitation(event.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--color-md-primary)]" />
          Escribir también la cita{canInsert ? ` ${citation}` : ''} donde está el cursor
        </label>

        <ModalActions>
          <Button icon={<X className="h-4 w-4" aria-hidden="true" />} type="button" variant="outline" size="sm" onClick={onClose}>
            Cancelar
          </Button>
          <Button icon={<Quote className="h-4 w-4" aria-hidden="true" />} type="submit" variant="primary" size="sm" disabled={!canInsert}>
            Insertar
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
};
