import React from 'react';
import { ArrowRight, CalendarClock, CalendarX, CheckCheck, RotateCcw, Sparkles } from 'lucide-react';
import { Card } from '../../../shared/components/atoms';
import { ABOVE_STRETCHED_CLASS, STRETCHED_CARD_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { relativeDayLabel } from '../../agenda/utils/agendaDates';
import { AGENDA_TYPE_LABEL } from '../../agenda/types';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { agendaEventColor } from '../../agenda/components/agendaVisuals';
import type { CampusNewsItem } from '../hooks/useCampusNews';
import type { CampusMoment, CampusNewsKind } from '../types';
import { CAMPUS_NEWS_LABEL, campusNewsLine, campusNewsNote } from '../utils/campusNewsText';
import { fillWithInk } from '../../../shared/utils/ink';
import { SubjectText } from '../../subjects/components/SubjectText';

interface CampusNewsCardProps {
  item: CampusNewsItem;
  todayKey: string;
  formatTime: (time: string) => string;
  /** Tocar la tarjeta abre la ficha de su evento. */
  onOpen: (item: CampusNewsItem) => void;
  onMarkRead: (item: CampusNewsItem) => void;
}

const KIND_ICON: Record<CampusNewsKind, React.ComponentType<{ className?: string }>> = {
  new: Sparkles,
  moved: CalendarClock,
  gone: CalendarX,
  back: RotateCcw,
};

const KIND_CLASS: Record<CampusNewsKind, string> = {
  new: 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]',
  moved: 'bg-[var(--color-md-warning-container)] text-[var(--color-md-on-warning-container)]',
  gone: 'bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)]',
  back: 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]',
};

/** Una novedad del campus: qué pasó, de qué materia es y la fecha (con la anterior tachada). */
export const CampusNewsCard: React.FC<CampusNewsCardProps> = ({ item, todayKey, formatTime, onOpen, onMarkRead }) => {
  const { news, event, subject, courseName } = item;
  const isUnread = !news.readAt;
  const format = (moment: CampusMoment) => `${relativeDayLabel(moment.date, todayKey).replace(/^./, (c) => c.toLowerCase())}${moment.time ? `, ${formatTime(moment.time)}` : ''}`;
  const line = campusNewsLine(news, format);
  const note = campusNewsNote(news, item.isLatest, event, format);
  const KindIcon = KIND_ICON[news.kind];
  const type = event?.type ?? news.type;

  return (
    <Card padding="compact" interactive className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-2xs"
        style={fillWithInk(agendaEventColor({ type, subjectId: subject?.id }, subject ? [subject] : []))}
      >
        <AgendaTypeIcon type={type} className="h-[18px] w-[18px]" />
      </span>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className={`inline-flex items-center gap-1 rounded-full py-0.5 pl-1.5 pr-2 text-11px font-bold ${KIND_CLASS[news.kind]}`}>
            <KindIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {CAMPUS_NEWS_LABEL[news.kind]}
          </span>
          {isUnread && (
            <span className="inline-flex items-center gap-1 text-11px font-bold text-[var(--color-md-primary)]">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--color-md-primary)]" />
              Sin leer
            </span>
          )}
        </div>
        <h4 className={`break-words text-sm leading-snug text-[var(--color-md-on-surface)] sm:text-15px ${isUnread ? 'font-bold' : 'font-medium'}`}>
          <button type="button" onClick={() => onOpen(item)} className={STRETCHED_CARD_BUTTON_CLASS}>
            {news.title}
          </button>
        </h4>
        <p className="break-words text-xs text-[var(--color-md-on-surface-variant)]">
          <SubjectText text={`${AGENDA_TYPE_LABEL[type]} · ${subject?.name ?? courseName ?? (news.course ? 'Curso sin materia' : 'Personal')}`} subjects={[subject]} />
        </p>
        <p className="flex flex-wrap items-center gap-x-1.5 text-13px text-[var(--color-md-on-surface)]">
          <span className="text-[var(--color-md-on-surface-variant)]">{line.label}:</span>
          {line.from && (
            <>
              <span className="sr-only">antes</span>
              <s className="text-[var(--color-md-on-surface-variant)]">{line.from}</s>
            </>
          )}
          {/* La flecha va con la fecha nueva: si no cabe, bajan juntas */}
          <span className="inline-flex items-center gap-1.5 font-semibold">
            {line.from && (
              <>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                <span className="sr-only">ahora</span>
              </>
            )}
            {line.to}
          </span>
        </p>
        {note && <p className="text-xs text-[var(--color-md-on-surface-variant)]">{note}</p>}
      </div>

      {isUnread && (
        <button
          type="button"
          onClick={() => onMarkRead(item)}
          aria-label={`Marcar como leída: ${news.title}`}
          title="Marcar como leída"
          className={`${ABOVE_STRETCHED_CLASS} -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-md-primary)] transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-primary)]/10 active:scale-95`}
        >
          <CheckCheck className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </Card>
  );
};
