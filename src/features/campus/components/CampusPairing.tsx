import React, { useId, useState } from 'react';
import { ChevronDown, Link2, X } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import type { M3SelectOption } from '../../../shared/components/M3Select';
import { formInputClass } from '../../../shared/components/form/formStyles';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';
import { IGNORE_COURSE, type CampusCourseChoice } from '../types';
import type { CampusCourseRow } from '../hooks/useCampus';
import { CampusCourseCard } from './CampusCourseCard';
import { CampusIdentify, type CampusIdentifyProps } from './CampusIdentify';
import { CampusPagePaste } from './CampusPagePaste';

export interface CampusPairingProps {
  courses: readonly CampusCourseRow[];
  subjects: readonly Subject[];
  /** Elige la materia de un curso; también guarda un código escrito por adelantado. */
  onChoose: (code: string, choice: CampusCourseChoice) => void;
  /** Cursos reconocidos en el texto pegado del campus. */
  onMatch: (matches: ReadonlyMap<string, CampusCourseChoice>) => void;
  /** Enlace guardado, para «Ver en el campus». */
  link?: string;
  /** ¿La materia del curso es solo una sugerencia sin confirmar? (pantalla de revisión) */
  isSuggested?: (code: string) => boolean;
  /** «Identificar mis materias» con la sesión del campus; sin él, no está disponible en este equipo. */
  onIdentify?: CampusIdentifyProps['onIdentify'];
}

/**
 * Qué materia es cada curso del campus. Muestra todas las materias en curso: las que aún no tienen
 * actividades se pueden asociar por adelantado con su código, o esperar a que llegue la primera.
 */
export const CampusPairing: React.FC<CampusPairingProps> = ({ courses, subjects, onChoose, onMatch, link, isSuggested, onIdentify }) => {
  const assigned = new Set(courses.map((course) => course.choice));
  const inProgress = subjects.filter((subject) => !subject.isArchived);
  const missing = inProgress.filter((subject) => !assigned.has(subject.id));

  const optionsFor = (choice: CampusCourseChoice): M3SelectOption[] => [
    { value: '', label: 'Por asociar' },
    // La materia elegida sigue en la lista aunque ya esté archivada
    ...subjects
      .filter((subject) => !subject.isArchived || subject.id === choice)
      .map((subject) => ({
        value: subject.id,
        label: subject.name,
        color: subject.color,
        // El mismo ícono que el estudiante eligió para su materia
        icon: <SubjectBadge icon={subject.icon} color={subject.color} size="select" />,
      })),
    { value: IGNORE_COURSE, label: 'Ignorar este curso' },
  ];

  return (
    <div className="space-y-4">
      {onIdentify && <CampusIdentify link={link} onIdentify={onIdentify} onCorrect={onMatch} />}

      {courses.length > 0 && (
        <ul className="space-y-3" aria-label="Cursos del campus">
          {courses.map((course) => (
            <CampusCourseCard
              key={course.code}
              course={course}
              options={optionsFor(course.choice)}
              link={link}
              onChoose={(choice) => onChoose(course.code, choice)}
            />
          ))}
        </ul>
      )}

      {courses.some((course) => course.activities.length > 0) &&
        (onIdentify ? (
          // Con «Identificar mis materias» casi nunca hace falta: queda plegado (divulgación progresiva)
          <details className="group rounded-2xl border border-[var(--color-md-outline-variant)] soft:rounded-3xl soft:border-transparent soft:bg-[var(--color-md-on-surface)]/[0.05]">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-semibold text-[var(--color-md-on-surface)] [&::-webkit-details-marker]:hidden">
              ¿No se identificó algún curso? Otras formas de emparejarlo
              <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-150 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="px-3 pb-3">
              <CampusPagePaste courses={courses} subjects={inProgress} isSuggested={isSuggested} onMatch={onMatch} />
            </div>
          </details>
        ) : (
          <CampusPagePaste courses={courses} subjects={inProgress} isSuggested={isSuggested} onMatch={onMatch} />
        ))}

      {missing.length > 0 && (
        <section className="space-y-2">
          <div>
            <h4 className="text-sm font-bold text-[var(--color-md-on-surface)]">Materias sin curso del campus</h4>
            <p className="mt-0.5 text-xs text-[var(--color-md-on-surface-variant)]">
              El calendario solo trae los cursos que tienen actividades con fecha. La agenda te preguntará cuando llegue la primera de cada uno; no se
              pierde nada. Si ya sabes el código del curso, puedes escribirlo.
            </p>
          </div>
          <ul className="divide-y divide-[var(--color-md-outline-variant)] soft:space-y-1.5 soft:divide-y-0">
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
    <li className="space-y-2 py-2.5 first:pt-0 last:pb-0 soft:rounded-3xl soft:bg-[var(--color-md-on-surface)]/[0.05] soft:p-3!">
      <div className="flex items-center gap-2">
        <SubjectBadge icon={subject.icon} color={subject.color} size="select" />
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
            <Button icon={<X className="h-4 w-4" aria-hidden="true" />} variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
              Cancelar
            </Button>
            <Button icon={<Link2 className="h-4 w-4" aria-hidden="true" />} variant="primary" size="sm" disabled={!code.trim()} onClick={save}>
              Asociar
            </Button>
          </div>
        </div>
      )}
    </li>
  );
};
