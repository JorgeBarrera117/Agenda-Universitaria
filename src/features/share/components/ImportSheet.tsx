import React from 'react';
import { FileDown, QrCode, ScanQrCode } from 'lucide-react';
import { SheetActionRow } from '../../../shared/components/atoms';
import { Modal } from '../../../shared/components/Modal';

interface ImportSheetProps {
  title: string;
  fileHint?: string;
  /** Leer un código con la cámara. Sin definir si no hay cámara. */
  onScanQr?: () => void;
  /** En la PC: mostrar un código para que lo lea el teléfono y envíe el elemento. */
  onShowQr?: () => void;
  onPickFile: () => void;
  onDismiss: () => void;
}

/**
 * «Importar» de cada apartado: las mismas vías por las que se comparte, un código QR o un archivo
 * (ADR 063). En la PC, además, puede mostrar ella el código, para quien no tiene cámara.
 */
export const ImportSheet: React.FC<ImportSheetProps> = ({ title, fileHint = 'Uno que te enviaron desde la app por WhatsApp, Drive o correo.', onScanQr, onShowQr, onPickFile, onDismiss }) => (
  <Modal isOpen onClose={onDismiss} title={title} maxWidth="md" dismissOnBackdrop>
    <div className="space-y-2.5">
      <p className="px-1 text-sm text-[var(--color-md-on-surface-variant)]">Se agrega sin borrar lo que ya tienes.</p>
      {onShowQr && (
        <SheetActionRow
          featured
          icon={<QrCode />}
          title="Recibir del teléfono por QR"
          subtitle="Esta PC muestra un código y tu teléfono lo lee para enviarle el elemento."
          onClick={onShowQr}
        />
      )}
      {onScanQr && (
        <SheetActionRow
          featured={!onShowQr}
          icon={<ScanQrCode />}
          title="Escanear código QR"
          subtitle={onShowQr ? 'Con la cámara de esta PC: muéstrale el código del otro dispositivo.' : 'Apunta la cámara al código que muestra el otro dispositivo.'}
          onClick={onScanQr}
        />
      )}
      <SheetActionRow icon={<FileDown />} title="Elegir un archivo" subtitle={fileHint} onClick={onPickFile} />
    </div>
  </Modal>
);
