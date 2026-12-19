import React, { useState } from 'react';
import {
  ChevronRight,
  Download,
  FileDown,
  Files,
  FolderInput,
  QrCode,
  Radio,
  ScanQrCode,
  Send,
  Share2,
} from 'lucide-react';
import { Disclosure } from '../../../shared/components/Disclosure';
import { Modal } from '../../../shared/components/Modal';

interface ScheduleShareSheetProps {
  canScan: boolean;
  isPc: boolean;
  canFullTransfer: boolean;
  onScanQr: () => void;
  onShareScheduleQr: () => void;
  onShareScheduleFile: () => void;
  onImportSchedule: () => void;
  onOpenRoom: () => void;
  onSendFullTransfer: () => void;
  onReceiveFullTransfer: () => void;
  onReceiveItemFromPhone?: () => void;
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
 * Cuerpo de la hoja en la PC: dos columnas para que quepa sin desplazarse en una pantalla de 1366×768.
 * A la izquierda, lo que va y viene del teléfono; a la derecha, el horario y la Sala Local. Lo que usa
 * archivos es lo menos frecuente y queda plegado.
 */
const DesktopShareBody: React.FC<Omit<ScheduleShareSheetProps, 'canScan' | 'isPc' | 'onScanQr' | 'onDismiss'>> = ({
  canFullTransfer,
  onShareScheduleQr,
  onShareScheduleFile,
  onImportSchedule,
  onOpenRoom,
  onSendFullTransfer,
  onReceiveFullTransfer,
  onReceiveItemFromPhone,
  onImportBackup,
}) => {
  const [filesOpen, setFilesOpen] = useState(false);
  return (
    <>
      <div className={canFullTransfer ? 'grid gap-x-5 gap-y-2.5 sm:grid-cols-2' : ''}>
        {canFullTransfer && (
          <div className="space-y-2">
            <SectionLabel>Entre esta PC y tu teléfono</SectionLabel>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onSendFullTransfer}
                className="flex min-h-[92px] flex-col items-start justify-between gap-2 rounded-2xl bg-[var(--color-md-primary)] p-3.5 text-left text-[var(--color-md-on-primary)] shadow-xs transition-all hover:brightness-110 active:scale-[0.99]"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20 text-[var(--color-md-on-primary)] [&>svg]:h-4.5 [&>svg]:w-4.5"
                  aria-hidden="true"
                >
                  <Send />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-snug">Enviar al teléfono</span>
                  <span className="block text-xs leading-snug text-[var(--color-md-on-primary)]/85">
                    Muestra QR con toda tu agenda
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={onReceiveFullTransfer}
                className="flex min-h-[92px] flex-col items-start justify-between gap-2 rounded-2xl bg-[var(--color-md-primary-container)] p-3.5 text-left text-[var(--color-md-on-primary-container)] shadow-xs transition-all hover:brightness-95 active:scale-[0.99]"
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary)]/15 text-[var(--color-md-on-primary-container)] [&>svg]:h-4.5 [&>svg]:w-4.5"
                  aria-hidden="true"
                >
                  <Download />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-snug">Recibir del teléfono</span>
                  <span className="block text-xs leading-snug text-[var(--color-md-on-primary-container)]/85">
                    Muestra QR para traer datos
                  </span>
                </span>
              </button>
            </div>
            {onReceiveItemFromPhone && (
              <SheetRow
                icon={<QrCode />}
                title="Recibir un elemento por QR"
                subtitle="1 solo elemento o archivo · sin chat"
                onClick={onReceiveItemFromPhone}
              />
            )}
            <p className="px-1 text-xs text-[var(--color-md-on-surface-variant)]">
              La PC muestra el código y tu teléfono lo escanea. Antes de reemplazar tu agenda te pedirá confirmar.
            </p>
          </div>
        )}
        <div className="space-y-2">
          <SectionLabel>Este horario</SectionLabel>
          <SheetRow
            icon={<QrCode />}
            title="Pasar horario por QR"
            subtitle="Un teléfono agrega tus clases"
            onClick={onShareScheduleQr}
          />
          <SectionLabel>Cerca de ti (sin internet)</SectionLabel>
          <SheetRow
            icon={<Radio />}
            title="Sala Local"
            subtitle="Varios archivos y chat grupal"
            onClick={onOpenRoom}
          />
        </div>
      </div>

      <Disclosure
        title="Más opciones con archivos"
        summary="Enviar o importar un horario, un elemento o una copia"
        icon={<Files />}
        open={filesOpen}
        onToggle={() => setFilesOpen((open) => !open)}
      >
        <div className={canFullTransfer ? 'grid gap-2 sm:grid-cols-2' : 'space-y-2'}>
          <SheetRow
            icon={<Share2 />}
            title="Enviar archivo de horario"
            subtitle="Por correo, Drive o chat"
            onClick={onShareScheduleFile}
          />
          <SheetRow
            icon={<FileDown />}
            title="Importar horario o elemento"
            subtitle="Abre un archivo que te compartieron"
            onClick={onImportSchedule}
          />
          <SheetRow
            icon={<FolderInput />}
            title="Importar copia de respaldo"
            subtitle="Restaura una copia guardada"
            onClick={onImportBackup}
          />
        </div>
      </Disclosure>
    </>
  );
};

/**
 * Hoja inferior principal «Compartir y pasar datos» (ADR 046 §1A).
 * - Teléfono: escáner QR arriba y acciones directas para enviar/recibir toda la agenda.
 * - PC: sin cámara; siempre muestra QR. Dos columnas y lo de archivos plegado (`DesktopShareBody`).
 */
export const ScheduleShareSheet: React.FC<ScheduleShareSheetProps> = ({
  canScan,
  isPc,
  canFullTransfer,
  onScanQr,
  onDismiss,
  ...actions
}) => (
  <Modal
    isOpen
    onClose={onDismiss}
    title="Compartir y pasar datos"
    maxWidth={isPc && canFullTransfer ? '3xl' : 'md'}
    dismissOnBackdrop
  >
    <div className="space-y-2.5">
      {canScan && (
        <SheetRow
          featured
          icon={<ScanQrCode />}
          title="Escanear un código QR"
          subtitle="Recibe un elemento, un horario, entra a una Sala Local o envía/recibe tu copia con la PC."
          onClick={onScanQr}
        />
      )}

      {isPc ? (
        <DesktopShareBody {...actions} canFullTransfer={canFullTransfer} />
      ) : (
        <>
          <SectionLabel>Este horario</SectionLabel>
          <div className="space-y-2">
            <SheetRow
              icon={<QrCode />}
              title="Pasar horario por QR"
              subtitle="Muestra un código para que un compañero agregue tus clases."
              onClick={actions.onShareScheduleQr}
            />
            <SheetRow
              icon={<Share2 />}
              title="Enviar archivo de horario"
              subtitle="WhatsApp, Telegram, Drive o correo · .agschedule."
              onClick={actions.onShareScheduleFile}
            />
            <SheetRow
              icon={<FileDown />}
              title="Importar horario o elemento"
              subtitle="Abre un archivo .agschedule, .agevent, .agclass, .agcontact o .agnote."
              onClick={actions.onImportSchedule}
            />
          </div>

          <SectionLabel>Cerca de ti (sin internet)</SectionLabel>
          <SheetRow
            icon={<Radio />}
            title="Sala Local"
            subtitle="Chatea y comparte varias cosas a la vez en el mismo Wi-Fi."
            onClick={actions.onOpenRoom}
          />

          {canFullTransfer ? (
            <>
              <SectionLabel>Entre tus dispositivos (toda tu agenda)</SectionLabel>
              <div className="space-y-2">
                <SheetRow
                  icon={<Send />}
                  title="Enviar toda mi agenda (mostrar QR)"
                  subtitle="Muestra un código QR para pasar tu copia a otro teléfono."
                  onClick={actions.onSendFullTransfer}
                />
                <SheetRow
                  icon={<Download />}
                  title="Recibir toda mi agenda (mostrar QR)"
                  subtitle="Muestra un código QR para traer datos de otro teléfono (avisa antes de reemplazar)."
                  onClick={actions.onReceiveFullTransfer}
                />
                <SheetRow
                  icon={<FolderInput />}
                  title="Importar copia de respaldo"
                  subtitle="Restaura una copia guardada .json."
                  onClick={actions.onImportBackup}
                />
              </div>
            </>
          ) : (
            <>
              <SectionLabel>Copia de respaldo</SectionLabel>
              <SheetRow
                icon={<FolderInput />}
                title="Importar copia de respaldo"
                subtitle="Restaura una copia guardada .json."
                onClick={actions.onImportBackup}
              />
            </>
          )}
        </>
      )}
    </div>
  </Modal>
);
