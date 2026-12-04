import React from 'react';

/**
 * Sello de Navidad que se pega en la esquina de la foto del estudiante, en la barra superior.
 * Es una pieza redonda de papel con una rama de acebo dibujada a tinta (trazo del color del texto,
 * como los dibujos del papel tapiz), hojas verdes y bayas rojas. Reemplaza al gorro de Santa, que
 * no iba con el estilo «Papel y tinta» (ADR 021). Colores fijos de hojas y bayas: es un adorno
 * reconocible, no un elemento de la interfaz.
 */
export const HollyBadge: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span
    aria-hidden="true"
    className={`flex items-center justify-center rounded-full bg-[var(--color-md-card-bg)] text-[var(--color-md-on-surface)] shadow-[0_1px_2px_rgb(0_0_0/0.12),0_4px_10px_-2px_rgb(0_0_0/0.22)] ring-1 ring-[var(--color-md-outline-variant)]/50 ${className}`}
  >
    <svg
      viewBox="0 0 24 24"
      className="h-[78%] w-[78%]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
    >
      {/* Hojas de acebo, con el borde ondulado */}
      <path
        d="M11.5 13.5C9.6 13.6 8.6 12.4 7.2 12.6C7.6 11.4 6.6 10.5 5.2 10.4C5.9 9.4 5.3 8.2 3.8 7.8C5.4 6.9 7.3 7.6 8.2 6.7C8.4 8.1 9.7 8.4 10.2 9.6C9.5 10.5 11 11.8 11.5 13.5Z"
        fill="#2E7D32"
      />
      <path
        d="M12.5 13.5C14.4 13.6 15.4 12.4 16.8 12.6C16.4 11.4 17.4 10.5 18.8 10.4C18.1 9.4 18.7 8.2 20.2 7.8C18.6 6.9 16.7 7.6 15.8 6.7C15.6 8.1 14.3 8.4 13.8 9.6C14.5 10.5 13 11.8 12.5 13.5Z"
        fill="#388E3C"
      />
      {/* Bayas */}
      <circle cx="10.3" cy="15.2" r="2" fill="#C62828" />
      <circle cx="13.7" cy="15.2" r="2" fill="#C62828" />
      <circle cx="12" cy="17.9" r="2" fill="#D32F2F" />
    </svg>
  </span>
);
