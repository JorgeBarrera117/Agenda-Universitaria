import React from 'react';
import { UserRound } from 'lucide-react';
import { initialsOf } from '../studentIdentity';

interface StudentAvatarProps {
  avatarUrl?: string;
  name?: string;
  /** Tamaño, radio y tipografía de las iniciales (ej. "h-11 w-11 rounded-2xl text-sm"). */
  className?: string;
  /** Qué mostrar sin foto ni nombre; por defecto, la silueta de una persona. */
  fallback?: React.ReactNode;
}

/**
 * Avatar del estudiante con tres niveles: foto de perfil → monograma con el color primario del
 * tema → silueta de persona en un fondo tonal (no el ícono de la app: el avatar es de la persona).
 * Es decorativo (aria-hidden): el nombre ya se lee en el texto vecino.
 */
export const StudentAvatar: React.FC<StudentAvatarProps> = ({ avatarUrl, name, className = '', fallback }) => {
  const trimmedName = name?.trim();

  if (avatarUrl) {
    return (
      <span aria-hidden="true" className={`block shrink-0 overflow-hidden bg-[var(--color-md-surface-container-high)] ${className}`}>
        <img src={avatarUrl} alt="" className="h-full w-full object-cover" draggable={false} />
      </span>
    );
  }

  if (trimmedName) {
    return (
      <span
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center bg-[var(--color-md-primary)] font-black text-[var(--color-md-on-primary)] ${className}`}
      >
        {initialsOf(trimmedName)}
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center overflow-hidden ${
        fallback ? '' : 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]'
      } ${className}`}
    >
      {fallback ?? <UserRound className="h-[58%] w-[58%]" strokeWidth={2} />}
    </span>
  );
};
