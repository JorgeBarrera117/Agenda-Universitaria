import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, LoaderCircle, SendHorizontal } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { SearchField } from '../../../shared/components/SearchField';
import { BACK_PRIORITY, useBackButton } from '../../../shared/hooks/useBackButton';
import { comparableName } from '../../../shared/utils/comparableName';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { relativeDayLabel } from '../../agenda/utils/agendaDates';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { sortActiveSubjects } from '../../subjects/utils/subjectOrder';
import { useAgenda } from '../../agenda/hooks/useAgenda';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { useNotes } from '../../notes/hooks/useNotes';
import { useSubjectDocuments } from '../../subjects/hooks/useSubjectDocuments';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { shareItem } from '../services/roomStore';
import {
  ROOM_ITEM_LABEL,
  assertRoomItemSize,
  buildContactRoomItem,
  buildDocumentRoomItem,
  buildEventRoomItem,
  buildNoteRoomItem,
  buildScheduleRoomItem,
  buildSubjectRoomItem,
  formatRoomBytes,
} from '../services/roomItems';
import type { RoomToast } from '../types/toast';
import { ROOM_ITEM_KINDS, ROOM_ITEM_MAX_BYTES, ROOM_TEXT_MAX, type RoomItemDraft, type RoomItemKind } from '../types/room';
import { ROOM_FILLED_BUTTON, ROOM_INPUT, ROOM_ITEM_ICON, ROOM_TEXT_BUTTON } from './roomStyles';
import { SubjectText } from '../../subjects/components/SubjectText';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';

interface RoomAttachSheetProps {
  /** Si el anfitrión desactivó el texto, el mensaje opcional no se ofrece. */
  textAllowed: boolean;
  /** Chat privado: destinatario (sin él, va al hilo de la sala). */
  to?: string;
  onClose: () => void;
  onShowToast: RoomToast;
}

const KIND_DESCRIPTION: Record<RoomItemKind, string> = {
  schedule: 'Todas tus materias con sus clases y docentes',
  agenda_event: 'Una tarea, examen, lección o recordatorio de tu agenda',
  subject: 'Una materia con sus clases y su docente',
  contact: 'Correo, teléfono y oficina de un docente',
  note: 'Un apunte con sus fotos y audios',
  document: 'Un archivo de la Biblioteca (hasta 300 MB)',
};

/** Cómo se dice que no hay nada de ese tipo. */
const KIND_EMPTY: Record<RoomItemKind, string> = {
  schedule: 'Aún no tienes clases en tu horario',
  agenda_event: 'Aún no tienes nada en tu agenda',
  subject: 'Aún no tienes materias',
  contact: 'Aún no tienes docentes',
  note: 'Aún no tienes apuntes',
  document: 'Aún no tienes archivos',
};

const KIND_SEARCH: Record<RoomItemKind, string> = {
  schedule: '',
  agenda_event: 'Buscar en tu agenda',
  subject: 'Buscar materia',
  contact: 'Buscar docente',
  note: 'Buscar apunte',
  document: 'Buscar archivo',
};

/** Con pocos elementos se ven todos de un vistazo: el buscador solo estorbaría. */
const SEARCH_FROM = 7;

interface PickOption {
  id: string;
  title: string;
  subtitle?: string;
  /** Su materia: con su ícono en el subtítulo; al elegir una materia, en lugar del ícono. */
  subject?: Subject;
  disabled?: boolean;
  build: () => Promise<RoomItemDraft>;
}

/** Selector de adjuntos: los seis tipos académicos y, después, el elemento concreto. */
export const RoomAttachSheet: React.FC<RoomAttachSheetProps> = ({ textAllowed, to, onClose, onShowToast }) => {
  const [kind, setKind] = useState<RoomItemKind | null>(null);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<PickOption | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const { events } = useAgenda();
  const { subjects } = useSubjects();
  const { slots } = useSchedule();
  const { professors } = useProfessors();
  const { notes } = useNotes();
  const { documents } = useSubjectDocuments();
  const { settings } = useAppSettings();
  const todayKey = useTodayKey();
  const formatter = useTimeFormatter();
  const active = useMemo(() => sortActiveSubjects(subjects), [subjects]);
  const files = useMemo(() => documents.filter((d) => !d.isExternalLink), [documents]);
  const totals: Record<RoomItemKind, number> = {
    schedule: slots.length,
    agenda_event: events.length,
    subject: active.length,
    contact: professors.length,
    note: notes.length,
    document: files.length,
  };

  const subjectOf = useMemo(() => {
    const map = new Map(subjects.map((s) => [s.id, s]));
    return (id: string | undefined) => (id ? map.get(id) : undefined);
  }, [subjects]);

  const options: PickOption[] = useMemo(() => {
    switch (kind) {
      case 'agenda_event':
        // Primero lo que viene, de lo más cercano a lo más lejano; después lo pasado, de lo más reciente
        return [...events]
          .sort((a, b) => {
            const past = Number(a.date < todayKey) - Number(b.date < todayKey);
            const order = a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '');
            return past || (a.date < todayKey ? -order : order);
          })
          .map((ev) => ({
            id: ev.id,
            title: ev.title,
            subtitle: [relativeDayLabel(ev.date, todayKey), ev.time && formatter.time(ev.time), subjectOf(ev.subjectId)?.name].filter(Boolean).join(' · '),
            subject: subjectOf(ev.subjectId),
            build: async () => buildEventRoomItem(ev, subjectOf(ev.subjectId)?.name, settings.timeFormat),
          }));
      case 'subject':
        return active.map((s) => ({ id: s.id, title: s.name, subtitle: s.code, subject: s, build: () => buildSubjectRoomItem(s, slots, professors) }));
      case 'contact':
        return [...professors]
          .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
          .map((p) => ({ id: p.id, title: p.name, subtitle: p.email, build: () => buildContactRoomItem(p, subjects) }));
      case 'note':
        return [...notes]
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .map((n) => {
            const subject = subjectOf(n.subjectId);
            return { id: n.id, title: n.title.trim() || 'Apunte sin título', subtitle: subject?.name ?? 'Personal', subject, build: () => buildNoteRoomItem(n, subject) };
          });
      case 'document':
        return files.map((d) => {
            const tooBig = (d.sizeBytes ?? 0) > ROOM_ITEM_MAX_BYTES;
            return {
              id: d.id,
              title: d.name,
              subtitle: [subjectOf(d.subjectId)?.name, d.sizeBytes ? formatRoomBytes(d.sizeBytes) : undefined, tooBig ? 'más de 300 MB' : undefined].filter(Boolean).join(' · '),
              subject: subjectOf(d.subjectId),
              disabled: tooBig,
              build: () => buildDocumentRoomItem(d, subjectOf(d.subjectId)?.name),
            };
          });
      default:
        return [];
    }
  }, [kind, events, active, subjects, slots, professors, notes, files, subjectOf, settings.timeFormat, todayKey, formatter]);

  const filtered = useMemo(() => {
    const q = comparableName(query);
    return q ? options.filter((o) => comparableName(`${o.title} ${o.subtitle ?? ''}`).includes(q)) : options;
  }, [options, query]);

  const pickKind = (next: RoomItemKind) => {
    if (next === 'schedule') {
      setChosen({
        id: 'schedule',
        title: settings.semesterName.trim() ? `Horario · ${settings.semesterName.trim()}` : 'Horario completo',
        subtitle: KIND_DESCRIPTION.schedule,
        build: () => buildScheduleRoomItem(settings.semesterName, subjects, slots, professors),
      });
    }
    setKind(next);
    setQuery('');
  };

  const back = () => {
    if (chosen && kind !== 'schedule') setChosen(null);
    else {
      setChosen(null);
      setKind(null);
    }
  };

  // Atrás (Android) retrocede un paso; en el primero, cierra la hoja
  useBackButton(back, BACK_PRIORITY.MODAL + 1, kind !== null);

  const share = async () => {
    if (!chosen || sending) return;
    setSending(true);
    try {
      const item = await chosen.build();
      assertRoomItemSize(item);
      // La subida sigue en segundo plano: su tarjeta en el hilo muestra el progreso
      shareItem(item, { text: textAllowed ? text.trim() || undefined : undefined, to });
      onClose();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'No se pudo compartir.');
    } finally {
      setSending(false);
    }
  };

  const shareLabel = to ? 'Enviar en privado' : 'Compartir en la sala';
  const title = chosen ? shareLabel : kind ? `Elige: ${ROOM_ITEM_LABEL[kind].toLowerCase()}` : 'Compartir algo';

  return (
    <Modal isOpen onClose={onClose} title={title} maxWidth="md">
      {kind && (
        <button type="button" className={`${ROOM_TEXT_BUTTON} mb-3`} onClick={back}>
          <ChevronLeft aria-hidden="true" />
          Volver
        </button>
      )}

      {!kind && (
        <ul className="-mx-2 space-y-1">
          {ROOM_ITEM_KINDS.map((k) => (
            <li key={k}>
              <button
                type="button"
                onClick={() => pickKind(k)}
                disabled={totals[k] === 0}
                className="flex min-h-16 w-full items-center gap-3.5 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--color-md-surface-container-high)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] [&>svg]:h-5 [&>svg]:w-5">
                  {ROOM_ITEM_ICON[k]}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">{ROOM_ITEM_LABEL[k]}</span>
                  <span className="block text-xs text-[var(--color-md-on-surface-variant)]">{totals[k] === 0 ? KIND_EMPTY[k] : KIND_DESCRIPTION[k]}</span>
                </span>
                {totals[k] > 0 && k !== 'schedule' && <span className="shrink-0 text-sm font-semibold tabular-nums text-[var(--color-md-on-surface-variant)]">{totals[k]}</span>}
                {totals[k] > 0 && <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {kind && !chosen && (
        <>
          {options.length >= SEARCH_FROM && <SearchField value={query} onChange={setQuery} placeholder={KIND_SEARCH[kind]} tonal />}
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--color-md-on-surface-variant)]">{options.length === 0 ? KIND_EMPTY[kind] : `Nada coincide con «${query.trim()}».`}</p>
          ) : (
            <ul className="-mx-2 mt-2 space-y-0.5">
              {filtered.map((option) => (
                <li key={option.id}>
                  <button
                    type="button"
                    disabled={option.disabled}
                    onClick={() => setChosen(option)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors hover:bg-[var(--color-md-surface-container-high)] disabled:opacity-40"
                  >
                    {kind === 'subject' ? (
                      <SubjectBadge icon={option.subject?.icon} color={option.subject?.color} size={36} />
                    ) : (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-surface-container-high)] text-[var(--color-md-primary)] [&>svg]:h-4 [&>svg]:w-4">
                        {ROOM_ITEM_ICON[kind]}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 break-words text-sm font-bold leading-snug text-[var(--color-md-on-surface)]">{option.title}</span>
                      {option.subtitle && <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]"><SubjectText text={option.subtitle} subjects={[option.subject]} /></span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {chosen && kind && (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl bg-[var(--color-md-surface-container-high)] p-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] [&>svg]:h-5 [&>svg]:w-5">
              {ROOM_ITEM_ICON[kind]}
            </span>
            <span className="min-w-0">
              <span className="block text-11px font-bold text-[var(--color-md-primary)]">{ROOM_ITEM_LABEL[kind]}</span>
              <span className="block break-words text-sm font-bold text-[var(--color-md-on-surface)]">{chosen.title}</span>
              {chosen.subtitle && <span className="block break-words text-xs text-[var(--color-md-on-surface-variant)]"><SubjectText text={chosen.subtitle} subjects={[chosen.subject]} /></span>}
            </span>
          </div>
          {textAllowed && (
            <div>
              <label htmlFor="room-attach-text" className="text-xs font-bold text-[var(--color-md-on-surface-variant)]">
                Mensaje (opcional)
              </label>
              <textarea
                id="room-attach-text"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, ROOM_TEXT_MAX))}
                rows={2}
                placeholder="Ej.: es para el parcial del viernes"
                className={`${ROOM_INPUT} mt-1 resize-none`}
              />
              {text.length > ROOM_TEXT_MAX - 50 && (
                <p className="mt-0.5 text-right text-11px font-semibold text-[var(--color-md-on-surface-variant)]">
                  {text.length}/{ROOM_TEXT_MAX}
                </p>
              )}
            </div>
          )}
          <button type="button" className={`${ROOM_FILLED_BUTTON} w-full`} onClick={() => void share()} disabled={sending}>
            {sending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <SendHorizontal aria-hidden="true" />}
            {sending ? 'Preparando…' : shareLabel}
          </button>
        </div>
      )}
    </Modal>
  );
};
