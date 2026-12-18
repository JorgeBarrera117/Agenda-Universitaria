import React from 'react';
import {
  BookOpen,
  ChevronRight,
  Contact,
  FileOutput,
  FileText,
  Link2,
  MessageSquareText,
  Paperclip,
  QrCode,
  Radio,
  ScanQrCode,
  Share2,
  UserRound,
} from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { AGENDA_TYPE_LABEL } from '../../agenda/types';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import { longDayLabel } from '../../agenda/utils/agendaDates';
import type { TimeFormat } from '../../settings/types';
import type { ShareTarget } from '../state/shareHubStore';

interface ItemShareSheetProps {
  target: ShareTarget;
  timeFormat?: TimeFormat;
  subjectName?: string;
  slotCount?: number;
  professorSubjects?: string[];
  onShareQr: () => void;
  canScanToPc?: boolean;
  onSendToPcQr?: () => void;
  onSendToRoom: () => void;
  onShareExternal: () => void;
  onShareAsText?: () => void;
  onShareVCard?: () => void;
  onExportDocument?: () => void;
  onDismiss: () => void;
}

function sheetMeta(
  target: ShareTarget,
  timeFormat: TimeFormat | undefined,
  subjectName: string | undefined,
  slotCount: number,
  professorSubjects: string[]
): { sheetTitle: string; icon: React.ReactNode; heading: string; subtitle: string; externalHint: string } {
  switch (target.kind) {
    case 'event': {
      const ev = target.event;
      const dateStr = [
        AGENDA_TYPE_LABEL[ev.type],
        longDayLabel(ev.date),
        ev.time ? formatClockTime(ev.time, timeFormat) : undefined,
        subjectName,
      ]
        .filter(Boolean)
        .join(' · ');
      return {
        sheetTitle: `Compartir ${AGENDA_TYPE_LABEL[ev.type].toLowerCase()}`,
        icon: <AgendaTypeIcon type={ev.type} className="h-5 w-5" />,
        heading: ev.title,
        subtitle: dateStr,
        externalHint: 'WhatsApp, Drive, correo… (.agevent).',
      };
    }
    case 'subject': {
      const s = target.subject;
      return {
        sheetTitle: 'Compartir materia',
        icon: <BookOpen className="h-5 w-5" aria-hidden="true" />,
        heading: s.name,
        subtitle: [s.code, `${slotCount} ${slotCount === 1 ? 'clase' : 'clases'}`].filter(Boolean).join(' · '),
        externalHint: 'WhatsApp, Drive, correo… (.agclass).',
      };
    }
    case 'professor': {
      const p = target.professor;
      return {
        sheetTitle: 'Compartir docente',
        icon: <UserRound className="h-5 w-5" aria-hidden="true" />,
        heading: p.name,
        subtitle: professorSubjects.join(', ') || p.email || 'Contacto docente',
        externalHint: 'WhatsApp, Drive, correo… (.agcontact).',
      };
    }
    case 'note': {
      const n = target.note;
      const title = n.title.trim() || 'Apunte sin título';
      return {
        sheetTitle: 'Compartir apunte',
        icon: <FileText className="h-5 w-5" aria-hidden="true" />,
        heading: title,
        subtitle: subjectName ?? 'Personal',
        externalHint: 'WhatsApp, Drive, correo… (.agnote).',
      };
    }
    case 'document': {
      const d = target.document;
      const isLink = Boolean(d.isExternalLink);
      return {
        sheetTitle: isLink ? 'Compartir enlace' : 'Compartir archivo',
        icon: isLink ? <Link2 className="h-5 w-5" aria-hidden="true" /> : <Paperclip className="h-5 w-5" aria-hidden="true" />,
        heading: d.name,
        subtitle: [subjectName, isLink ? 'Enlace web' : d.fileExtension?.toUpperCase()].filter(Boolean).join(' · '),
        externalHint: isLink ? 'WhatsApp, Drive, correo… (enlace web).' : 'WhatsApp, Drive, correo… (archivo original).',
      };
    }
  }
}

interface ActionRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}

const ActionRow: React.FC<ActionRowProps> = ({ icon, title, subtitle, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex min-h-[58px] w-full items-center gap-3.5 rounded-2xl bg-[var(--color-md-surface-container)] px-3.5 py-2.5 text-left text-[var(--color-md-on-surface)] transition-all hover:bg-[var(--color-md-surface-container-high)] active:scale-[0.99]"
  >
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] [&>svg]:h-5 [&>svg]:w-5"
      aria-hidden="true"
    >
      {icon}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-bold leading-snug">{title}</span>
      <span className="block text-xs leading-snug text-[var(--color-md-on-surface-variant)]">{subtitle}</span>
    </span>
    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
  </button>
);

/**
 * Hoja inferior unificada por elemento (ADR 046 §1B).
 * Mismo orden de 3 acciones fijas en toda la app + acciones contextuales cuando aplican.
 */
export const ItemShareSheet: React.FC<ItemShareSheetProps> = ({
  target,
  timeFormat,
  subjectName,
  slotCount = 0,
  professorSubjects = [],
  onShareQr,
  canScanToPc = false,
  onSendToPcQr,
  onSendToRoom,
  onShareExternal,
  onShareAsText,
  onShareVCard,
  onExportDocument,
  onDismiss,
}) => {
  const meta = sheetMeta(target, timeFormat, subjectName, slotCount, professorSubjects);
  const isExternalLink = target.kind === 'document' && Boolean(target.document.isExternalLink);

  return (
    <Modal isOpen onClose={onDismiss} title={meta.sheetTitle} maxWidth="md" dismissOnBackdrop>
      <div className="space-y-2.5">
        <div className="flex items-center gap-3 rounded-2xl border border-[var(--color-md-outline-variant)]/50 bg-[var(--color-md-card-bg)] px-3.5 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]">
            {meta.icon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-[var(--color-md-on-surface)]">{meta.heading}</p>
            {meta.subtitle && <p className="truncate text-xs text-[var(--color-md-on-surface-variant)]">{meta.subtitle}</p>}
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <ActionRow
            icon={<QrCode />}
            title="Pasar por QR"
            subtitle="A alguien a tu lado; se agrega a su agenda sin borrar sus datos."
            onClick={onShareQr}
          />
          {canScanToPc && onSendToPcQr && (
            <ActionRow
              icon={<ScanQrCode />}
              title="Enviar a mi PC (escanear QR)"
              subtitle="Escanea el QR que muestra tu computadora para enviar este elemento."
              onClick={onSendToPcQr}
            />
          )}
          {!isExternalLink && (
            <ActionRow
              icon={<Radio />}
              title="Enviar a Sala Local"
              subtitle="Se envía al instante si estás en una sala, o queda listo al entrar."
              onClick={onSendToRoom}
            />
          )}
          <ActionRow
            icon={<Share2 />}
            title="Compartir por otra app"
            subtitle={meta.externalHint}
            onClick={onShareExternal}
          />
          {onShareVCard && (
            <ActionRow
              icon={<Contact />}
              title="Tarjeta de contacto (.vcf)"
              subtitle="Guárdalo directamente en los contactos del teléfono."
              onClick={onShareVCard}
            />
          )}
          {onShareAsText && (
            <ActionRow
              icon={<MessageSquareText />}
              title="Compartir como texto"
              subtitle="Envía un resumen legible por mensaje."
              onClick={onShareAsText}
            />
          )}
          {onExportDocument && (
            <ActionRow
              icon={<FileOutput />}
              title="Exportar documento"
              subtitle="Word (.docx) o Markdown (.md)."
              onClick={onExportDocument}
            />
          )}
        </div>
      </div>
    </Modal>
  );
};
