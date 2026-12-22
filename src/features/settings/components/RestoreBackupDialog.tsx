import React, { useState } from 'react';
import { ArchiveRestore, ArrowRight, ShieldCheck, UserRound, X } from 'lucide-react';
import { AlertBanner, Button } from '../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { markBackupDone } from '../../../shared/services/backupScheduleService';
import { mediumDateLabel, toDateKey } from '../../../shared/utils/calendarDates';
import { saveSafetyCopy, type PreparedRestore } from '../../../shared/utils/backup';
import { compareBackup, type BackupCounts } from '../../../shared/utils/backupSummary';
import { SettingsSwitchRow } from './SettingsPrimitives';

interface RestoreBackupDialogProps {
  restore: PreparedRestore;
  /** Lo que hay ahora en este dispositivo. */
  current: BackupCounts;
  onClose: () => void;
  /** Ya se restauró; con la carpeta donde quedó la copia de lo anterior, si se guardó. */
  onRestored: (safetyLocation: string | null) => void;
}

/**
 * Antes de restaurar: qué trae la copia frente a lo que hay ahora. Restaurar reemplaza todo y antes
 * empezaba nada más elegir el archivo, así que un archivo equivocado borraba el semestre.
 */
export const RestoreBackupDialog: React.FC<RestoreBackupDialogProps> = ({ restore, current, onClose, onRestored }) => {
  const { preview, apply } = restore;
  const rows = compareBackup(current, preview.counts);
  const hasData = rows.some((row) => row.now > 0);
  const [saveFirst, setSaveFirst] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRestore = async () => {
    setIsBusy(true);
    setError(null);
    let safetyLocation: string | null = null;
    if (hasData && saveFirst) {
      try {
        safetyLocation = await saveSafetyCopy();
        markBackupDone();
      } catch {
        setError('No se pudo guardar la copia de lo actual, así que no se cambió nada. Inténtalo de nuevo o desactiva esa opción.');
        setIsBusy(false);
        return;
      }
    }
    try {
      await apply();
      onRestored(safetyLocation);
    } catch {
      setError('No se pudo restaurar la copia. Inténtalo de nuevo.');
      setIsBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={() => !isBusy && onClose()} title="¿Restaurar esta copia?" titleIcon={<ArchiveRestore />} maxWidth="lg">
      <div className="space-y-3">
        <p className="text-sm text-[var(--color-md-on-surface-variant)]">
          {preview.exportedAt ? (
            <>
              Es del <strong className="text-[var(--color-md-on-surface)]">{mediumDateLabel(toDateKey(preview.exportedAt))}</strong>.{' '}
            </>
          ) : null}
          {hasData ? 'Lo que tienes ahora se reemplaza por lo de la copia.' : 'Tu agenda está vacía: no se pierde nada.'}
        </p>

        {rows.length > 0 ? (
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-xs text-[var(--color-md-on-surface-variant)]">
                <th scope="col" className="pb-1 text-left font-medium">
                  <span className="sr-only">Qué</span>
                </th>
                <th scope="col" className="w-16 pb-1 text-right font-medium">Ahora</th>
                <th aria-hidden="true" className="w-8" />
                <th scope="col" className="w-20 pb-1 text-right font-medium">En la copia</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const loses = row.incoming !== null && row.incoming < row.now;
                return (
                  <tr key={row.label} className="border-t border-[var(--color-md-outline-variant)]">
                    <th scope="row" className="py-2 pr-2 text-left font-medium text-[var(--color-md-on-surface)]">{row.label}</th>
                    <td className="py-2 text-right text-[var(--color-md-on-surface-variant)]">{row.now}</td>
                    <td aria-hidden="true" className="py-2">
                      <ArrowRight className="mx-auto h-3.5 w-3.5 text-[var(--color-md-outline)]" />
                    </td>
                    <td className={`py-2 text-right font-bold ${loses ? 'text-[var(--color-md-error)]' : 'text-[var(--color-md-on-surface)]'}`}>
                      {row.incoming ?? <span className="text-xs font-medium text-[var(--color-md-on-surface-variant)]">No cambia</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <AlertBanner tone="warning">Esta copia no tiene materias, apuntes ni actividades.</AlertBanner>
        )}

        {preview.hasPersonal && (
          <p className="flex items-start gap-2 text-13px text-[var(--color-md-on-surface-variant)]">
            <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
            También trae el perfil, la foto, los colores y el papel tapiz.
          </p>
        )}

        {hasData && (
          <SettingsSwitchRow
            icon={<ShieldCheck />}
            title="Guardar antes una copia de lo actual"
            description="Por si te equivocas de archivo y quieres volver atrás."
            checked={saveFirst}
            onChange={setSaveFirst}
            disabled={isBusy}
          />
        )}

        {error && <AlertBanner tone="error">{error}</AlertBanner>}

        <ModalActions layout="equal">
          <Button variant="ghost" size="sm" icon={<X aria-hidden="true" />} onClick={onClose} disabled={isBusy} data-autofocus>
            Cancelar
          </Button>
          <Button
            variant={hasData && !saveFirst ? 'danger' : 'primary'}
            size="sm"
            icon={<ArchiveRestore aria-hidden="true" />}
            isLoading={isBusy}
            onClick={() => void handleRestore()}
          >
            Restaurar
          </Button>
        </ModalActions>
      </div>
    </Modal>
  );
};
