import React, { useEffect, useRef } from 'react';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { HEADER_CHIP_TOKENS } from '../../../shared/components/headerTools';
import { CHIP_ROW_CLASS } from '../../../shared/styles/surfaces';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';

interface StudySubjectChipsProps {
  subjects: Subject[];
  /** Materia elegida; sin ella, «Sin materia». */
  value: string | undefined;
  onChange: (subjectId: string | undefined) => void;
}

/** Qué se va a estudiar, a un clic, en la cabecera de PC (ADR 066): las mismas fichas que filtran los apuntes. */
export const StudySubjectChips: React.FC<StudySubjectChipsProps> = ({ subjects, value, onChange }) => {
  const rowRef = useRef<HTMLDivElement>(null);

  // La elegida (quizá desde el widget o la ficha de la materia) queda a la vista aunque la fila se deslice
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!row || !chip) return;
    row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2 });
  }, [value]);

  return (
    <div className="min-w-0 flex-1" style={HEADER_CHIP_TOKENS}>
      <ScrollRow scrollRef={rowRef} className={CHIP_ROW_CLASS} role="radiogroup" aria-label="Materia que vas a estudiar">
        <ChoiceChip role="radio" selected={!value} onClick={() => onChange(undefined)}>
          Sin materia
        </ChoiceChip>
        {subjects.map((subject) => (
          <ChoiceChip
            key={subject.id}
            role="radio"
            selected={value === subject.id}
            onClick={() => onChange(subject.id)}
            icon={<SubjectBadge icon={subject.icon} color={subject.color} size="select" />}
          >
            {subject.name}
          </ChoiceChip>
        ))}
      </ScrollRow>
    </div>
  );
};
