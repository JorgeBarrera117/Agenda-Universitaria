import React, { useId, useState } from 'react';
import { Link2 } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { M3Select, type M3SelectOption } from '../../../shared/components/M3Select';
import { formInputClass } from '../../../shared/components/form/formStyles';
import type { Subject } from '../../subjects/types';
import { IGNORE_COURSE, type CampusCourseChoice } from '../types';
import type { CampusCourseRow } from '../hooks/useCampus';

interface CampusPairingProps {
  courses: readonly CampusCourseRow[];
  subjects: readonly Subject[];
  /** Elige la materia de un curso; también guarda un código escrito por adelantado. */
  onChoose: (code: string, choice: CampusCourseChoice) => void;
}

/**
 * Qué materia es cada curso del campus. Muestra todas las materias en curso: las que aún no tienen
 * actividades se pueden asociar por adelantado con su código, o esperar a que llegue la primera.
 */
export const CampusPairing: React.FC<CampusPairingProps> = ({ courses, subjects, onChoose }) => {
  const assigned = new Set(courses.map((course) => course.choice));
  const inProgress = subjects.filter((subject) => !subject.isArchived);
  const missing = inProgress.filter((subject) => !assigned.has(subject.id));

  const optionsFor = (choice: CampusCourseChoice): M3SelectOption[] => [
    { value: '', label: 'Por asociar' },
    // La materia elegida sigue en la lista aunque ya esté archivada
    ...subjects
      .filter((subject) => !subject.isArchived || subject.id === choice)
      .map((subject) => ({ value: subject.id, label: subject.name, sublabel: subject.code, color: subject.color })),
    { value: IGNORE_COURSE, label: 'Ignorar este curso' },
  ];

  return (
    <div className="space-y-4">
      {courses.length > 0 && (
        <ul className="space-y-3" aria-label="Cursos del campus">
          {courses.map((course) => (
            <li key={course.code} className="space-y-2 rounded-2xl border border-[var(--color-md-outline-variant)] p-3">
              <div className="min-w-0">
                <p className="break-all font-mono text-xs font-bold text-[var(--color-md-on-surface)]">{course.code}</p>
                <p className="mt-0.5 break-words text-xs text-[var(--color-md-on-surface-variant)]">
                  {course.count === 0
                    ? 'Aún sin actividades'
                    : `${course.count} ${course.count === 1 ? 'actividad' : 'actividades'}: ${course.samples.join(' · ')}`}
                </p>
              </div>
              <M3Select
                value={course.choice}
                onChange={(choice) => onChoose(course.code, choice)}
                options={optionsFor(course.choice)}
                label="Materia"
              />
              {course.suggestion && course.choice === course.suggestion.subjectId && (
                <p className="text-xs text-[var(--color-md-on-surface-variant)]">Sugerida: {course.suggestion.reason.toLowerCase()}.</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {missing.length > 0 && (
        <section className="space-y-2">
          <div>
            <h4 className="text-sm font-bold text-[var(--color-md-on-surface)]">Materias sin curso del campus</h4>
            <p className="mt-0.5 text-xs text-[var(--color-md-on-surface-variant)]">
              El campus solo muestra los cursos que tienen actividades con fecha. Si ves el código en la página del curso, escríbelo ya.
              Si no, la agenda te preguntará cuando llegue su primera actividad; no se pierde nada.
            </p>
          </div>
          <ul className="divide-y divide-[var(--color-md-outline-variant)]">
            {missing.map((subject) => (
              <MissingSubject
                key={subject.id}
                subject={subject}
                onSave={(code) => {
                  // Si ese curso ya está en la lista, se usa el mismo código tal como lo manda el campus
                  const known = courses.find((course) => course.code.toLowerCase() === code.toLowerCase());
                  onChoose(known?.code ?? code, subject.id);
                }}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

const MissingSubject: React.FC<{ subject: Subject; onSave: (code: string) => void }> = ({ subject, onSave }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [code, setCode] = useState('');
  const inputId = useId();
  const save = () => {
    if (code.trim()) onSave(code.trim());
  };

  return (
    <li className="space-y-2 py-2.5 first:pt-0 last:pb-0">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: subject.color }} aria-hidden="true" />
        <span className="min-w-0 flex-1 break-words text-sm font-medium text-[var(--color-md-on-surface)]">{subject.name}</span>
        {!isEditing && (
          <Button
            variant="outline"
            size="sm"
            icon={<Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
            aria-label={`Poner el código del campus de ${subject.name}`}
            onClick={() => setIsEditing(true)}
          >
            Poner código
          </Button>
        )}
      </div>
      {isEditing && (
        <div className="space-y-2">
          <label htmlFor={inputId} className="block text-xs font-medium text-[var(--color-md-on-surface-variant)]">
            Código completo del curso en el campus
          </label>
          <input
            id={inputId}
            value={code}
            autoFocus
            maxLength={120}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              save();
            }}
            className={formInputClass}
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
              Cancelar
            </Button>
            <Button variant="primary" size="sm" disabled={!code.trim()} onClick={save}>
              Asociar
            </Button>
          </div>
        </div>
      )}
    </li>
  );
};
