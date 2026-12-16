import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/atoms';
import { FormField } from '../../../shared/components/form/FormField';
import { formInputClass } from '../../../shared/components/form/formStyles';
import { M3Select, type M3SelectOption } from '../../../shared/components/M3Select';

export interface NoteDetails {
  title: string;
  subjectChoice: string;
  tags: string[];
}

interface NoteDetailsModalProps {
  isOpen: boolean;
  /**
   * 'new': antes de empezar un apunte (nombre, materia y etiquetas).
   * 'edit': cambiar los tres mientras se escribe (desde el título de la barra).
   * 'rename': solo el nombre, desde el menú ⋮ de la lista, sin abrir el apunte.
   */
  mode: 'new' | 'edit' | 'rename';
  initial: NoteDetails;
  /** Materias para elegir (no hace falta en 'rename'). */
  subjectOptions?: M3SelectOption[];
  onConfirm: (details: NoteDetails) => void;
  onClose: () => void;
}

const TITLES = { new: 'Nuevo apunte', edit: 'Nombre, materia y etiquetas', rename: 'Cambiar nombre' } as const;
const CONFIRM = { new: 'Empezar a escribir', edit: 'Guardar', rename: 'Cambiar nombre' } as const;

/** Igual que en el editor: sin «#», sin espacios extremos y en minúsculas. */
function normalizeTag(raw: string): string {
  return raw.replace(/^#+/, '').trim().toLowerCase();
}

/**
 * Datos del apunte fuera de la hoja: así la hoja queda solo para escribir. Se abre al crear un
 * apunte en la PC, desde el título de la barra del editor y, para el nombre, desde el menú ⋮.
 */
export const NoteDetailsModal: React.FC<NoteDetailsModalProps> = ({ isOpen, mode, initial, subjectOptions = [], onConfirm, onClose }) => (
  <Modal isOpen={isOpen} onClose={onClose} title={TITLES[mode]} maxWidth="md">
    {/* El formulario se monta de nuevo en cada apertura: parte de los datos actuales */}
    {isOpen && <NoteDetailsForm mode={mode} initial={initial} subjectOptions={subjectOptions} onConfirm={onConfirm} onClose={onClose} />}
  </Modal>
);

const NoteDetailsForm: React.FC<Omit<NoteDetailsModalProps, 'isOpen'>> = ({ mode, initial, subjectOptions = [], onConfirm, onClose }) => {
  const [title, setTitle] = useState(initial.title);
  const [subjectChoice, setSubjectChoice] = useState(initial.subjectChoice);
  const [tags, setTags] = useState<string[]>(initial.tags);
  const [tagDraft, setTagDraft] = useState('');

  const commitTags = (raw: string): string[] => {
    const added = raw.split(/[,\s]+/).map(normalizeTag).filter(Boolean);
    const next = [...tags, ...added.filter((tag, index) => !tags.includes(tag) && added.indexOf(tag) === index)];
    setTags(next);
    setTagDraft('');
    return next;
  };

  const confirm = () => {
    const finalTags = tagDraft.trim() ? commitTags(tagDraft) : tags;
    onConfirm({ title: title.replace(/\s+/g, ' ').trim(), subjectChoice, tags: finalTags });
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        confirm();
      }}
      className="space-y-4"
    >
      <FormField htmlFor="note-details-title" label="Nombre del apunte" hint={mode === 'new' ? 'Puedes dejarlo vacío: se usará la primera línea.' : undefined}>
        <input
          id="note-details-title"
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ej.: Derivadas parciales"
          autoFocus
          maxLength={160}
          enterKeyHint="done"
          className={formInputClass}
        />
      </FormField>

      {mode !== 'rename' && (
        <>
          <FormField htmlFor="note-details-subject" label="Materia">
            <M3Select value={subjectChoice} onChange={setSubjectChoice} options={subjectOptions} placeholder="Materia o personal" />
          </FormField>

          <FormField htmlFor="note-details-tags" label="Etiquetas" hint="Escribe y pulsa Enter o coma para añadir.">
            <div className="flex flex-wrap items-center gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-0.5 rounded-full bg-[var(--color-md-secondary-container)] py-0.5 pl-2.5 pr-1 text-xs font-semibold text-[var(--color-md-on-secondary-container)]"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => setTags(tags.filter((item) => item !== tag))}
                    aria-label={`Quitar etiqueta ${tag}`}
                    className="flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-md-card-bg)]"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
              <input
                id="note-details-tags"
                type="text"
                value={tagDraft}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value.includes(',')) commitTags(value);
                  else setTagDraft(value);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && tagDraft.trim()) {
                    event.preventDefault();
                    commitTags(tagDraft);
                  } else if (event.key === 'Backspace' && !tagDraft && tags.length > 0) {
                    setTags(tags.slice(0, -1));
                  }
                }}
                onBlur={() => tagDraft.trim() && commitTags(tagDraft)}
                placeholder="#etiqueta"
                className={`${formInputClass} min-w-[8rem] flex-1`}
              />
            </div>
          </FormField>
        </>
      )}

      <ModalActions>
        <Button icon={<X className="h-4 w-4" aria-hidden="true" />} type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancelar
        </Button>
        <Button icon={<Check className="h-4 w-4" aria-hidden="true" />} type="submit" variant="primary" size="sm">
          {CONFIRM[mode]}
        </Button>
      </ModalActions>
    </form>
  );
};
