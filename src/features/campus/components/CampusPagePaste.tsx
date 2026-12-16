import React, { useId, useState } from 'react';
import { ClipboardPaste, Link2, X } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { formInputClass } from '../../../shared/components/form/formStyles';
import type { Subject } from '../../subjects/types';
import type { CampusCourseChoice } from '../types';
import type { CampusCourseRow } from '../hooks/useCampus';
import { matchCampusPage } from '../utils/campusPageText';

interface CampusPagePasteProps {
  courses: readonly CampusCourseRow[];
  subjects: readonly Subject[];
  /** Una sugerencia sin confirmar sí se puede corregir con lo que dice el campus. */
  isSuggested?: (code: string) => boolean;
  onMatch: (matches: ReadonlyMap<string, CampusCourseChoice>) => void;
}

/** Empareja cursos con el texto de «Próximos eventos» del campus, que sí muestra el nombre de la materia. */
export const CampusPagePaste: React.FC<CampusPagePasteProps> = ({ courses, subjects, isSuggested, onMatch }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const inputId = useId();

  const match = () => {
    const found = matchCampusPage(text, courses.flatMap((course) => course.activities), subjects);
    const byCode = new Map(courses.map((course) => [course.code, course]));
    const matches = new Map<string, CampusCourseChoice>();
    let already = 0;
    let kept = 0;
    for (const [code, subjectId] of found) {
      const course = byCode.get(code);
      if (!course) continue;
      // Lo elegido a mano manda: solo se rellena lo que falta o lo que era una sugerencia
      const replaceable = !course.choice || isSuggested?.(code);
      if (course.choice === subjectId) already += 1;
      else if (replaceable) matches.set(code, subjectId);
      else kept += 1;
    }
    if (matches.size) onMatch(matches);
    setResult(
      found.size === 0
        ? 'No se reconoció ningún curso. Copia la página completa de «Próximos eventos» y revisa que tus materias se llamen igual que en el campus.'
        : [
            matches.size && `${matches.size} ${matches.size === 1 ? 'curso emparejado' : 'cursos emparejados'}`,
            already && `${already} ya ${already === 1 ? 'estaba bien' : 'estaban bien'}`,
            kept && `${kept} no se ${kept === 1 ? 'cambió porque lo elegiste' : 'cambiaron porque los elegiste'} tú`,
          ]
            .filter(Boolean)
            .join(' · ')
    );
    if (found.size) {
      setText('');
      setIsOpen(false);
    }
  };

  return (
    <div className="space-y-2 rounded-2xl bg-[var(--color-md-surface-container)] p-3">
      <p className="text-xs text-[var(--color-md-on-surface-variant)]">
        <span className="font-bold text-[var(--color-md-on-surface)]">¿No sabes qué curso es?</span> En tu campus abre Calendario → Próximos eventos: cada
        actividad muestra el nombre de su materia.
      </p>
      {!isOpen ? (
        <Button
          variant="outline"
          size="sm"
          icon={<ClipboardPaste className="h-4 w-4" aria-hidden="true" />}
          onClick={() => {
            setResult(null);
            setIsOpen(true);
          }}
        >
          Pegar desde el campus
        </Button>
      ) : (
        <div className="space-y-2">
          <label htmlFor={inputId} className="block text-xs font-medium text-[var(--color-md-on-surface-variant)]">
            Copia toda esa página (en la PC, Ctrl+A y Ctrl+C) y pégala aquí. El texto no se guarda.
          </label>
          <textarea
            id={inputId}
            value={text}
            rows={4}
            maxLength={200_000}
            spellCheck={false}
            onChange={(event) => setText(event.target.value)}
            className={formInputClass}
          />
          <div className="flex justify-end gap-2">
            <Button icon={<X className="h-4 w-4" aria-hidden="true" />} variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
              Cancelar
            </Button>
            <Button icon={<Link2 className="h-4 w-4" aria-hidden="true" />} variant="primary" size="sm" disabled={!text.trim()} onClick={match}>
              Emparejar
            </Button>
          </div>
        </div>
      )}
      {result && (
        <p role="status" className="text-xs font-medium text-[var(--color-md-on-surface)]">
          {result}
        </p>
      )}
    </div>
  );
};
