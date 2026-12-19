import React, { useState, useRef } from 'react';
import {
  FileText,
  FileDown,
  Presentation,
  Table,
  File,
  Plus,
  Trash2,
  X,
  Link as LinkIcon,
  HardDrive,
  FolderOpen,
  ArrowUpRight,
  Save,
} from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { ContextualToast } from '../../../shared/components/ContextualToast';
import { SubjectBadge } from './SubjectIcon';
import { useSubjectDocuments, type SubjectDocumentItem } from '../hooks/useSubjectDocuments';
import type { Subject } from '../types';

interface SubjectDocumentsModalProps {
  subject: Subject | null;
  isOpen: boolean;
  onClose: () => void;
}

export const SubjectDocumentsModal: React.FC<SubjectDocumentsModalProps> = ({
  subject,
  isOpen,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    documents,
    addLocalDocument,
    addExternalLink,
    openDocument,
    deleteDocument,
  } = useSubjectDocuments(subject?.id);

  const [isAddingLink, setIsAddingLink] = useState(false);
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isOpeningId, setIsOpeningId] = useState<string | null>(null);

  if (!subject) return null;

  // Manejar selección de archivo local
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setError(null);
      await addLocalDocument(subject.id, file);
      // Limpiar input
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: unknown) {
      if (err instanceof Error) setError(err.message);
      else setError('Error al vincular el archivo.');
    }
  };

  // Guardar enlace externo
  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkName.trim() || !linkUrl.trim()) {
      setError('Escribe un nombre y la URL del enlace.');
      return;
    }

    try {
      setError(null);
      await addExternalLink(subject.id, linkName.trim(), linkUrl.trim());
      setLinkName('');
      setLinkUrl('');
      setIsAddingLink(false);
    } catch (err: unknown) {
      if (err instanceof Error) setError(err.message);
      else setError('Error al guardar el enlace.');
    }
  };

  // Abrir documento
  const handleOpenDoc = async (doc: SubjectDocumentItem) => {
    try {
      setIsOpeningId(doc.id);
      setError(null);
      await openDocument(doc);
    } catch (err: unknown) {
      if (err instanceof Error) setError(err.message);
      else setError('No se pudo abrir el archivo.');
    } finally {
      setIsOpeningId(null);
    }
  };

  // Helper para formato de peso de archivo
  const formatFileSize = (bytes?: number): string => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Helper para glifo y color de formato
  const getFormatVisuals = (ext: string, isLink?: boolean) => {
    if (isLink) {
      return {
        bg: '#00639B',
        icon: <LinkIcon className="w-5 h-5 text-white" />,
        label: 'ENLACE',
      };
    }

    const clean = ext.toLowerCase();
    switch (clean) {
      case 'doc':
      case 'docx':
        return {
          bg: '#185ABD', // Microsoft Word Blue
          icon: <FileText className="w-5 h-5 text-white" />,
          label: 'WORD',
        };
      case 'pdf':
        return {
          bg: '#D9381E', // Adobe Acrobat Red
          icon: <FileDown className="w-5 h-5 text-white" />,
          label: 'PDF',
        };
      case 'ppt':
      case 'pptx':
        return {
          bg: '#D04423', // PowerPoint Orange
          icon: <Presentation className="w-5 h-5 text-white" />,
          label: 'SLIDES',
        };
      case 'xls':
      case 'xlsx':
        return {
          bg: '#107C41', // Excel Green
          icon: <Table className="w-5 h-5 text-white" />,
          label: 'EXCEL',
        };
      default:
        return {
          bg: '#5E6B7A',
          icon: <File className="w-5 h-5 text-white" />,
          label: clean.toUpperCase(),
        };
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="" maxWidth="lg">
      <div className="space-y-4 -mt-2">
        {/* Cabecera Material Design 3 */}
        <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[var(--color-md-surface-container-low)] border border-[var(--color-md-outline-variant)]/60 shadow-xs">
          <SubjectBadge icon={subject.icon} color={subject.color} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-11px font-mono font-black bg-[var(--color-md-on-surface)] text-[var(--color-md-surface)] tracking-wider shadow-2xs">
                {subject.code || 'MATERIA'}
              </span>
              <span className="text-11px font-bold text-[var(--color-md-on-surface-variant)]">
                Archivos de la materia
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-[var(--color-md-on-surface)] truncate leading-tight mt-0.5">
              {subject.name}
            </h3>
          </div>
        </div>

        {/* Input Oculto de Archivos Locales */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Barra de Acciones para Vincular */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="text-xs font-bold text-[var(--color-md-on-surface-variant)]">
            Archivos Vinculados ({documents.length})
          </div>

          <div className="flex items-center gap-2.5">
            {/* Botón Vincular Archivo Local */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full text-xs sm:text-sm font-extrabold bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] hover:bg-[var(--color-md-primary-hover)] transition-all active:scale-95 shadow-sm cursor-pointer"
            >
              <HardDrive className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.3]" />
              <span>Vincular Archivo</span>
            </button>

            {/* Botón Vincular Enlace (Drive / Web) */}
            <button
              type="button"
              onClick={() => setIsAddingLink(!isAddingLink)}
              className="inline-flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-full text-xs sm:text-sm font-extrabold bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-primary-container)] hover:text-[var(--color-md-on-primary-container)] transition-all active:scale-95 cursor-pointer"
            >
              <LinkIcon className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.3]" />
              <span>Enlace</span>
            </button>
          </div>
        </div>

        {/* Formulario Inline para Enlaces Web / Drive */}
        {isAddingLink && (
          <form
            onSubmit={handleSaveLink}
            className="p-3.5 rounded-2xl bg-[var(--color-md-surface-container)] border border-[var(--color-md-primary)]/30 space-y-2.5 animate-in fade-in duration-150"
          >
            <div className="text-xs font-black text-[var(--color-md-on-surface)] flex items-center justify-between">
              <span>Vincular Enlace (Google Drive / OneDrive / Web)</span>
              <button
                type="button"
                onClick={() => setIsAddingLink(false)}
                aria-label="Cerrar formulario de enlace"
                className="text-[var(--color-md-on-surface-variant)] hover:text-[var(--color-md-on-surface)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Nombre (ej. Diapositivas Drive)"
                value={linkName}
                onChange={(e) => setLinkName(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-[var(--color-md-surface-container-lowest)] border border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface)] placeholder:text-[var(--color-md-on-surface-variant)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--color-md-primary)]"
              />
              <input
                type="url"
                placeholder="https://drive.google.com/..."
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-[var(--color-md-surface-container-lowest)] border border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface)] placeholder:text-[var(--color-md-on-surface-variant)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--color-md-primary)]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsAddingLink(false)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-on-surface)]/10 rounded-full cursor-pointer"
              ><X className="h-4 w-4 shrink-0" aria-hidden="true" />
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] hover:bg-[var(--color-md-primary-hover)] rounded-full shadow-2xs cursor-pointer"
              ><Save className="h-4 w-4 shrink-0" aria-hidden="true" />
                Guardar Enlace
              </button>
            </div>
          </form>
        )}

        {/* Mensaje de error contextual centrado y translúcido */}
        <ContextualToast
          message={error}
          variant="error"
          bottomOffset="compact"
          onClose={() => setError(null)}
        />

        {/* Lista de Documentos Vinculados */}
        {documents.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-[24px] border-2 border-dashed border-[var(--color-md-outline-variant)]/70 space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-[var(--color-md-surface-container-high)] text-[var(--color-md-primary)] flex items-center justify-center mx-auto shadow-xs">
              <FolderOpen className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-[var(--color-md-on-surface)]">
              Sin archivos vinculados
            </h4>
            <p className="text-xs text-[var(--color-md-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
              Vincula guías en PDF, libros, informes de Word o presentaciones guardadas en tu celular para abrirlas en un toque desde la agenda.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-full text-xs sm:text-sm font-extrabold bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] hover:bg-[var(--color-md-primary-hover)] transition-all cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
              <span>Vincular mi primer archivo</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1 custom-scrollbar">
            {documents.map((doc) => {
              const visuals = getFormatVisuals(doc.fileExtension, doc.isExternalLink);
              const isOpening = isOpeningId === doc.id;

              return (
                <div
                  key={doc.id}
                  onClick={() => !isOpening && handleOpenDoc(doc)}
                  className={`p-3 rounded-2xl bg-[var(--color-md-surface-container-lowest)] border border-[var(--color-md-outline-variant)]/70 flex items-center justify-between gap-3 shadow-2xs hover:shadow-xs hover:border-[var(--color-md-primary)]/40 transition-all group cursor-pointer active:scale-[0.98] select-none ${
                    isOpening ? 'opacity-70 ring-2 ring-[var(--color-md-primary)]/40' : ''
                  }`}
                >
                  {/* Lado Izquierdo: Ícono representativo y Metadatos */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Squircle de Formato */}
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ring-1 ring-white/20 select-none"
                      style={{ backgroundColor: visuals.bg }}
                    >
                      {visuals.icon}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs sm:text-sm font-bold text-[var(--color-md-on-surface)] truncate group-hover:text-[var(--color-md-primary)] transition-colors">
                        {doc.name}
                      </h4>
                      <div className="flex items-center gap-2 text-11px text-[var(--color-md-on-surface-variant)] mt-0.5 flex-wrap">
                        <span className="font-mono font-bold px-1.5 py-0.2 rounded bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface-variant)]">
                          {visuals.label}
                        </span>
                        {doc.sizeBytes && (
                          <>
                            <span>•</span>
                            <span>{formatFileSize(doc.sizeBytes)}</span>
                          </>
                        )}
                        <span>•</span>
                        <span>
                          {new Date(doc.createdAt).toLocaleDateString('es-ES', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Lado Derecho: Botón de Abrir y Eliminar */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isOpening}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenDoc(doc);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] hover:brightness-95 active:scale-95 transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                      title="Abrir en la aplicación correspondiente"
                    >
                      <ArrowUpRight className={`w-3.5 h-3.5 ${isOpening ? 'animate-spin' : ''}`} />
                      <span className="inline">
                        {isOpening ? 'Abriendo...' : 'Abrir'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteDocument(doc.id);
                      }}
                      className="hit-44 w-8 h-8 rounded-full flex items-center justify-center text-[var(--color-md-on-surface-variant)] hover:text-[var(--color-md-error)] hover:bg-[var(--color-md-error)]/10 transition-colors cursor-pointer"
                      title="Quitar acceso directo"
                      aria-label="Quitar acceso directo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
};
