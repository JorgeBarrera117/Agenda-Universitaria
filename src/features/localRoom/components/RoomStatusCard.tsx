import React from 'react';
import { CARD_SURFACE_CLASS } from '../../../shared/styles/surfaces';

interface RoomStatusCardProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  actions: React.ReactNode;
}

/** Espera y final de la sala: siempre en una tarjeta, nunca texto suelto sobre el papel tapiz. */
export const RoomStatusCard: React.FC<RoomStatusCardProps> = ({ icon, title, children, actions }) => (
  <div className="custom-scrollbar flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-6">
    <section className={`${CARD_SURFACE_CLASS} my-auto flex w-full max-w-md flex-col items-center p-6 text-center`} role="status">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] [&>svg]:h-7 [&>svg]:w-7">{icon}</span>
      <h2 className="mt-4 text-lg font-bold text-[var(--color-md-on-surface)]">{title}</h2>
      <div className="mt-1 space-y-1 text-sm text-[var(--color-md-on-surface-variant)]">{children}</div>
      <div className="mt-5 flex w-full flex-col gap-2 sm:flex-row-reverse sm:justify-center">{actions}</div>
    </section>
  </div>
);
