import React from 'react';
import {
  ChevronRight,
  FileDown,
  FolderInput,
  MonitorSmartphone,
  QrCode,
  Radio,
  ScanQrCode,
  Share2,
} from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';

interface ScheduleShareSheetProps {
  canScan: boolean;
  canFullTransfer: boolean;
  onScanQr: () => void;
  onShareScheduleQr: () => void;
  onShareScheduleFile: () => void;
  onImportSchedule: () => void;
  onOpenRoom: () => void;
  onOpenFullTransfer: () => void;
  onImportBackup: () => void;
  onDismiss: () => void;
}

interface SheetRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  featured?: boolean;
}

const SheetRow: React.FC<SheetRowProps> = ({ icon, title, subtitle, onClick, featured = false }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex min-h-[60px] w-full items-center gap-3.5 rounded-2xl px-3.5 py-2.5 text-left transition-all active:scale-[0.99] ${
      featured
        ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-xs hover:brightness-110'
        : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)]'
    }`}
  >
    <span
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl [&>svg]:h-5 [&>svg]:w-5 ${
        featured
          ? 'bg-white/20 text-[var(--color-md-on-primary)]'
          : 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
      }`}
      aria-hidden="true"
    >
      {icon}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-bold leading-snug">{title}</span>
      <span
        className={`block text-xs leading-snug ${
          featured ? 'text-[var(--color-md-on-primary)]/85' : 'text-[var(--color-md-on-surface-variant)]'
        }`}
      >
        {subtitle}
      </span>
    </span>
    <ChevronRight
      className={`h-4 w-4 shrink-0 ${
        featured ? 'text-[var(--color-md-on-primary)]/85' : 'text-[var(--color-md-on-surface-variant)]'
      }`}
      aria-hidden="true"
    />
  </button>
);

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="px-1 pt-2 text-11px font-bold uppercase tracking-wider text-[var(--color-md-primary)]">{children}</p>
);

/**
 * Hoja inferior principal «Compartir y pasar datos» (ADR 046 §1A).
 * Separa claramente lo que suma a tu agenda (horario, QR puntual, Sala Local)
 * de lo que reemplaza toda la agenda entre tus dispositivos.
 */
export const ScheduleShareSheet: React.FC<ScheduleShareSheetProps> = ({
  canScan,
  canFullTransfer,
  onScanQr,
  onShareScheduleQr,
  onShareScheduleFile,
  onImportSchedule,
  onOpenRoom,
  onOpenFullTransfer,
  onImportBackup,
  onDismiss,
}) => (
  <Modal isOpen onClose={onDismiss} title="Compartir y pasar datos" maxWidth="md" dismissOnBackdrop>
    <div className="space-y-2.5">
      {canScan && (
        <SheetRow
          featured
          icon={<ScanQrCode />}
          title="Escanear un código QR"
          subtitle="Recibe un elemento, un horario, entra a una Sala Local o recibe tu copia."
          onClick={onScanQr}
        />
      )}

      <SectionLabel>Este horario</SectionLabel>
      <div className="space-y-2">
        <SheetRow
          icon={<QrCode />}
          title="Pasar horario por QR"
          subtitle="Muestra un código para que un compañero agregue tus clases."
          onClick={onShareScheduleQr}
        />
        <SheetRow
          icon={<Share2 />}
          title="Enviar archivo de horario"
          subtitle="WhatsApp, Telegram, Drive o correo · .agschedule."
          onClick={onShareScheduleFile}
        />
        <SheetRow
          icon={<FileDown />}
          title="Importar horario o elemento"
          subtitle="Abre un archivo .agschedule, .agevent, .agclass, .agcontact o .agnote."
          onClick={onImportSchedule}
        />
      </div>

      <SectionLabel>Cerca de ti (sin internet)</SectionLabel>
      <SheetRow
        icon={<Radio />}
        title="Sala Local"
        subtitle="Chatea y comparte varias cosas a la vez en el mismo Wi-Fi."
        onClick={onOpenRoom}
      />

      <SectionLabel>Entre tus dispositivos (toda tu agenda)</SectionLabel>
      <div className="space-y-2">
        {canFullTransfer && (
          <SheetRow
            icon={<MonitorSmartphone />}
            title="Pasar toda mi agenda por QR"
            subtitle="Enviar o recibir una copia completa (avisa antes de reemplazar)."
            onClick={onOpenFullTransfer}
          />
        )}
        <SheetRow
          icon={<FolderInput />}
          title="Importar copia de respaldo"
          subtitle="Restaura una copia guardada .json."
          onClick={onImportBackup}
        />
      </div>
    </div>
  </Modal>
);
