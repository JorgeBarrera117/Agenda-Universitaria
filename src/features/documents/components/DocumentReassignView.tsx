import React, { useState } from 'react';
import { ArrowRight, Check, Unlink } from 'lucide-react';
import type { SubjectDocumentItem } from '../../subjects/hooks/useSubjectDocuments';
import type { Subject } from '../../subjects/types';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { FormSheet } from '../../../shared/components/form/FormSheet';
import { FormSection } from '../../../shared/components/form/FormSection';
import { DetailHero, DetailIconTile } from '../../../shared/components/detail/DetailKit';
import { BACK_PRIORITY } from '../../../shared/hooks/useBackButton';
import { optionCardClass } from '../../../shared/styles/surfaces';
import { fileFormatOf } from '../utils/fileFormats';
import { SubjectText } from '../../subjects/components/SubjectText';

export interface DocumentReassignViewProps {
  document: SubjectDocumentItem;
  currentSubject?: Subject;
  /** En curso primero y, después, las del historial. */
  subjects: Subject[];
  backLabel: string;
  /** `newSubjectId` vacío: queda sin materia. */
  onConfirmReassign: (doc: SubjectDocumentItem, newSubjectId: string) => Promise<void>;
  onCancel: () => void;
}

/**
 * Cambiar un archivo de materia, con la misma hoja que los formularios: arriba la vista previa
 * (el archivo y a qué materia va) y debajo las materias para tocar una.
 */
export const DocumentReassignView: React.FC<DocumentReassignViewProps> = ({
  document: doc,
  currentSubject,
  subjects,
  backLabel,
  onConfirmReassign,
  onCancel,
}) => {
  const currentId = currentSubject?.id ?? '';
  const [targetId, setTargetId] = useState(currentId);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const target = subjects.find((s) => s.id === targetId);
  const unchanged = targetId === currentId;
  const { color, Icon } = fileFormatOf(doc.fileExtension, doc.isExternalLink);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (unchanged) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onConfirmReassign(doc, targetId);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'No se pudo cambiar la materia.');
      setIsSubmitting(false);
    }
  };

  const option = (id: string, name: string, detail: string, badge: React.ReactNode) => {
    const isSelected = id === targetId;
    return (
      <button
        key={id || 'none'}
        type="button"
        role="radio"
        aria-checked={isSelected}
        onClick={() => {
          setTargetId(id);
          setErrorMessage(null);
        }}
        className={`${optionCardClass(isSelected)} flex min-h-14 items-center gap-3 p-3 text-left`}
      >
        {badge}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{name}</span>
          {(id === currentId || detail) && <span className="block truncate text-xs opacity-75">{id === currentId ? 'Está aquí ahora' : detail}</span>}
        </span>
        {isSelected && <Check className="h-5 w-5 shrink-0" aria-hidden="true" />}
      </button>
    );
  };

  return (
    <FormSheet
      title={currentSubject ? 'Cambiar de materia' : 'Elegir materia'}
      subtitle={doc.isExternalLink ? 'Enlace' : 'Archivo'}
      onBack={onCancel}
      backLabel={backLabel}
      onSubmit={(e) => void handleSubmit(e)}
      submitLabel="Guardar"
      isSubmitting={isSubmitting}
      submitDisabled={unchanged}
      error={errorMessage}
      onDismissError={() => setErrorMessage(null)}
      backPriority={BACK_PRIORITY.SUBVIEW}
      preview={
        <DetailHero
          compact
          color={target?.color}
          leading={
            <DetailIconTile color={color} size="md">
              <Icon className="h-6 w-6" />
            </DetailIconTile>
          }
          kicker={
            <span className="inline-flex flex-wrap items-center gap-x-1.5">
              <span><SubjectText text={currentSubject?.name ?? 'Sin materia'} subjects={[currentSubject]} /></span>
              {!unchanged && (
                <span className="inline-flex items-center gap-1.5">
                  <ArrowRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span><SubjectText text={target?.name ?? 'Sin materia'} subjects={[target]} /></span>
                </span>
              )}
            </span>
          }
          title={doc.name}
        />
      }
    >
      <FormSection title="Materias" description="Toca la que le corresponde.">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Materia">
          {subjects.map((s) => option(s.id, s.name, s.isArchived ? 'Archivada' : (s.code ?? ''), <SubjectBadge icon={s.icon} color={s.color} size="md" />))}
          {option(
            '',
            'Sin materia',
            '',
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-on-surface)]/[0.08]" aria-hidden="true">
              <Unlink className="h-4 w-4" />
            </span>
          )}
        </div>
      </FormSection>
    </FormSheet>
  );
};
