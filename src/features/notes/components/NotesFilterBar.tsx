import React from 'react';
import { ArrowDownAZ, ArrowUpDown, CalendarPlus, Hash, LayoutGrid, List as ListIcon, PencilLine } from 'lucide-react';
import { StickyToolbar } from '../../../shared/components/StickyToolbar';
import { SearchField } from '../../../shared/components/SearchField';
import { M3Select } from '../../../shared/components/M3Select';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { CHIP_ROW_CLASS } from '../../../shared/styles/surfaces';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';
import { PERSONAL_CATEGORY, PERSONAL_CHOICE } from '../utils/personalNotes';

export type NotesSortBy = 'updatedAt' | 'createdAt' | 'title';
export type NotesGalleryLayout = 'grid' | 'list';

interface NotesFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortBy: NotesSortBy;
  onSortChange: (value: NotesSortBy) => void;
  galleryLayout: NotesGalleryLayout;
  onToggleLayout: () => void;
  selectedSubjectId: string;
  onSelectSubject: (id: string) => void;
  notesCount: number;
  /** Apuntes de cada materia (y de «Personal»): cuántos verás al tocar el filtro. */
  countsBySubject: ReadonlyMap<string, number>;
  /** Materias por orden alfabético (en curso y, después, las del historial). */
  subjects: Subject[];
  /** Etiquetas que se proponen mientras se escribe «#…» en la búsqueda. */
  suggestedTags: string[];
  onPickTag: (tag: string) => void;
}

/**
 * Barra fija de búsqueda, orden, vista (cuadrícula/lista) y fila de filtros por materia en Apuntes.
 */
export const NotesFilterBar: React.FC<NotesFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  galleryLayout,
  onToggleLayout,
  selectedSubjectId,
  onSelectSubject,
  notesCount,
  countsBySubject,
  subjects,
  suggestedTags,
  onPickTag,
}) => {
  // Solo los filtros que muestran algo (ley de Hick); el elegido se queda aunque ya no tenga apuntes
  const chips = [
    { id: PERSONAL_CHOICE, name: PERSONAL_CATEGORY.name, color: PERSONAL_CATEGORY.color, icon: PERSONAL_CATEGORY.icon as string | undefined },
    ...subjects.map((sub) => ({ id: sub.id, name: sub.name, color: sub.color, icon: sub.icon })),
  ].filter((chip) => countsBySubject.has(chip.id) || chip.id === selectedSubjectId);
  return (
  <>
    <StickyToolbar className="lg:max-w-3xl">
      <div className="flex items-center gap-2">
        <SearchField
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Buscar o #etiqueta"
          ariaLabel="Buscar apuntes por título, contenido o #etiqueta"
          className="min-w-0 flex-1"
          shape="square"
        />
        <M3Select<NotesSortBy>
          variant="icon"
          menuAlign="right"
          value={sortBy}
          onChange={onSortChange}
          className="shrink-0"
          leadingIcon={<ArrowUpDown aria-hidden="true" />}
          placeholder="Ordenar apuntes por"
          options={[
            { value: 'updatedAt', label: 'Editados hace poco', icon: <PencilLine className="h-4 w-4 shrink-0" aria-hidden="true" /> },
            { value: 'createdAt', label: 'Creados hace poco', icon: <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden="true" /> },
            { value: 'title', label: 'Nombre A-Z', icon: <ArrowDownAZ className="h-4 w-4 shrink-0" aria-hidden="true" /> },
          ]}
        />
        <button
          type="button"
          onClick={onToggleLayout}
          aria-label={galleryLayout === 'grid' ? 'Cambiar a vista de lista' : 'Cambiar a vista de cuadrícula'}
          title={galleryLayout === 'grid' ? 'Vista de lista' : 'Vista de cuadrícula'}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-md-card-bg)] text-[var(--color-md-on-surface)] shadow-2xs soft:shadow-[var(--md-elevation-soft)] transition-[background-color,transform] duration-150 active:scale-95 sm:h-[52px] sm:w-[52px]"
        >
          {galleryLayout === 'grid' ? <ListIcon className="h-5 w-5" aria-hidden="true" /> : <LayoutGrid className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
    </StickyToolbar>

    {suggestedTags.length > 0 ? (
      <ScrollRow className={CHIP_ROW_CLASS} role="group" aria-label="Etiquetas">
        {suggestedTags.map((tag) => (
          <ChoiceChip key={tag} selected={false} onClick={() => onPickTag(tag)} icon={<Hash className="h-4 w-4" aria-hidden="true" />}>
            {tag}
          </ChoiceChip>
        ))}
      </ScrollRow>
    ) : (
      // Con una sola materia, «Todos» y ella muestran lo mismo: no hay nada que filtrar
      (chips.length > 1 || selectedSubjectId !== 'all') && (
        <ScrollRow className={CHIP_ROW_CLASS} role="group" aria-label="Filtrar por materia">
          <ChoiceChip selected={selectedSubjectId === 'all'} onClick={() => onSelectSubject('all')} count={notesCount}>
            Todos
          </ChoiceChip>
          {chips.map((chip) => (
            <ChoiceChip
              key={chip.id}
              selected={selectedSubjectId === chip.id}
              onClick={() => onSelectSubject(chip.id)}
              icon={<SubjectBadge icon={chip.icon} color={chip.color} size="select" />}
              count={countsBySubject.get(chip.id)}
            >
              {chip.name}
            </ChoiceChip>
          ))}
        </ScrollRow>
      )
    )}
  </>
  );
};
