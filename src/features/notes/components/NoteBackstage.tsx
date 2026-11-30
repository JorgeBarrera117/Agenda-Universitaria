import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileCode2, FileDown, Info, Printer, Share2, type LucideIcon } from 'lucide-react';
import type { EditorCommand } from './RichTextEditor';
import { useBackButton, BACK_PRIORITY } from '../../../shared/hooks/useBackButton';

type BackstagePanel = 'info' | 'export' | 'share' | 'print';

interface NoteBackstageProps {
  onClose: () => void;
  title: string;
  subjectLabel: string;
  createdLabel: string;
  savedLabel: string;
  words: number;
  chars: number;
  tags: string[];
  /** Los comandos del apartado «Archivo» (compartir, Word, Markdown, imprimir). */
  commands: EditorCommand[];
}

const PANELS: { id: BackstagePanel; label: string; icon: LucideIcon }[] = [
  { id: 'info', label: 'Información', icon: Info },
  { id: 'export', label: 'Exportar', icon: FileDown },
  { id: 'share', label: 'Compartir', icon: Share2 },
  { id: 'print', label: 'Imprimir', icon: Printer },
];

/** Opciones de cada apartado: el comando (por id) con su explicación. */
const PANEL_ACTIONS: Record<Exclude<BackstagePanel, 'info'>, { command: string; title: string; description: string; icon: LucideIcon }[]> = {
  export: [
    { command: 'docx', title: 'Documento de Word (.docx)', description: 'Para abrirlo y seguir editándolo en Word o Google Docs.', icon: FileDown },
    { command: 'md', title: 'Markdown (.md)', description: 'Texto con formato sencillo, para Obsidian u otras apps de notas.', icon: FileCode2 },
    { command: 'print', title: 'PDF', description: 'Se abre la ventana de impresión: elige «Guardar como PDF».', icon: Printer },
  ],
  share: [
    {
      command: 'share',
      title: 'Compartir el apunte',
      description: 'Envía el apunte con sus fotos para abrirlo en otra Agenda Universitaria.',
      icon: Share2,
    },
  ],
  print: [{ command: 'print', title: 'Imprimir o guardar como PDF', description: 'Con la hoja A4 y los márgenes del apunte.', icon: Printer }],
};

/**
 * PC: el apartado «Archivo» a pantalla completa, como la vista Backstage de Word. A la izquierda
 * los apartados (Información, Exportar, Compartir, Imprimir) y a la derecha su contenido. Usa los
 * mismos comandos que el apartado «Archivo» de la cinta del teléfono.
 */
export const NoteBackstage: React.FC<NoteBackstageProps> = ({ onClose, title, subjectLabel, createdLabel, savedLabel, words, chars, tags, commands }) => {
  const [panel, setPanel] = useState<BackstagePanel>('info');
  const backRef = useRef<HTMLButtonElement>(null);

  useBackButton(() => {
    onClose();
    return true;
  }, BACK_PRIORITY.OVERLAY);

  // Foco en «Volver al apunte» al abrir; Escape cierra (la referencia evita repetir el foco en cada dibujo)
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    backRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const run = (id: string) => {
    const command = commands.find((item) => item.id === id);
    if (!command || command.disabled) return;
    onClose();
    command.run();
  };

  const current = PANELS.find((item) => item.id === panel) ?? PANELS[0];

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="note-backstage-title" className="m3-sheet-enter fixed inset-0 z-50 flex bg-[var(--color-md-surface)]">
      <nav aria-label="Archivo" className="flex w-64 shrink-0 flex-col gap-1 bg-[var(--color-md-primary)] p-3 text-[var(--color-md-on-primary)]">
        <button
          ref={backRef}
          type="button"
          onClick={onClose}
          className="mb-3 inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold transition-colors hover:bg-white/15"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          Volver al apunte
        </button>
        {PANELS.map((item) => {
          const Icon = item.icon;
          const selected = item.id === panel;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={selected ? 'page' : undefined}
              onClick={() => setPanel(item.id)}
              className={`inline-flex h-11 items-center gap-3 rounded-xl px-3 text-left text-sm transition-colors ${
                selected ? 'bg-white/20 font-bold' : 'hover:bg-white/10'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <main className="min-w-0 flex-1 overflow-y-auto px-12 py-10">
        <div className="max-w-2xl">
          <h2 id="note-backstage-title" className="text-3xl font-black tracking-tight text-[var(--color-md-on-surface)]">
            {current.label}
          </h2>

          {panel === 'info' ? (
            <div className="mt-6">
              <p className="text-xl font-bold text-[var(--color-md-on-surface)]">{title}</p>
              <dl className="mt-5 grid grid-cols-[10rem_1fr] gap-x-6 gap-y-3 text-sm">
                <dt className="text-[var(--color-md-on-surface-variant)]">Materia</dt>
                <dd className="text-[var(--color-md-on-surface)]">{subjectLabel}</dd>
                <dt className="text-[var(--color-md-on-surface-variant)]">Creado</dt>
                <dd className="text-[var(--color-md-on-surface)]">{createdLabel}</dd>
                <dt className="text-[var(--color-md-on-surface-variant)]">Guardado</dt>
                <dd className="text-[var(--color-md-on-surface)]">{savedLabel}</dd>
                <dt className="text-[var(--color-md-on-surface-variant)]">Palabras</dt>
                <dd className="tabular-nums text-[var(--color-md-on-surface)]">{words}</dd>
                <dt className="text-[var(--color-md-on-surface-variant)]">Caracteres</dt>
                <dd className="tabular-nums text-[var(--color-md-on-surface)]">{chars}</dd>
                <dt className="text-[var(--color-md-on-surface-variant)]">Etiquetas</dt>
                <dd className="text-[var(--color-md-on-surface)]">{tags.length > 0 ? tags.map((tag) => `#${tag}`).join('  ') : 'Sin etiquetas'}</dd>
              </dl>
            </div>
          ) : (
            <ul className="mt-6 space-y-3">
              {PANEL_ACTIONS[panel].map((action) => {
                const command = commands.find((item) => item.id === action.command);
                const Icon = action.icon;
                return (
                  <li key={`${panel}-${action.command}`}>
                    <button
                      type="button"
                      onClick={() => run(action.command)}
                      disabled={!command || command.disabled}
                      className="flex w-full items-center gap-4 rounded-2xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] p-4 text-left transition-colors hover:border-[var(--color-md-outline)] hover:bg-[var(--color-md-surface-container-high)] disabled:opacity-40"
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]">
                        <Icon className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-base font-bold text-[var(--color-md-on-surface)]">{action.title}</span>
                        <span className="block text-sm text-[var(--color-md-on-surface-variant)]">{action.description}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
};
