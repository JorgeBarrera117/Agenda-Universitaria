import React from 'react';
import { useAppSettings } from '../../../features/settings/hooks/useAppSettings';

interface FormSectionProps {
  title?: string;
  description?: string;
  /** Acción discreta alineada a la derecha del título (p. ej. "+ Nuevo"). */
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/**
 * Bloque semántico dentro de FormSheet: título en Sentence case. Normalmente sin tarjeta propia (la
 * hoja las separa con divisores); con el acabado Suave (ADR 021) cada bloque es su propia tarjeta y
 * el papel tapiz se ve entre ellas.
 */
export const FormSection: React.FC<FormSectionProps> = ({ title, description, action, className = '', children }) => {
  const { settings } = useAppSettings();
  const ownCard = settings.cardSurfaceStyle === 'soft' ? 'md-card rounded-[24px] bg-[var(--md-card-surface)]' : '';
  return (
    <section className={`space-y-3 p-4 sm:p-5 ${ownCard} ${className}`}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h3 className="text-sm font-bold text-[var(--color-md-on-surface)]">{title}</h3>}
            {description && <p className="mt-0.5 text-xs text-[var(--color-md-on-surface-variant)]">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
};
