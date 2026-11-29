import React from 'react';

interface FormFieldProps {
  /** id del control que etiqueta; el input hijo debe usar el mismo id. */
  htmlFor: string;
  label: string;
  required?: boolean;
  hint?: string;
  /**
   * Error de este campo. Si se pasa (aunque sea null), se reserva una región role="alert" con id
   * `${htmlFor}-error`: el control debe enlazarla con aria-describedby y marcar aria-invalid.
   */
  error?: string | null;
  className?: string;
  children: React.ReactNode;
}

/** Etiqueta en Sentence case + control + texto de ayuda opcional. */
export const FormField: React.FC<FormFieldProps> = ({ htmlFor, label, required = false, hint, error, className = '', children }) => (
  <div className={`space-y-1.5 ${className}`}>
    <label htmlFor={htmlFor} className="block text-xs font-semibold text-[var(--color-md-on-surface)]">
      {label}
      {required && (
        <span className="text-[var(--color-md-primary)]" aria-hidden="true">
          {' '}*
        </span>
      )}
    </label>
    {children}
    {hint && <p className="text-11px text-[var(--color-md-on-surface-variant)]">{hint}</p>}
    {/* La región existe desde el inicio: así el lector de pantalla anuncia el error en cuanto aparece */}
    {error !== undefined && (
      <p id={`${htmlFor}-error`} role="alert" className={error ? 'text-xs font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]' : 'sr-only'}>
        {error ?? ''}
      </p>
    )}
  </div>
);
