import React, { useState } from 'react';
import { Button } from '../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import type { Subject } from '../../subjects/types';
import type { CampusCourseChoice } from '../types';
import type { CampusCourseRow, CampusPreview } from '../hooks/useCampus';
import { CampusPairing } from './CampusPairing';

interface CampusReviewModalProps {
  preview: CampusPreview;
  subjects: readonly Subject[];
  isSaving: boolean;
  /** Enlace del campus, si lo hay, para «Ver en el campus». */
  link?: string;
  onCancel: () => void;
  onConfirm: (choices: ReadonlyMap<string, CampusCourseChoice>) => void;
}

/** Antes de importar: qué llegó y qué materia es cada curso. Hasta confirmar no se guarda nada. */
export const CampusReviewModal: React.FC<CampusReviewModalProps> = ({ preview, subjects, isSaving, link, onCancel, onConfirm }) => {
  const [choices, setChoices] = useState<ReadonlyMap<string, CampusCourseChoice>>(
    // Lo ya elegido manda; la sugerencia solo rellena lo que está por asociar
    () => new Map(preview.courses.map((course) => [course.code, course.choice || course.suggestion?.subjectId || '']))
  );
  const known = new Set(preview.courses.map((course) => course.code));
  const courses: CampusCourseRow[] = [
    ...preview.courses.map((course) => ({ ...course, choice: choices.get(course.code) ?? '' })),
    ...[...choices].filter(([code]) => !known.has(code)).map(([code, choice]) => ({ code, choice, activities: [], samples: [], suggestion: null })),
  ];

  const choose = (code: string, choice: CampusCourseChoice) => {
    const next = new Map(choices);
    if (!choice && !known.has(code)) next.delete(code);
    else next.set(code, choice);
    setChoices(next);
  };

  return (
    <Modal isOpen onClose={onCancel} title="Revisa tus cursos" maxWidth="lg">
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-md-on-surface-variant)]">
          {preview.activities === 1 ? 'Llegó 1 actividad.' : `Llegaron ${preview.activities} actividades.`}
          {preview.past > 0 &&
            ` ${preview.past === 1 ? '1 ya pasó y no se agregará' : `${preview.past} ya pasaron y no se agregarán`} a tu agenda.`}{' '}
          Elige qué materia es cada curso; podrás cambiarlo después en Ajustes.
        </p>
        <CampusPairing
          courses={courses}
          subjects={subjects}
          link={link}
          isSuggested={(code) => preview.courses.some((course) => course.code === code && !course.choice && choices.get(code) === course.suggestion?.subjectId)}
          onChoose={choose}
          onMatch={(matches) => setChoices(new Map([...choices, ...matches]))}
        />
      </div>
      <ModalActions>
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={isSaving}>
          Cancelar
        </Button>
        <Button variant="primary" size="sm" isLoading={isSaving} onClick={() => onConfirm(choices)}>
          Importar
        </Button>
      </ModalActions>
    </Modal>
  );
};
