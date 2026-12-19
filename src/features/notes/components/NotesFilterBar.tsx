import React from 'react';
import { ArrowUpDown, Check, LayoutGrid, List as ListIcon } from 'lucide-react';
import { StickyToolbar } from '../../../shared/components/StickyToolbar';
import { SearchField } from '../../../shared/components/SearchField';
import { M3Select } from '../../../shared/components/M3Select';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { filterChipClass } from '../../../shared/styles/surfaces';
import { SubjectIcon } from '../../subjects/components/SubjectIcon';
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
  subjects: Subject[];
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
  subjects,
}) => (
  <>
    <StickyToolbar className="lg:max-w-3xl">
      <ScrollRow className="flex items-center gap-2">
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
            { value: 'updatedAt', label: 'Modificación' },
            { value: 'createdAt', label: 'Fecha' },
            { value: 'title', label: 'Alfabético (A-Z)' },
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
      </ScrollRow>
    </StickyToolbar>

    <div className="flex items-center sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible py-0.5 px-0.5 pr-8 sm:pr-0.5 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] sm:[mask-image:none] scrollbar-none select-none">
      {[
        { id: 'all', name: `Todos (${notesCount})`, color: undefined, icon: undefined },
        { id: PERSONAL_CHOICE, name: PERSONAL_CATEGORY.name, color: PERSONAL_CATEGORY.color, icon: PERSONAL_CATEGORY.icon },
        ...subjects.map((sub) => ({ id: sub.id, name: sub.name, color: sub.color, icon: sub.icon })),
      ].map((chip) => {
        const isSelected = selectedSubjectId === chip.id;
        return (
          <button
            key={chip.id}
            type="button"
            onClick={() => onSelectSubject(chip.id)}
            aria-pressed={isSelected}
            className={`${filterChipClass(isSelected)} ${chip.color ? 'pl-2' : ''}`}
          >
            {chip.color && (
              <span
                aria-hidden="true"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px]"
                style={{ backgroundColor: chip.color }}
              >
                <SubjectIcon icon={chip.icon} className="h-3 w-3 text-white" />
              </span>
            )}
            <span className="max-w-[160px] truncate sm:max-w-none">{chip.name}</span>
            {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  </>
);
