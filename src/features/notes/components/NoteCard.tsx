import React from 'react';
import { BookOpen, Camera, Clock, Edit2, Mic, Share2, Tags, Trash2 } from 'lucide-react';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { ABOVE_STRETCHED_CLASS, CARD_INTERACTIVE_CLASS, CARD_SURFACE_CLASS, STRETCHED_CARD_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import type { Note } from '../types';
import type { NotePreviewData } from '../utils/notePreview';
import type { NoteCategory } from '../utils/personalNotes';

interface NoteCardProps {
  note: Note;
  category: NoteCategory;
  preview: NotePreviewData;
  imageCount: number;
  audioCount: number;
  layout: 'grid' | 'list';
  /** Fecha por la que está ordenada la lista (creación o edición), ya en palabras: «Hoy», «3 nov». */
  dateLabel: string;
  onRead: (note: Note) => void;
  onEdit: (note: Note) => void;
  /** Nombre, materia y etiquetas, sin abrir el apunte. */
  onEditDetails: (note: Note) => void;
  onShare: (note: Note) => void;
  onDelete: (note: Note) => void;
}

/**
 * Tarjeta de apunte reutilizable para vista en cuadrícula y en lista (ADR 020 / NoteCard nativa).
 */
export const NoteCard: React.FC<NoteCardProps> = ({
  note,
  category,
  preview,
  imageCount,
  audioCount,
  layout,
  dateLabel,
  onRead,
  onEdit,
  onEditDetails,
  onShare,
  onDelete,
}) => {
  const title = note.title || 'Apunte sin título';
  // Toda la tarjeta abre el apunte, también con el teclado
  const titleButton = (
    <button type="button" onClick={() => onRead(note)} className={`${STRETCHED_CARD_BUTTON_CLASS} line-clamp-2 [overflow-wrap:anywhere]`}>
      {title}
    </button>
  );

  const menuItems = [
    {
      id: 'read',
      label: 'Leer apunte',
      icon: <BookOpen className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
      variant: 'primary' as const,
      onClick: () => onRead(note),
    },
    {
      id: 'edit',
      label: 'Editar apunte',
      icon: <Edit2 className="w-3.5 h-3.5" />,
      onClick: () => onEdit(note),
    },
    {
      id: 'details',
      label: 'Nombre y materia',
      icon: <Tags className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
      onClick: () => onEditDetails(note),
    },
    {
      id: 'share',
      label: 'Compartir apunte',
      icon: <Share2 className="w-3.5 h-3.5 text-[var(--color-md-primary)]" />,
      onClick: () => onShare(note),
    },
    {
      id: 'delete',
      label: 'Eliminar apunte',
      icon: <Trash2 className="w-3.5 h-3.5" />,
      variant: 'destructive' as const,
      onClick: () => onDelete(note),
    },
  ];

  if (layout === 'list') {
    const tags = (note.tags ?? []).slice(0, 4);
    return (
      <div
        className={`${CARD_SURFACE_CLASS} ${CARD_INTERACTIVE_CLASS} content-auto [contain-intrinsic-size:auto_96px] flex items-start gap-3 py-3.5 pl-4 pr-1 group`}
      >
        <SubjectBadge icon={category.icon} color={category.color} size="lg" />

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="text-[17px] font-semibold leading-snug text-[var(--color-md-on-surface)] transition-colors group-hover:text-[var(--color-md-primary)]">
            {titleButton}
          </h3>
          <div className="flex items-center gap-1.5 text-13px text-[var(--color-md-on-surface-variant)]">
            <span className="min-w-0 truncate">
              {category.name} · {dateLabel}
            </span>
            {imageCount > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-md-surface-container-high)] px-1.5 py-0.5 text-xs font-semibold">
                <Camera className="h-3 w-3" aria-hidden="true" />
                {imageCount}
                <span className="sr-only">fotos</span>
              </span>
            )}
            {audioCount > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-md-surface-container-high)] px-1.5 py-0.5 text-xs font-semibold">
                <Mic className="h-3 w-3" aria-hidden="true" />
                {audioCount}
                <span className="sr-only">notas de voz</span>
              </span>
            )}
          </div>
          {preview.hasText && (
            <p className="line-clamp-2 text-sm leading-[19px] text-[var(--color-md-on-surface-variant)]">{preview.cleanText}</p>
          )}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {tags.map((tag) => (
                <span key={tag} className="max-w-full truncate rounded-full bg-[var(--color-md-surface-container-high)] px-2 py-0.5 text-xs font-medium text-[var(--color-md-on-surface-variant)]">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        <M3KebabMenu
          ariaLabel={`Opciones de ${title}`}
          title={title}
          subtitle={category.name}
          accent={category.color}
          className={`shrink-0 ${ABOVE_STRETCHED_CLASS}`}
          items={menuItems}
        />
      </div>
    );
  }

  return (
    <div
      className={`${CARD_SURFACE_CLASS} ${CARD_INTERACTIVE_CLASS} content-auto flex flex-col gap-1.5 pb-3 pl-3 pr-1 pt-2 group`}
    >
      <div className="flex items-center gap-1.5">
        <SubjectBadge icon={category.icon} color={category.color} size={26} />
        <span className="line-clamp-2 min-w-0 flex-1 text-xs font-semibold leading-[15px] text-[var(--color-md-on-surface-variant)]" title={category.name}>
          {category.name}
        </span>

        <M3KebabMenu
          ariaLabel={`Opciones de ${title}`}
          title={title}
          subtitle={category.name}
          accent={category.color}
          className={ABOVE_STRETCHED_CLASS}
          items={menuItems}
        />
      </div>

      <h3 title={title} className="mr-2 text-base font-semibold leading-5 text-[var(--color-md-on-surface)] group-hover:text-[var(--color-md-primary)] transition-colors">
        {titleButton}
      </h3>

      {/* Las fichas de una fila miden lo mismo: lo que no usan el título o las etiquetas lo ocupa la vista
          previa (grow), en vez de quedar en blanco (ADR 062) */}
      {preview.coverImageUrl ? (
        // La foto queda encima del botón estirado: sin esto, tocarla no abría el apunte
        <div className="pointer-events-none relative mr-2 aspect-[4/3] grow overflow-hidden rounded-xl bg-[var(--color-md-surface-container)]">
          <img
            src={preview.coverImageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
          />
          <div className="absolute top-1 left-1 flex items-center gap-1">
            {imageCount > 0 && (
              <span className="inline-flex items-center gap-0.5 text-11px font-bold text-[var(--color-md-on-secondary-container)] bg-[var(--color-md-secondary-container)] px-1 py-0.5 rounded shadow-2xs">
                <Camera className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{imageCount}</span>
                <span className="sr-only">fotos</span>
              </span>
            )}
            {audioCount > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-[var(--color-md-primary-container)] px-1 py-0.5 text-11px font-bold text-[var(--color-md-on-primary-container)] shadow-2xs">
                <Mic className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{audioCount}</span>
                <span className="sr-only">notas de voz</span>
              </span>
            )}
          </div>
          {preview.hasText && (
            <div className="absolute inset-x-0 bottom-0 bg-[var(--color-md-card-bg)]/95 px-[7px] py-1">
              <p className="text-11px leading-4 text-[var(--color-md-on-surface)] line-clamp-2">
                {preview.cleanText}
              </p>
            </div>
          )}
        </div>
      ) : (
        // En PC, 4:3 dejaba un recuadro casi vacío: ahí mide lo que sus cuatro renglones
        <div className="mr-2 flex aspect-[4/3] grow select-none flex-col sm:aspect-auto sm:min-h-[92px] gap-1 overflow-hidden rounded-xl bg-[var(--color-md-surface-container)] p-2.5">
          <p
            className={`min-h-0 text-13px leading-[18px] text-[var(--color-md-on-surface-variant)] ${
              // Con fotos o notas de voz, un renglón menos: el cuarto quedaba cortado a la mitad
              imageCount > 0 || audioCount > 0 ? 'line-clamp-3' : 'line-clamp-4'
            } ${preview.hasText ? '' : 'italic'}`}
          >
            {preview.cleanText}
          </p>
          {(imageCount > 0 || audioCount > 0) && (
            <div className="mt-auto flex items-center gap-1">
              {imageCount > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-[var(--color-md-surface-container-high)] px-1.5 py-0.5 text-11px text-[var(--color-md-on-surface)]">
                  <Camera className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{imageCount}</span>
                  <span className="sr-only">fotos</span>
                </span>
              )}
              {audioCount > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-[var(--color-md-primary-container)] px-1.5 py-0.5 text-11px font-bold text-[var(--color-md-on-primary-container)]">
                  <Mic className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{audioCount}</span>
                  <span className="sr-only">notas de voz</span>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {(note.tags ?? []).length > 0 && (
        <div className="mr-2 flex flex-wrap items-center gap-1">
          {(note.tags ?? []).slice(0, 3).map((tag) => (
            <span key={tag} className="min-w-0 max-w-full truncate rounded-full bg-[var(--color-md-surface-container-high)] px-2 py-0.5 text-xs font-medium text-[var(--color-md-on-surface-variant)]">
              #{tag}
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-1 text-xs text-[var(--color-md-on-surface-variant)]">
        <Clock className="h-[13px] w-[13px] shrink-0" aria-hidden="true" />
        <span className="truncate tabular-nums">{dateLabel}</span>
      </div>
    </div>
  );
};
