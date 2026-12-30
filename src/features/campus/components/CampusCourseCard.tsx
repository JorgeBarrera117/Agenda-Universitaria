import React, { useId, useState } from 'react';
import { ChevronDown, ExternalLink, Check } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { M3Select, type M3SelectOption } from '../../../shared/components/M3Select';
import { mediumDateLabel } from '../../../shared/utils/calendarDates';
import { openExternalUrl } from '../../../shared/utils/openExternalUrl';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import type { CampusCourseRow } from '../hooks/useCampus';
import { campusDayUrl } from '../services/campusDownload';
import type { CampusCourseChoice } from '../types';
import type { CampusActivity } from '../utils/campusActivities';

interface CampusCourseCardProps {
  course: CampusCourseRow;
  options: M3SelectOption[];
  /** Enlace guardado: de él sale la dirección del campus para «Ver en el campus». */
  link?: string;
  onChoose: (choice: CampusCourseChoice) => void;
}

/** Un curso del campus: primero la materia, y debajo las pistas para reconocerlo (el código dice poco). */
export const CampusCourseCard: React.FC<CampusCourseCardProps> = ({ course, options, link, onChoose }) => {
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  const activities = [...course.activities].sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
  const dayUrl = link && activities.length > 0 ? campusDayUrl(link, activities[activities.length - 1]) : null;

  // Lo elegido no se cambia solo: si falta o el campus dice otra cosa, se ofrece
  const { suggestion } = course;
  const alternative =
    suggestion && suggestion.subjectId !== course.choice && (!course.choice || suggestion.certain)
      ? options.find((option) => option.value === suggestion.subjectId)
      : undefined;

  return (
    <li className="space-y-2 rounded-2xl border border-[var(--color-md-outline-variant)] p-3 soft:rounded-3xl soft:border-transparent soft:bg-[var(--color-md-on-surface)]/[0.05]">
      <M3Select value={course.choice} onChange={onChoose} options={options} label="Materia" />
      {course.suggestion && course.choice === course.suggestion.subjectId && (
        <p className="text-xs text-[var(--color-md-on-surface-variant)]">Sugerida: {course.suggestion.reason.toLowerCase()}.</p>
      )}
      {course.name ? (
        <p className="break-words text-xs text-[var(--color-md-on-surface)]">
          En el campus: <span className="font-bold">{course.name}</span>
          <span className="break-all text-[var(--color-md-on-surface-variant)]"> · {course.code}</span>
        </p>
      ) : (
        <p className="break-all text-xs text-[var(--color-md-on-surface-variant)]">Curso {course.code}</p>
      )}
      {alternative && (
        <Button icon={<Check className="h-4 w-4" aria-hidden="true" />} variant="secondary" size="sm" onClick={() => onChoose(alternative.value)}>
          Usar {alternative.label}
        </Button>
      )}
      <p className="break-words text-xs text-[var(--color-md-on-surface)]">
        {activities.length === 0
          ? 'Aún sin actividades'
          : `${activities.length} ${activities.length === 1 ? 'actividad' : 'actividades'}${isOpen ? '' : `: ${course.samples.join(' · ')}`}`}
      </p>

      {activities.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-expanded={isOpen}
            aria-controls={isOpen ? listId : undefined}
            icon={<ChevronDown className={`h-4 w-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />}
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? 'Ocultar actividades' : 'Ver actividades'}
          </Button>
          {dayUrl && (
            <Button variant="ghost" size="sm" icon={<ExternalLink className="h-4 w-4" aria-hidden="true" />} onClick={() => void openExternalUrl(dayUrl)}>
              Ver en el campus
            </Button>
          )}
        </div>
      )}
      {isOpen && (
        <ul id={listId} className="space-y-2.5 border-l-2 border-[var(--color-md-outline-variant)] pl-3">
          {activities.map((activity) => (
            <ActivityItem key={activity.uids[0]} activity={activity} />
          ))}
        </ul>
      )}
    </li>
  );
};

const ActivityItem: React.FC<{ activity: CampusActivity }> = ({ activity }) => {
  const { time: formatTime } = useTimeFormatter();
  const moment = (value: { date: string; time?: string }) => `${mediumDateLabel(value.date)}${value.time ? `, ${formatTime(value.time)}` : ''}`;
  const when = [activity.opens && `Abre: ${moment(activity.opens)}`, activity.closes && `Cierra: ${moment(activity.closes)}`].filter(Boolean).join(' · ');
  return (
    // Suave: un punto sobre la línea, como en la línea de tiempo de la Agenda (-17px = centro del borde de 2px)
    <li className="relative min-w-0 soft:before:absolute soft:before:-left-[17px] soft:before:top-1 soft:before:h-2 soft:before:w-2 soft:before:rounded-full soft:before:bg-[var(--color-md-primary)]">
      <p className="break-words text-xs font-bold text-[var(--color-md-on-surface)]">{activity.title}</p>
      <p className="text-xs text-[var(--color-md-on-surface-variant)]">{when || moment(activity)}</p>
      {/* Texto del profesor: siempre plano */}
      {activity.description && (
        <p className="mt-0.5 line-clamp-6 whitespace-pre-line break-words text-xs text-[var(--color-md-on-surface)]">{activity.description}</p>
      )}
    </li>
  );
};
