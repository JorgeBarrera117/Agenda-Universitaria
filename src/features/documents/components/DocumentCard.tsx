import React from 'react';
import { ArrowUpRight, FolderSync, Info, Loader2, PencilLine, Share2, Trash2 } from 'lucide-react';
import type { SubjectDocumentItem } from '../../subjects/hooks/useSubjectDocuments';
import type { Subject } from '../../subjects/types';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { PANEL_SELECTED_CLASS } from '../../../shared/components/detail/detailPanel';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import {
  ABOVE_STRETCHED_CLASS,
  CARD_INTERACTIVE_CLASS,
  CARD_SURFACE_CLASS,
  STRETCHED_CARD_BUTTON_CLASS,
} from '../../../shared/styles/surfaces';
import { formatBytes } from '../../../shared/utils/formatBytes';
import { fillWithInk } from '../../../shared/utils/ink';
import { fileFormatOf } from '../utils/fileFormats';

const MENU_ICON = 'h-3.5 w-3.5 text-[var(--color-md-primary)]';

interface DocumentCardProps {
  document: SubjectDocumentItem;
  subject?: Subject;
  dateLabel: string;
  isOpening: boolean;
  /** Su ficha está abierta en el panel lateral (PC). */
  selected?: boolean;
  onOpen: () => void;
  onDetails: () => void;
  onRename: () => void;
  onReassign: () => void;
  onShare: () => void;
  onDelete: () => void;
}

/** Tarjeta de un archivo o enlace: tocarla lo abre; su ficha y lo demás van en ⋮. */
export const DocumentCard: React.FC<DocumentCardProps> = ({
  document: doc,
  subject,
  dateLabel,
  isOpening,
  selected = false,
  onOpen,
  onDetails,
  onRename,
  onReassign,
  onShare,
  onDelete,
}) => {
  const { color, Icon, label } = fileFormatOf(doc.fileExtension, doc.isExternalLink);
  return (
    <article data-context-host className={`${CARD_SURFACE_CLASS} ${CARD_INTERACTIVE_CLASS} content-auto group flex flex-col gap-2.5 p-4 ${selected ? PANEL_SELECTED_CLASS : ''}`} aria-busy={isOpening}>
      {/* Con un nombre largo, el ícono y el ⋮ se quedan arriba, a la altura de los de las tarjetas vecinas */}
      <div className="flex items-start gap-3">
        <span aria-hidden="true" style={fillWithInk(color)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
          {isOpening ? <Loader2 className="h-5 w-5 animate-spin" /> : <Icon className="h-5 w-5" />}
        </span>
        <div className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
          <h3 title={doc.name} className="text-15px font-semibold leading-snug text-[var(--color-md-on-surface)] transition-colors group-hover:text-[var(--color-md-primary)]">
            <button type="button" disabled={isOpening} onClick={onOpen} className={`${STRETCHED_CARD_BUTTON_CLASS} line-clamp-2 [overflow-wrap:anywhere]`}>
              <span className="sr-only">Abrir </span>
              {doc.name}
            </button>
          </h3>
          {/* El color del cuadro ya dice el tipo: aquí basta su nombre, sin otra etiqueta */}
          <p className="mt-0.5 truncate text-13px text-[var(--color-md-on-surface-variant)]">
            {[label, doc.sizeBytes ? formatBytes(doc.sizeBytes) : '', dateLabel].filter(Boolean).join(' · ')}
          </p>
        </div>
        <M3KebabMenu
          ariaLabel={`Opciones de ${doc.name}`}
          title={doc.name}
          subtitle={subject?.name ?? 'Sin materia'}
          accent={subject?.color}
          className={`mt-1 ${ABOVE_STRETCHED_CLASS}`}
          items={[
            { id: 'open', label: 'Abrir', icon: <ArrowUpRight className={MENU_ICON} />, disabled: isOpening, onClick: onOpen },
            { id: 'details', label: 'Ver ficha', icon: <Info className={MENU_ICON} />, onClick: onDetails },
            { id: 'rename', label: 'Cambiar nombre', icon: <PencilLine className={MENU_ICON} />, onClick: onRename },
            { id: 'reassign', label: subject ? 'Cambiar de materia' : 'Elegir materia', icon: <FolderSync className={MENU_ICON} />, onClick: onReassign },
            { id: 'share', label: 'Compartir', icon: <Share2 className={MENU_ICON} />, onClick: onShare },
            { id: 'delete', label: 'Eliminar', icon: <Trash2 className="h-3.5 w-3.5" />, variant: 'destructive', onClick: onDelete },
          ]}
        />
      </div>

      <div className="mt-auto flex items-center justify-between gap-2">
        {subject ? (
          <span className="flex min-w-0 items-center gap-1.5 text-13px font-medium text-[var(--color-md-on-surface-variant)]">
            <SubjectBadge icon={subject.icon} color={subject.color} size="xs" />
            <span className="truncate" title={subject.name}>
              {subject.name}
            </span>
          </span>
        ) : (
          <span className="text-13px text-[var(--color-md-on-surface-variant)]">Sin materia</span>
        )}
        {/* Dice qué hace tocar la tarjeta: abrir el archivo, no su ficha */}
        <button
          type="button"
          disabled={isOpening}
          onClick={onOpen}
          aria-label={`Abrir ${doc.name}`}
          className={`${ABOVE_STRETCHED_CLASS} hit-44 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-secondary-container)] px-3.5 text-xs font-bold text-[var(--color-md-on-secondary-container)] transition-[filter,transform] duration-150 hover:brightness-[0.97] active:scale-95 disabled:opacity-40`}
        >
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          {isOpening ? 'Abriendo…' : 'Abrir'}
        </button>
      </div>
    </article>
  );
};
