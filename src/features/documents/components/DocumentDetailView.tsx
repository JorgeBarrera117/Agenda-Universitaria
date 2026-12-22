import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  Database,
  FileText,
  FolderSync,
  HardDrive,
  Info,
  PencilLine,
  Link as LinkIcon,
  Share2,
  Tag,
  Trash2,
} from 'lucide-react';
import type { SubjectDocumentItem } from '../../subjects/hooks/useSubjectDocuments';
import type { Subject } from '../../subjects/types';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import {
  DetailAction,
  DetailActions,
  DetailChip,
  DetailHero,
  DetailIconTile,
  DetailRow,
  DetailRows,
  DetailScreen,
  DetailSection,
} from '../../../shared/components/detail/DetailKit';
import { Capacitor } from '@capacitor/core';
import { formatBytes } from '../../../shared/utils/formatBytes';
import { CHIP_TEXT_BUTTON_CLASS } from '../../../shared/styles/surfaces';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { fileFormatOf } from '../utils/fileFormats';

export interface DocumentDetailViewProps {
  document: SubjectDocumentItem;
  subject?: Subject;
  onBack: () => void;
  onOpen: (doc: SubjectDocumentItem) => Promise<void>;
  onShare: (doc: SubjectDocumentItem) => void;
  onRequestRename: (doc: SubjectDocumentItem) => void;
  onRequestReassign: (doc: SubjectDocumentItem) => void;
  onRequestDelete: (doc: SubjectDocumentItem) => void;
  onShowToast: (msg: string) => void;
}

const ROW_ICON = 'h-[18px] w-[18px]';

/**
 * Ficha de un archivo o enlace (mismo patrón que las demás fichas): lo principal es abrirlo, así que
 * «Abrir» es la acción destacada; compartir va al lado y cambiar de materia o eliminar en ⋮. Los
 * datos técnicos (MIME, rutas) quedan plegados al final porque casi nunca hacen falta.
 */
export const DocumentDetailView: React.FC<DocumentDetailViewProps> = ({
  document: doc,
  subject,
  onBack,
  onOpen,
  onShare,
  onRequestRename,
  onRequestReassign,
  onRequestDelete,
  onShowToast,
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isOpening, setIsOpening] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    },
    []
  );

  const copy = (text: string, fieldKey: string) => {
    void navigator.clipboard.writeText(text).then(
      () => {
        setCopiedField(fieldKey);
        onShowToast('Copiado.');
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedField(null), 2000);
      },
      () => onShowToast('No se pudo copiar.')
    );
  };

  const open = async () => {
    setIsOpening(true);
    try {
      await onOpen(doc);
    } finally {
      setIsOpening(false);
    }
  };

  const { color, Icon, label } = fileFormatOf(doc.fileExtension, doc.isExternalLink);
  const formatter = useTimeFormatter();
  const added = new Date(doc.createdAt);
  const addedTime = formatter.time(`${String(added.getHours()).padStart(2, '0')}:${String(added.getMinutes()).padStart(2, '0')}`);
  const size = doc.sizeBytes ? formatBytes(doc.sizeBytes) : null;
  const isLink = Boolean(doc.isExternalLink);
  const androidInternalPath = `/data/user/0/com.agenda.universitaria/files/documents/${doc.id}.${doc.fileExtension || 'bin'}`;
  const androidContentUri = `content://com.agenda.universitaria.fileprovider/external_files/${doc.name}`;

  const copyButton = (text: string, key: string, label: string) => (
    <button
      type="button"
      onClick={() => copy(text, key)}
      aria-label={`Copiar ${label}`}
      title="Copiar"
      className="hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-primary)]/10"
    >
      {copiedField === key ? <Check className="h-4 w-4 stroke-[2.6]" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
    </button>
  );

  return (
    <DetailScreen
      title={isLink ? 'Enlace' : 'Archivo'}
      subtitle={subject?.name ?? 'Archivos'}
      onBack={onBack}
      backLabel="Volver a Archivos"
      actions={
        <M3KebabMenu
          ariaLabel="Más opciones"
          title={doc.name}
          subtitle={subject?.name ?? 'Sin materia'}
          accent={subject?.color}
          items={[
            {
              id: 'rename',
              label: 'Cambiar nombre',
              icon: <PencilLine className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
              onClick: () => onRequestRename(doc),
            },
            {
              id: 'reassign',
              label: subject ? 'Cambiar de materia' : 'Elegir materia',
              icon: <FolderSync className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
              onClick: () => onRequestReassign(doc),
            },
            {
              id: 'delete',
              label: 'Eliminar',
              icon: <Trash2 className="h-3.5 w-3.5" />,
              variant: 'destructive' as const,
              onClick: () => onRequestDelete(doc),
            },
          ]}
        />
      }
    >
      <DetailHero
        color={subject?.color}
        titleId="document-detail-title"
        leading={
          <DetailIconTile color={color}>
            <Icon className="h-7 w-7 stroke-[2.2]" />
          </DetailIconTile>
        }
        kicker={label}
        title={doc.name}
        chips={size ? <DetailChip icon={<HardDrive className="h-3 w-3 shrink-0" aria-hidden="true" />}>{size}</DetailChip> : undefined}
        actions={
          <DetailActions>
            <DetailAction
              variant="primary"
              icon={<ArrowUpRight className="h-4 w-4 stroke-[2.4]" aria-hidden="true" />}
              label={isOpening ? 'Abriendo…' : 'Abrir'}
              busy={isOpening}
              onClick={() => void open()}
            />
            <DetailAction
              icon={<Share2 className="h-4 w-4" aria-hidden="true" />}
              label="Compartir"
              onClick={() => onShare(doc)}
            />
          </DetailActions>
        }
      />

      <DetailSection icon={<Info className="h-4 w-4" />} title="Detalles">
        <DetailRows>
          <DetailRow
            icon={<Tag className={ROW_ICON} />}
            leading={subject ? <SubjectBadge icon={subject.icon} color={subject.color} size="lg" /> : undefined}
            label="Materia"
            value={
              subject ? (
                <span className="font-bold">{subject.name}</span>
              ) : (
                'Sin materia'
              )
            }
            trailing={
              <button type="button" onClick={() => onRequestReassign(doc)} className={`${CHIP_TEXT_BUTTON_CLASS} shrink-0`}>
                {subject ? 'Cambiar' : 'Elegir'}
              </button>
            }
          />
          <DetailRow
            icon={<CalendarDays className={ROW_ICON} />}
            label="Agregado"
            value={`${added.toLocaleDateString('es-ES', { dateStyle: 'long' })}, ${addedTime}`}
          />
          {isLink && doc.externalUrl && (
            <DetailRow
              icon={<LinkIcon className={ROW_ICON} />}
              label="Dirección"
              value={<span className="break-all">{doc.externalUrl}</span>}
              trailing={copyButton(doc.externalUrl, 'url', 'la dirección')}
            />
          )}
        </DetailRows>
      </DetailSection>

      {/* Datos técnicos plegados: útiles a veces, ruido casi siempre */}
      {!isLink && (
        <details className="group md-card rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] shadow-xs">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-3xl px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">
              <Database className="h-4 w-4 text-[var(--color-md-primary)]" aria-hidden="true" />
              Información técnica
            </span>
            <ChevronDown
              className="h-4 w-4 text-[var(--color-md-on-surface-variant)] transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="px-4 pb-3 sm:px-5">
            <DetailRows>
              <DetailRow
                icon={<FileText className={ROW_ICON} />}
                label="Tipo de archivo"
                value={<span className="font-mono text-xs">{doc.mimeType}</span>}
                trailing={copyButton(doc.mimeType, 'mime', 'el tipo de archivo')}
              />
              <DetailRow
                icon={<Database className={ROW_ICON} />}
                label="Dónde está guardado"
                value="En este dispositivo, dentro de la app"
              />
              {/* Rutas propias de Android: en el navegador y en Windows no existen */}
              {Capacitor.isNativePlatform() && (
                <>
                  <DetailRow
                    icon={<HardDrive className={ROW_ICON} />}
                    label="Ruta en Android"
                    value={<span className="break-all font-mono text-xs">{androidInternalPath}</span>}
                    trailing={copyButton(androidInternalPath, 'path', 'la ruta')}
                  />
                  <DetailRow
                    icon={<LinkIcon className={ROW_ICON} />}
                    label="URI de FileProvider"
                    value={<span className="break-all font-mono text-xs">{androidContentUri}</span>}
                    trailing={copyButton(androidContentUri, 'uri', 'la URI')}
                  />
                </>
              )}
            </DetailRows>
          </div>
        </details>
      )}
    </DetailScreen>
  );
};
