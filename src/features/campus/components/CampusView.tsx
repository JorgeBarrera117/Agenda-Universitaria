import React, { useState } from 'react';
import { BellRing, BookOpen, CalendarClock, CalendarX, CheckCheck, FileUp, GraduationCap, Link2, List, RefreshCw, Settings, Sparkles } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { EmptyState } from '../../../shared/components/EmptyState';
import { ListToolbar } from '../../../shared/components/ListToolbar';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { SearchField } from '../../../shared/components/SearchField';
import { useWideHeader } from '../../../shared/components/headerTools';
import { SectionHeader, SECTION_SECONDARY_BUTTON } from '../../../shared/components/SectionHeader';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { CHIP_ROW_CLASS, LIST_HEADER_CLASS, SECTION_SPLIT_CLASS } from '../../../shared/styles/surfaces';
import { comparableName } from '../../../shared/utils/comparableName';
import { toDateKey } from '../../../shared/utils/calendarDates';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { relativeDayLabel } from '../../agenda/utils/agendaDates';
import { SettingsPaperBlock } from '../../settings/components/SettingsPrimitives';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { groupNewsByDay, useCampusNews, type CampusNewsItem } from '../hooks/useCampusNews';
import { syncCampusNow } from '../hooks/useCampusAutoSync';
import { updateCampusBackgroundWatch } from '../services/campusBackgroundWatch';
import { isCampusLinkSupported } from '../services/campusDownload';
import { campusAutoState, type CampusAutoState } from '../utils/campusAuto';
import { CampusNewsCard } from './CampusNewsCard';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';

interface CampusViewProps {
  /** Abre la ficha del evento en la Agenda; al volver, regresa aquí. */
  onOpenEvent: (eventId: string) => void;
  /** Abre Ajustes → Campus virtual. */
  onOpenSettings: () => void;
  /** Igual, ya puesto en «con el enlace». */
  onConnectLink: () => void;
}

type Filter = 'all' | 'unread' | 'new' | 'moved' | 'gone';

const FILTERS: { value: Filter; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: 'all', label: 'Todo', icon: List },
  { value: 'unread', label: 'Sin leer', icon: BellRing },
  { value: 'new', label: 'Nuevas', icon: Sparkles },
  { value: 'moved', label: 'Cambios de fecha', icon: CalendarClock },
  { value: 'gone', label: 'Retiradas', icon: CalendarX },
];

const matches = ({ news }: CampusNewsItem, filter: Filter): boolean => {
  if (filter === 'all') return true;
  if (filter === 'unread') return !news.readAt;
  // «Volvió al campus» va con lo nuevo: otra vez hay algo que hacer
  return news.kind === filter || (filter === 'new' && news.kind === 'back');
};

/** Si se actualiza solo, junto a la última vez. */
const AUTO_TEXT: Record<Exclude<CampusAutoState, 'unused'>, string> = {
  working: 'Se actualiza sola al abrir la app y cada hora.',
  noLink: 'No se actualiza sola: falta el enlace del calendario.',
  failing: 'Desde entonces no se ha podido actualizar.',
  manual: 'En el navegador no se actualiza sola: importa un archivo nuevo de vez en cuando.',
};

/**
 * Bandeja del campus (ADR 048): qué apareció, qué cambió de fecha y qué se retiró en cada lectura del
 * calendario. No es otra agenda: tocar una novedad abre su ficha en la Agenda.
 */
export const CampusView: React.FC<CampusViewProps> = ({ onOpenEvent, onOpenSettings, onConnectLink }) => {
  const inbox = useCampusNews();
  const todayKey = useTodayKey();
  const { time: formatTime } = useTimeFormatter();
  const [filter, setFilter] = useState<Filter>('all');
  const wideHeader = useWideHeader();
  const [search, setSearch] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; action?: ToastAction } | null>(null);

  if (!inbox.loaded) return null;

  const { connection, items } = inbox;
  const hasLink = Boolean(connection?.url) && isCampusLinkSupported();
  const state = campusAutoState({ connection, hasActivities: inbox.hasActivities, linkSupported: isCampusLinkSupported() });
  const unread = items.filter(({ news }) => !news.readAt);
  const query = wideHeader ? comparableName(search) : '';
  const days = groupNewsByDay(
    items.filter((item) => matches(item, filter) && (!query || comparableName(`${item.news.title} ${item.subject?.name ?? ''} ${item.news.course}`).includes(query)))
  );

  const sync = async () => {
    setError(null);
    // Un «no hay novedades» anterior no puede quedar junto a las que lleguen ahora
    setToast(null);
    setIsSyncing(true);
    try {
      const result = await syncCampusNow(true);
      void updateCampusBackgroundWatch();
      // null: ya se estaba actualizando sola
      if (result && result.created.length + result.changes === 0) setToast({ text: 'No hay novedades: ya estaba al día.' });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo leer el calendario del campus.');
    } finally {
      setIsSyncing(false);
    }
  };

  const open = (item: CampusNewsItem) => {
    void inbox.markRead([item.news.id]);
    if (item.event) onOpenEvent(item.event.id);
    else setToast({ text: 'Eliminaste esa actividad de tu agenda.' });
  };

  const markAllRead = () => {
    const ids = unread.map(({ news }) => news.id);
    void inbox.markRead(ids).then(() =>
      setToast({
        text: ids.length === 1 ? '1 novedad leída.' : `${ids.length} novedades leídas.`,
        action: { label: 'Deshacer', onClick: () => void inbox.markRead(ids, false) },
      })
    );
  };

  const last = connection?.lastImportAt ? new Date(connection.lastImportAt) : null;
  const lastLabel = last
    ? `${relativeDayLabel(toDateKey(last), todayKey).toLowerCase()}, ${formatTime(`${String(last.getHours()).padStart(2, '0')}:${String(last.getMinutes()).padStart(2, '0')}`)}`
    : null;

  /** La acción de este equipo: actualizar con el enlace, importar otro archivo o conectar. */
  const action = hasLink ? (
    <Button variant="primary" size="sm" isLoading={isSyncing} icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />} onClick={() => void sync()}>
      Actualizar ahora
    </Button>
  ) : state === 'noLink' ? (
    <Button variant="primary" size="sm" icon={<Link2 className="h-4 w-4" aria-hidden="true" />} onClick={onConnectLink}>
      Conectar con el enlace
    </Button>
  ) : lastLabel ? (
    <Button variant="primary" size="sm" icon={<FileUp className="h-4 w-4" aria-hidden="true" />} onClick={onOpenSettings}>
      Importar otro archivo
    </Button>
  ) : (
    <Button variant="primary" size="sm" icon={<Link2 className="h-4 w-4" aria-hidden="true" />} onClick={onOpenSettings}>
      Conectar mi campus
    </Button>
  );

  const filterChips = (
    <ScrollRow className={CHIP_ROW_CLASS} role="group" aria-label="Filtrar novedades">
      {FILTERS.map(({ value, label, icon: Icon }) => (
        <ChoiceChip
          key={value}
          selected={filter === value}
          onClick={() => setFilter(value)}
          icon={<Icon className="h-4 w-4" aria-hidden="true" />}
          count={value === 'unread' && unread.length > 0 ? unread.length : undefined}
        >
          {label}
        </ChoiceChip>
      ))}
    </ScrollRow>
  );

  return (
    <div className="glass-legible w-full space-y-3.5">
      <ContextualToast message={toast?.text ?? null} action={toast?.action} bottomOffset="nav" onClose={() => setToast(null)} />

      <SectionHeader
        areaColor={AREA_COLOR.agenda}
        title="Campus"
        subtitle="Lo nuevo, lo que cambió de fecha y lo que se retiró en tu campus."
        secondaryOnPhone
        secondary={
          unread.length > 0 ? (
            <button type="button" onClick={markAllRead} className={SECTION_SECONDARY_BUTTON}>
              <CheckCheck aria-hidden="true" />
              Marcar todo como leído
            </button>
          ) : undefined
        }
        pinTools
        tools={
          // En la PC, buscar y filtrar van en la cabecera (ADR 066); en el teléfono, los filtros sobre la lista
          wideHeader && items.length > 0 ? (
            <ListToolbar
              search={<SearchField value={search} onChange={setSearch} results={days.reduce((sum, day) => sum + day.items.length, 0)} placeholder="Buscar en las novedades" ariaLabel="Buscar novedades por título o curso" />}
              filters={filterChips}
            />
          ) : undefined
        }
      />

      <div className={`${SECTION_SPLIT_CLASS} lg:items-start`}>
        <div className="lg:sticky lg:top-[calc(6rem+var(--pinned-tools,0px))] lg:order-2">
          <SettingsPaperBlock
            icon={<GraduationCap />}
            title="Tu campus"
            subtitle={
              state === 'unused'
                ? 'Este equipo todavía no ha leído el calendario del campus.'
                : `${lastLabel ? `Última actualización: ${lastLabel}. ` : ''}${AUTO_TEXT[state]}`
            }
            aside={
              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Ajustes del campus"
                title="Ajustes del campus"
                className="-mr-1 flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/[0.08] active:scale-95"
              >
                <Settings className="h-5 w-5" aria-hidden="true" />
              </button>
            }
          >
            {error && (
              <p role="alert" className="rounded-xl bg-[var(--color-md-error-container)] px-3 py-2 text-xs font-medium text-[var(--color-md-on-error-container)]">
                {error}
              </p>
            )}
            {(items.length > 0 || inbox.unmatchedCourses > 0) && (
              <div className="flex flex-wrap gap-2">
                {/* Con la bandeja vacía, la acción va en el aviso de «sin novedades»: una sola vez */}
                {items.length > 0 && action}
                {inbox.unmatchedCourses > 0 && (
                  <Button variant="secondary" size="sm" icon={<BookOpen className="h-4 w-4" aria-hidden="true" />} onClick={onOpenSettings}>
                    {inbox.unmatchedCourses === 1 ? '1 curso sin materia' : `${inbox.unmatchedCourses} cursos sin materia`}
                  </Button>
                )}
              </div>
            )}
          </SettingsPaperBlock>
        </div>

        <div className="min-w-0 space-y-3.5 lg:order-1">
          {items.length === 0 ? (
            <EmptyState
              icon={<GraduationCap />}
              title={lastLabel ? 'Sin novedades del campus' : 'Conecta tu campus'}
              description={
                lastLabel
                  ? 'Cuando aparezca una actividad, cambie de fecha o se retire, lo verás aquí. Lo que ya tenías está en tu agenda.'
                  : 'Así verás aquí lo que publiquen tus profesores y lo que cambie de fecha.'
              }
              action={action}
            />
          ) : (
            <>
              {!wideHeader && filterChips}

              {days.length === 0 ? (
                <EmptyState
                  icon={<CheckCheck />}
                  title={query ? 'Ninguna novedad coincide' : filter === 'unread' ? 'Ya leíste todo' : 'Nada con este filtro'}
                  action={
                    <Button variant="secondary" size="sm" icon={<List className="h-4 w-4" aria-hidden="true" />} onClick={() => { setFilter('all'); setSearch(''); }}>
                      Ver todas las novedades
                    </Button>
                  }
                />
              ) : (
                days.map((day) => (
                  <section key={day.dateKey} aria-label={relativeDayLabel(day.dateKey, todayKey)} className="space-y-2.5">
                    <div className={LIST_HEADER_CLASS}>
                      <h3 className="text-13px font-bold text-[var(--color-md-on-surface)]">{relativeDayLabel(day.dateKey, todayKey).replace(/^./, (c) => c.toUpperCase())}</h3>
                      <span className="text-xs text-[var(--color-md-on-surface-variant)]">{day.items.length === 1 ? '1 novedad' : `${day.items.length} novedades`}</span>
                    </div>
                    <ul className="space-y-2.5">
                      {day.items.map((item) => (
                        <li key={item.news.id}>
                          <CampusNewsCard
                            item={item}
                            todayKey={todayKey}
                            formatTime={formatTime}
                            onOpen={open}
                            onMarkRead={(target) => void inbox.markRead([target.news.id])}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
