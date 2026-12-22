import React, { useState, useRef, useEffect } from 'react';
import {
  Download,
  Upload,
  Share2,
  Copy,
  ClipboardPaste,
  RefreshCw,
  FolderDown,
  Check,
  Eye,
  FileCode,
  Layers,
  Database,
  ArchiveRestore,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import {
  saveBackupToDownloads,
  shareBackup,
  saveBackupWithPicker,
  copyBackupToClipboard,
  countCurrentData,
  pickBackupText,
  prepareRestore,
  readBackupFile,
  type PreparedRestore,
} from '../../../shared/utils/backup';
import type { BackupCounts } from '../../../shared/utils/backupSummary';
import { markBackupDone } from '../../../shared/services/backupScheduleService';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { AlertBanner, Button } from '../../../shared/components/atoms';
import { formInputClass } from '../../../shared/components/form';
import { useAppSettings } from '../hooks/useAppSettings';
import { Disclosure } from '../../../shared/components/Disclosure';
import type { BackupScope } from '../types';
import { RestoreBackupDialog } from './RestoreBackupDialog';
import { SettingsActionTile, SettingsPaperBlock, SettingsStack } from './SettingsPrimitives';
import { optionCardClass } from '../../../shared/styles/surfaces';

const SCOPE_OPTIONS: { id: BackupScope; title: string; description: string; icon: React.ReactNode }[] = [
  {
    id: 'full',
    title: 'Copia completa',
    description: 'Todo: tus datos, tu perfil y foto, los colores, el papel tapiz y los archivos de las materias.',
    icon: <Layers className="h-4 w-4" />,
  },
  {
    id: 'data',
    title: 'Solo datos',
    description: 'Materias, docentes, horario, apuntes y agenda. Más liviana.',
    icon: <Database className="h-4 w-4" />,
  },
];

const errorText = (error: unknown): string => (error instanceof Error ? error.message : 'No se pudo leer esa copia. Tus datos no cambiaron.');

interface BackupSectionProps {
  onShowToast: (message: string) => void;
  refreshStorageEstimate?: () => Promise<void>;
}

export const BackupSection: React.FC<BackupSectionProps> = ({
  onShowToast,
  refreshStorageEstimate,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  // Qué guarda la copia (también la automática semanal); de fábrica, la completa
  const { settings, updateSettings } = useAppSettings();
  const scope: BackupScope = settings.backupScope ?? 'full';
  const [isReading, setIsReading] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  /** La copia leída, a la espera de que se confirme. */
  const [review, setReview] = useState<{ restore: PreparedRestore; current: BackupCounts } | null>(null);
  const [copiedRecently, setCopiedRecently] = useState(false);
  const [isPasteModalOpen, setIsPasteModalOpen] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  // Divulgación progresiva: las formas menos usadas de guardar y restaurar van plegadas
  const [moreSaveOpen, setMoreSaveOpen] = useState(false);
  const [moreRestoreOpen, setMoreRestoreOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Limpieza de temporizadores al desmontar para evitar fugas en móviles
  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  // 1. Guardar directo en Descargas
  const handleSaveToDownloads = async () => {
    setIsExporting(true);
    try {
      const res = await saveBackupToDownloads();
      markBackupDone();
      onShowToast(`Copia guardada en Descargas: ${res.fileName}`);
    } catch {
      onShowToast('No se pudo guardar en Descargas. Prueba con «Compartir la copia».');
    } finally {
      setIsExporting(false);
    }
  };

  // 2. Compartir (WhatsApp, Drive, Gmail)
  const handleShare = async () => {
    setIsExporting(true);
    try {
      const res = await shareBackup();
      if (res.canceled) return;
      if (!res.success) throw new Error('share');
      markBackupDone();
      onShowToast(res.copied ? 'Aquí no se puede compartir: el texto de la copia quedó copiado para pegarlo.' : 'Copia compartida.');
    } catch {
      onShowToast('No se pudo compartir. Prueba con «Guardar en Descargas».');
    } finally {
      setIsExporting(false);
    }
  };

  // 3. Guardar Como... (Selector SAF)
  const handleSaveWithPicker = async () => {
    setIsExporting(true);
    try {
      const res = await saveBackupWithPicker();
      if (res.canceled) return;
      markBackupDone();
      onShowToast('Copia guardada.');
    } catch {
      onShowToast('No se pudo guardar la copia. Prueba con «Guardar en Descargas».');
    } finally {
      setIsExporting(false);
    }
  };

  // 4. Copiar el texto de la copia al portapapeles
  const handleCopyClipboard = async () => {
    setIsExporting(true);
    try {
      const ok = await copyBackupToClipboard();
      if (ok) {
        markBackupDone();
        setCopiedRecently(true);
        if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = setTimeout(() => setCopiedRecently(false), 2500);
        onShowToast('Texto de la copia copiado. Pégalo en una nota o en un mensaje para ti.');
      } else {
        onShowToast('No se pudo copiar. Prueba con «Guardar en Descargas».');
      }
    } catch {
      onShowToast('No se pudo copiar. Prueba con «Guardar en Descargas».');
    } finally {
      setIsExporting(false);
    }
  };

  /** Lee y valida la copia y pide confirmarla: hasta ahí no cambia nada. */
  const reviewCopy = async (text: string) => {
    const [restore, current] = await Promise.all([prepareRestore(text), countCurrentData()]);
    setReview({ restore, current });
  };

  const handleRestoreFromFile = async () => {
    // En el navegador y en Windows, el selector de archivos normal
    if (!Capacitor.isNativePlatform()) {
      fileInputRef.current?.click();
      return;
    }
    setIsReading(true);
    setRestoreError(null);
    try {
      const text = await pickBackupText();
      if (text !== null) await reviewCopy(text);
    } catch (err: unknown) {
      setRestoreError(errorText(err));
    } finally {
      setIsReading(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsReading(true);
    setRestoreError(null);
    try {
      await reviewCopy(await readBackupFile(file));
    } catch (err: unknown) {
      setRestoreError(errorText(err));
    } finally {
      setIsReading(false);
    }
  };

  const handleReviewPasted = async () => {
    setPasteError(null);
    setIsReading(true);
    try {
      await reviewCopy(pastedJson);
      setIsPasteModalOpen(false);
      setPastedJson('');
    } catch (err: unknown) {
      setPasteError(errorText(err));
    } finally {
      setIsReading(false);
    }
  };

  return (
    <SettingsStack>
      <SettingsPaperBlock icon={<FolderDown />} title="Guardar una copia" subtitle="Un archivo con lo que elijas, para guardarlo o enviártelo.">
        <div role="radiogroup" aria-label="Qué guarda la copia" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SCOPE_OPTIONS.map((option) => {
            const selected = scope === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => updateSettings({ backupScope: option.id })}
                className={`flex items-start gap-3 p-3 text-left ${optionCardClass(selected)}`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    selected ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]' : 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-primary)]'
                  }`}
                >
                  {option.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    {option.title}
                    {selected && <Check className="h-4 w-4" aria-hidden="true" />}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug opacity-85">{option.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        {/* Botones, no tarjetas: junto a «Copia completa» parecían otra opción elegida. Una llena y una delineada */}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="primary" icon={<FolderDown className="h-4 w-4" />} onClick={handleSaveToDownloads} disabled={isExporting} className="min-h-11 flex-1">
            Guardar en Descargas
          </Button>
          <Button variant="outline" icon={<Share2 className="h-4 w-4" />} onClick={handleShare} disabled={isExporting} className="min-h-11 flex-1">
            Compartir la copia
          </Button>
        </div>
        <Disclosure
          title="Más formas de guardar"
          summary="Elegir la carpeta o copiar el texto"
          icon={<Download />}
          open={moreSaveOpen}
          onToggle={() => setMoreSaveOpen((value) => !value)}
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <SettingsActionTile
              icon={<Download className="h-4 w-4" />}
              title="Guardar como…"
              subtitle="Elegir carpeta de destino"
              onClick={handleSaveWithPicker}
              disabled={isExporting}
            />
            <SettingsActionTile
              icon={copiedRecently ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              title={copiedRecently ? 'Copiado' : 'Copiar el texto de la copia'}
              subtitle="Para pegarlo en tus notas"
              onClick={handleCopyClipboard}
              disabled={isExporting}
            />
          </div>
        </Disclosure>
      </SettingsPaperBlock>

      <SettingsPaperBlock
        icon={<ArchiveRestore />}
        title="Restaurar una copia"
        subtitle="Vuelve a lo que guardaste. Antes de cambiar nada verás qué trae la copia y qué tienes ahora."
      >
        <Button
          variant="outline"
          icon={isReading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          onClick={handleRestoreFromFile}
          disabled={isReading}
          className="min-h-11 w-full sm:w-auto"
        >
          Elegir el archivo de la copia
        </Button>
        {restoreError && <AlertBanner tone="error">{restoreError}</AlertBanner>}
        <Disclosure
          title="Más formas de restaurar"
          summary="Pegar el texto de una copia"
          icon={<ClipboardPaste />}
          open={moreRestoreOpen}
          onToggle={() => setMoreRestoreOpen((value) => !value)}
        >
          <SettingsActionTile
            icon={<ClipboardPaste />}
            title="Pegar el texto de la copia"
            subtitle="Si la guardaste como texto en una nota o un mensaje"
            onClick={() => setIsPasteModalOpen(true)}
            disabled={isReading}
          />
        </Disclosure>
        <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
      </SettingsPaperBlock>

      <Modal
        isOpen={isPasteModalOpen}
        onClose={() => {
          setIsPasteModalOpen(false);
          setPasteError(null);
        }}
        title="Pegar el texto de la copia"
        maxWidth="lg"
      >
        <div className="space-y-3">
          <p className="flex items-start gap-2 rounded-xl bg-[var(--color-md-surface-container-high)] p-3 text-xs text-[var(--color-md-on-surface)]">
            <FileCode className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
            Pega el texto completo, desde la primera llave hasta la última. Después verás qué trae antes de restaurar.
          </p>

          <label htmlFor="backup-paste" className="sr-only">
            Texto de la copia
          </label>
          <textarea
            id="backup-paste"
            value={pastedJson}
            onChange={(e) => {
              setPastedJson(e.target.value);
              if (pasteError) setPasteError(null);
            }}
            placeholder='Pega aquí el texto que empieza con { "version": 2, … }'
            rows={6}
            aria-invalid={pasteError !== null}
            className={`${formInputClass} resize-y font-mono text-xs`}
          />

          {pasteError && (
            <AlertBanner tone="error" className="font-medium">
              {pasteError}
            </AlertBanner>
          )}

          <ModalActions>
            <Button icon={<X className="h-4 w-4" aria-hidden="true" />}
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsPasteModalOpen(false);
                setPasteError(null);
              }}
            >
              Cancelar
            </Button>
            <Button icon={<Eye className="h-4 w-4" aria-hidden="true" />} variant="primary" size="sm" onClick={() => void handleReviewPasted()} isLoading={isReading} disabled={!pastedJson.trim()}>
              Ver qué trae
            </Button>
          </ModalActions>
        </div>
      </Modal>

      {review && (
        <RestoreBackupDialog
          restore={review.restore}
          current={review.current}
          onClose={() => setReview(null)}
          onRestored={(safetyLocation) => {
            setReview(null);
            onShowToast(safetyLocation ? `Copia restaurada. Lo de antes quedó en ${safetyLocation}.` : 'Copia restaurada.');
            void refreshStorageEstimate?.();
          }}
        />
      )}
    </SettingsStack>
  );
};
