import React from 'react';
import { Sparkles, TrendingUp, Wrench } from 'lucide-react';
import { CHANGE_GROUP_LABELS, type ChangeKind, type ChangelogEntry } from '../constants/changelog';

const KIND_STYLES: Record<ChangeKind, { icon: React.ReactNode; className: string }> = {
  nuevo: {
    icon: <Sparkles className="h-3 w-3" aria-hidden="true" />,
    className: 'bg-[var(--color-md-primary)]/10 text-[var(--color-md-primary)]',
  },
  mejora: {
    icon: <TrendingUp className="h-3 w-3" aria-hidden="true" />,
    className: 'bg-[var(--color-md-on-surface)]/[0.06] text-[var(--color-md-on-surface-variant)]',
  },
  correccion: {
    icon: <Wrench className="h-3 w-3" aria-hidden="true" />,
    className: 'bg-[var(--color-md-success-container)] text-[var(--color-md-on-success-container)]',
  },
};

const KIND_ORDER: readonly ChangeKind[] = ['nuevo', 'mejora', 'correccion'];

const formatDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

interface ChangelogEntryCardProps {
  entry: ChangelogEntry;
  /** Marca la versión instalada. */
  isCurrent?: boolean;
  /** Sin borde ni fondo propios (dentro de un modal o de otra tarjeta). */
  plain?: boolean;
}

/** Una versión del historial: número, fecha, tema y los cambios agrupados (lo nuevo, las mejoras y las correcciones). */
export const ChangelogEntryCard: React.FC<ChangelogEntryCardProps> = ({ entry, isCurrent = false, plain = false }) => (
  <article
    aria-label={`Versión ${entry.version}`}
    className={
      plain
        ? 'space-y-2'
        : `md-card space-y-2 rounded-3xl border bg-[var(--md-card-surface)] p-4 shadow-xs ${
            isCurrent ? 'border-[var(--color-md-primary)]' : 'border-[var(--color-md-outline-variant)]'
          }`
    }
  >
    <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <h3 className="text-sm font-black text-[var(--color-md-on-surface)]">v{entry.version}</h3>
      {isCurrent && (
        <span className="rounded-full bg-[var(--color-md-primary)] px-2 py-0.5 text-11px font-bold text-[var(--color-md-on-primary)]">
          Tu versión
        </span>
      )}
      <span className="text-11px text-[var(--color-md-on-surface-variant)]">{formatDate(entry.date)}</span>
    </header>
    <p className="text-sm font-bold text-[var(--color-md-on-surface)]">{entry.title}</p>
    {/* Por grupos, con el tipo dicho una sola vez: una etiqueta en cada línea era más ruido que ayuda */}
    {KIND_ORDER.map((kind) => {
      const changes = entry.changes.filter((change) => change.kind === kind);
      if (changes.length === 0) return null;
      return (
        <section key={kind} className="space-y-1.5">
          <h4 className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${KIND_STYLES[kind].className}`}>
            {KIND_STYLES[kind].icon}
            {CHANGE_GROUP_LABELS[kind]}
          </h4>
          <ul className="list-disc space-y-1 pl-5 text-13px leading-relaxed text-[var(--color-md-on-surface)] marker:text-[var(--color-md-outline)]">
            {changes.map((change) => (
              <li key={change.text}>{change.text}</li>
            ))}
          </ul>
        </section>
      );
    })}
  </article>
);
