import React from 'react';
import {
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
import { SheetActionRow } from '../../../shared/components/atoms';
import { Modal } from '../../../shared/components/Modal';
import { AGENDA_TYPE_LABEL } from '../../agenda/types';
import { AgendaTypeIcon } from '../../agenda/components/AgendaTypeIcon';
import { formatClockTime } from '../../../shared/utils/timeFormat';
import { longDayLabel } from '../../agenda/utils/agendaDates';
import type { TimeFormat } from '../../settings/types';
import type { ShareTarget } from '../state/shareHubStore';
import { SubjectText } from '../../subjects/components/SubjectText';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';

interface ItemShareSheetProps {
  target: ShareTarget;
  timeFormat?: TimeFormat;
  /** La materia del elemento; en un docente, las que imparte. */
  subjects?: readonly Subject[];
  slotCount?: number;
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
  subjects: readonly Subject[],
  slotCount: number
): { sheetTitle: string; icon: React.ReactNode; heading: string; subtitle: string; externalHint: string } {
  const subjectName = subjects[0]?.name;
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
        icon: <SubjectBadge icon={s.icon} color={s.color} size="lg" />,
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
        subtitle: subjects.map((s) => s.name).join(' · ') || p.email || 'Contacto docente',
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

/**
 * Hoja inferior unificada por elemento (ADR 046 §1B).
 * Mismo orden de 3 acciones fijas en toda la app + acciones contextuales cuando aplican.
 */
export const ItemShareSheet: React.FC<ItemShareSheetProps> = ({
  target,
  timeFormat,
  subjects = [],
  slotCount = 0,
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
  const meta = sheetMeta(target, timeFormat, subjects, slotCount);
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
            {meta.subtitle && <p className="line-clamp-2 text-xs leading-snug text-[var(--color-md-on-surface-variant)]"><SubjectText text={meta.subtitle} subjects={subjects} /></p>}
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <SheetActionRow
            icon={<QrCode />}
            title="Pasar por QR"
            subtitle="A alguien a tu lado; se agrega a su agenda sin borrar sus datos."
            onClick={onShareQr}
          />
          {canScanToPc && onSendToPcQr && (
            <SheetActionRow
              icon={<ScanQrCode />}
              title="Enviar a mi PC (escanear QR)"
              subtitle="Escanea el QR que muestra tu computadora para enviar este elemento."
              onClick={onSendToPcQr}
            />
          )}
          {!isExternalLink && (
            <SheetActionRow
              icon={<Radio />}
              title="Enviar a Sala Local"
              subtitle="Se envía al instante si estás en una sala, o queda listo al entrar."
              onClick={onSendToRoom}
            />
          )}
          <SheetActionRow
            icon={<Share2 />}
            title="Compartir por otra app"
            subtitle={meta.externalHint}
            onClick={onShareExternal}
          />
          {onShareVCard && (
            <SheetActionRow
              icon={<Contact />}
              title="Tarjeta de contacto (.vcf)"
              subtitle="Guárdalo directamente en los contactos del teléfono."
              onClick={onShareVCard}
            />
          )}
          {onShareAsText && (
            <SheetActionRow
              icon={<MessageSquareText />}
              title="Compartir como texto"
              subtitle="Envía un resumen legible por mensaje."
              onClick={onShareAsText}
            />
          )}
          {onExportDocument && (
            <SheetActionRow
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
