import React, { useState, useRef, useEffect } from 'react';
import {
  Download,
  Upload,
  Share2,
  Copy,
  ClipboardPaste,
  RefreshCw,
  FolderDown,
  ShieldCheck,
  Check,
  FileCode,
  AlertTriangle,
  ChevronRight,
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
  importDatabaseBackup,
  restoreFromRawJson,
  pickAndRestoreBackup,
} from '../../../shared/utils/backup';
import { markBackupDone } from '../../../shared/services/backupScheduleService';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/atoms';
import { formInputClass } from '../../../shared/components/form';
import { useAppSettings } from '../hooks/useAppSettings';
import { Disclosure } from '../../../shared/components/Disclosure';
import type { BackupScope } from '../types';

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

interface BackupSectionProps {
  onShowToast: (message: string) => void;
  storageEstimate: { usedMB: number | string; quotaMB: number | string };
  refreshStorageEstimate?: () => Promise<void>;
  compact?: boolean;
}

export const BackupSection: React.FC<BackupSectionProps> = ({
  onShowToast,
  storageEstimate,
  refreshStorageEstimate,
  compact = false,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  // Qué guarda la copia (también la automática semanal); de fábrica, la completa
  const { settings, updateSettings } = useAppSettings();
  const scope: BackupScope = settings.backupScope ?? 'full';
  const [isImporting, setIsImporting] = useState(false);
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
      onShowToast(`Archivo guardado en Descargas: ${res.fileName}`);
    } catch {
      onShowToast('No se pudo guardar en Descargas. Intenta con "Compartir" o "Copiar Texto".');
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
      markBackupDone();
      onShowToast('Copia lista para compartir o enviarse por WhatsApp/Drive.');
    } catch {
      onShowToast('Error al compartir. Prueba "Copiar Texto JSON".');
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
      onShowToast('Copia de seguridad guardada con éxito.');
    } catch {
      onShowToast('Error al guardar archivo.');
    } finally {
      setIsExporting(false);
    }
  };

  // 4. Copiar texto JSON al portapapeles
  const handleCopyClipboard = async () => {
    setIsExporting(true);
    try {
      const ok = await copyBackupToClipboard();
      if (ok) {
        markBackupDone();
        setCopiedRecently(true);
        if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = setTimeout(() => setCopiedRecently(false), 2500);
        onShowToast('¡Código JSON copiado al portapapeles! Pégalo en WhatsApp o un bloc de notas.');
      } else {
        onShowToast('No se pudo copiar automáticamente.');
      }
    } catch {
      onShowToast('Error al copiar al portapapeles.');
    } finally {
      setIsExporting(false);
    }
  };

  // 5. Iniciar selección y restauración de archivo (Nativo en Android / Fallback en Web)
  const handleRestoreFromFile = async () => {
    if (Capacitor.isNativePlatform()) {
      setIsImporting(true);
      try {
        const res = await pickAndRestoreBackup();
        if (res.canceled) return;
        if (res.success) {
          onShowToast('¡Datos del semestre restaurados correctamente!');
          if (refreshStorageEstimate) await refreshStorageEstimate();
          return;
        }
      } catch (err: unknown) {
        if (err instanceof Error) {
          onShowToast(err.message);
        } else {
          onShowToast('Error al restaurar los datos desde el archivo.');
        }
        return;
      } finally {
        setIsImporting(false);
      }
    }

    // Fallback para navegador web
    fileInputRef.current?.click();
  };

  // 5.1 Fallback para navegador Web mediante input HTML
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      await importDatabaseBackup(file);
      onShowToast('¡Datos del semestre restaurados correctamente!');
      if (refreshStorageEstimate) await refreshStorageEstimate();
    } catch (err: unknown) {
      if (err instanceof Error) {
        onShowToast(err.message);
      } else {
        onShowToast('Error al restaurar los datos desde el archivo.');
      }
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // 6. Restaurar desde texto JSON pegado
  const handleRestoreFromPaste = async () => {
    if (!pastedJson.trim()) {
      setPasteError('Por favor pega el código JSON de tu respaldo.');
      return;
    }
    setPasteError(null);
    setIsImporting(true);
    try {
      await restoreFromRawJson(pastedJson.trim());
      setIsPasteModalOpen(false);
      setPastedJson('');
      onShowToast('¡Datos del semestre restaurados con éxito desde el texto pegado!');
      if (refreshStorageEstimate) await refreshStorageEstimate();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setPasteError(err.message);
      } else {
        setPasteError('El texto no corresponde a un formato JSON válido de Agenda Universitaria.');
      }
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className={`md-card space-y-4 rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-4 text-[var(--color-md-on-surface)] shadow-2xs sm:rounded-3xl sm:p-5 ${
        compact ? 'text-xs' : ''
      }`}
    >
      <section className="space-y-2" aria-label="Guardar una copia">
        <h4 className="text-sm font-bold">Guardar una copia</h4>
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
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors duration-150 ${
                  selected
                    ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                    : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-card-bg)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)]'
                }`}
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
                  <span className="flex items-center gap-1.5 text-xs font-bold">
                    {option.title}
                    {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                  <span className="mt-0.5 block text-11px leading-snug opacity-80">{option.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ActionTile
            tone="primary"
            icon={<FolderDown className="h-4 w-4" />}
            title="Guardar en Descargas"
            subtitle="Crea un archivo .json"
            onClick={handleSaveToDownloads}
            disabled={isExporting}
          />
          <ActionTile
            tone="primary"
            icon={<Share2 className="h-4 w-4" />}
            title="Compartir respaldo"
            subtitle="WhatsApp, Drive o Gmail"
            onClick={handleShare}
            disabled={isExporting}
          />
        </div>
        <Disclosure
          title="Más formas de guardar"
          summary="Elegir la carpeta o copiar el texto"
          icon={<Download />}
          open={moreSaveOpen}
          onToggle={() => setMoreSaveOpen((value) => !value)}
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ActionTile
              icon={<Download className="h-4 w-4" />}
              title="Guardar como…"
              subtitle="Elegir carpeta de destino"
              onClick={handleSaveWithPicker}
              disabled={isExporting}
            />
            <ActionTile
              icon={copiedRecently ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              title={copiedRecently ? '¡Copiado!' : 'Copiar el texto de la copia'}
              subtitle="Para pegarlo en tus notas"
              onClick={handleCopyClipboard}
              disabled={isExporting}
            />
          </div>
        </Disclosure>
      </section>

      <section className="space-y-2 border-t border-[var(--color-md-outline-variant)] soft:border-transparent pt-4" aria-label="Restaurar respaldo">
        <div>
          <h4 className="text-sm font-bold">Restaurar copia de seguridad</h4>
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">
            Reemplaza tus datos actuales por los de la copia. Una copia completa también trae tu perfil, tu foto y tus colores.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ActionTile
            icon={isImporting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            title="Restaurar desde archivo"
            subtitle="Selecciona tu archivo .json"
            onClick={handleRestoreFromFile}
            disabled={isImporting}
          />
        </div>
        <Disclosure
          title="Más formas de restaurar"
          summary="Pegar el texto de una copia"
          icon={<ClipboardPaste />}
          open={moreRestoreOpen}
          onToggle={() => setMoreRestoreOpen((value) => !value)}
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ActionTile
              icon={<ClipboardPaste className="h-4 w-4" />}
              title="Restaurar pegando texto"
              subtitle="Pega el texto de la copia"
              onClick={() => setIsPasteModalOpen(true)}
              disabled={isImporting}
            />
          </div>
        </Disclosure>
        <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
      </section>

      <footer className="flex items-center justify-between gap-2 border-t border-[var(--color-md-outline-variant)] soft:border-transparent pt-3 text-xs text-[var(--color-md-on-surface-variant)]">
        <span className="flex items-center gap-1.5 font-medium">
          <ShieldCheck className="h-4 w-4 text-[var(--color-md-primary)]" aria-hidden="true" />
          Tus datos viven solo en este dispositivo
        </span>
        <span className="shrink-0 whitespace-nowrap font-bold text-[var(--color-md-on-surface)]">
          {storageEstimate.usedMB} MB usados
        </span>
      </footer>

      <Modal
        isOpen={isPasteModalOpen}
        onClose={() => {
          setIsPasteModalOpen(false);
          setPasteError(null);
        }}
        title="Restaurar pegando JSON"
        maxWidth="lg"
      >
        <div className="space-y-3">
          <p className="flex items-start gap-2 rounded-xl bg-[var(--color-md-surface-container-high)] p-3 text-xs text-[var(--color-md-on-surface)]">
            <FileCode className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
            Pega el contenido completo de tu respaldo. Se reemplazarán las materias, docentes, horarios y apuntes.
          </p>

          <label htmlFor="backup-paste" className="sr-only">
            Contenido JSON del respaldo
          </label>
          <textarea
            id="backup-paste"
            value={pastedJson}
            onChange={(e) => {
              setPastedJson(e.target.value);
              if (pasteError) setPasteError(null);
            }}
            placeholder='Pega aquí el JSON que empieza con { "version": 2, … }'
            rows={6}
            aria-invalid={pasteError !== null}
            className={`${formInputClass} resize-y font-mono text-xs`}
          />

          {pasteError && (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[var(--color-md-outline)] bg-[var(--color-md-surface-container)] p-3 text-xs font-medium text-[var(--color-md-on-surface)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
              {pasteError}
            </p>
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
            <Button icon={<ArchiveRestore className="h-4 w-4" aria-hidden="true" />} variant="primary" size="sm" onClick={handleRestoreFromPaste} disabled={isImporting || !pastedJson.trim()}>
              {isImporting ? 'Restaurando…' : 'Restaurar datos'}
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </div>
  );
};

interface ActionTileProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  disabled?: boolean;
  /** primary: acciones recomendadas (tono primario); neutral: alternativas. */
  tone?: 'primary' | 'neutral';
}

const ActionTile: React.FC<ActionTileProps> = ({ icon, title, subtitle, onClick, disabled = false, tone = 'neutral' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`group flex min-h-[52px] items-center gap-3 rounded-xl border px-3 py-2 text-left shadow-2xs transition-[transform,box-shadow,border-color,background-color,filter] duration-150 ease-out hover:shadow-xs active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${
      tone === 'primary'
        ? 'border-[var(--color-md-primary)]/35 bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] hover:border-[var(--color-md-primary)]/70 hover:brightness-[0.98]'
        : 'border-[var(--color-md-outline)]/60 bg-[var(--color-md-card-bg)] text-[var(--color-md-on-surface)] hover:border-[var(--color-md-outline)] hover:bg-[var(--color-md-surface-container)]'
    }`}
  >
    <span
      aria-hidden="true"
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
        tone === 'primary'
          ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
          : 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-primary)]'
      }`}
    >
      {icon}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-xs font-bold">{title}</span>
      <span className="block truncate text-11px opacity-80">{subtitle}</span>
    </span>
    {/* Chevron: lo distingue de los avisos informativos */}
    <ChevronRight
      className="h-4 w-4 shrink-0 opacity-60 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
      aria-hidden="true"
    />
  </button>
);
