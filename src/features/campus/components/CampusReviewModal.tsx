import React, { useState } from 'react';
import { Import, X } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import type { Subject } from '../../subjects/types';
import type { CampusCourseChoice } from '../types';
import type { CampusCourseRow, CampusPreview } from '../hooks/useCampus';
import { CampusPairing, type CampusPairingProps } from './CampusPairing';

interface CampusReviewModalProps {
  preview: CampusPreview;
  /** Cursos de ese calendario; se actualizan al identificarlos con la sesión del campus. */
  courses: readonly CampusCourseRow[];
  subjects: readonly Subject[];
  isSaving: boolean;
  /** Enlace del campus, si lo hay, para «Ver en el campus». */
  link?: string;
  onIdentify?: CampusPairingProps['onIdentify'];
  onCancel: () => void;
  onConfirm: (choices: ReadonlyMap<string, CampusCourseChoice>) => void;
}

/** Antes de importar: qué llegó y qué materia es cada curso. Hasta confirmar no se guarda nada. */
export const CampusReviewModal: React.FC<CampusReviewModalProps> = ({ preview, courses: received, subjects, isSaving, link, onIdentify, onCancel, onConfirm }) => {
  // Solo lo que el estudiante toca aquí; lo demás sale de lo guardado o, si no hay nada, de la sugerencia
  const [manual, setManual] = useState<ReadonlyMap<string, CampusCourseChoice>>(new Map());
  const known = new Set(received.map((course) => course.code));
  const choices = new Map([...received.map((course) => [course.code, course.choice || course.suggestion?.subjectId || ''] as const), ...manual]);
  const courses: CampusCourseRow[] = [
    ...received.map((course) => ({ ...course, choice: choices.get(course.code) ?? '' })),
    ...[...choices].filter(([code]) => !known.has(code)).map(([code, choice]) => ({ code, choice, activities: [], samples: [], suggestion: null })),
  ];

  const choose = (code: string, choice: CampusCourseChoice) => {
    const next = new Map(manual);
    if (!choice && !known.has(code)) next.delete(code);
    else next.set(code, choice);
    setManual(next);
  };

  return (
    <Modal isOpen onClose={onCancel} title="Revisa tus cursos" maxWidth="lg">
      <div className="space-y-4">
        <p className="text-sm text-[var(--color-md-on-surface-variant)]">
          {preview.activities === 1 ? 'Llegó 1 actividad.' : `Llegaron ${preview.activities} actividades.`}
          {preview.past > 0 &&
            ` ${preview.past === 1 ? '1 ya pasó: se agregará sin avisos' : `${preview.past} ya pasaron: se agregarán sin avisos`}, y las tareas, como hechas.`}{' '}
          Elige qué materia es cada curso; podrás cambiarlo después en Ajustes.
        </p>
        <CampusPairing
          courses={courses}
          subjects={subjects}
          link={link}
          isSuggested={(code) => !manual.has(code) && received.some((course) => course.code === code && !course.choice)}
          onChoose={choose}
          onMatch={(matches) => setManual(new Map([...manual, ...matches]))}
          onIdentify={onIdentify}
        />
      </div>
      <ModalActions>
        <Button icon={<X className="h-4 w-4" aria-hidden="true" />} variant="ghost" size="sm" onClick={onCancel} disabled={isSaving}>
          Cancelar
        </Button>
        <Button icon={<Import className="h-4 w-4" aria-hidden="true" />} variant="primary" size="sm" isLoading={isSaving} onClick={() => onConfirm(choices)}>
          Importar
        </Button>
      </ModalActions>
    </Modal>
  );
};
