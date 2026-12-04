import React from 'react';

interface EmptyStateProps {
  /** Ícono de lucide; va en una ficha redondeada del color principal. */
  icon?: React.ReactNode;
  /** Ilustración propia en lugar del ícono (p. ej. las fichas de formatos de Archivos). */
  art?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  /** Acción principal (o «Borrar filtro»): un botón ya armado. */
  action?: React.ReactNode;
  className?: string;
}

/**
 * Estado vacío común (ADR 021): recuadro de borde punteado con ficha, título, explicación y una
 * acción. Lleva `md-card`, así que sigue el acabado elegido: con Suave queda sin borde y con la
 * sombra amplia, como el resto de tarjetas sobre el papel tapiz.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({ icon, art, title, description, action, className = '' }) => (
  <div
    className={`md-card rounded-[24px] border-2 border-dashed border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] px-5 py-10 text-center ${className}`}
  >
    {art ??
      (icon && (
        <div
          aria-hidden="true"
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] shadow-2xs [&>svg]:h-6 [&>svg]:w-6"
        >
          {icon}
        </div>
      ))}
    <h3 className={`text-sm font-bold text-[var(--color-md-on-surface)] ${art || icon ? 'mt-3' : ''}`}>{title}</h3>
    {description && (
      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">{description}</p>
    )}
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);
