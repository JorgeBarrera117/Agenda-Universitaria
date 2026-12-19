import React from 'react';
import { CheckCircle2, Info, TriangleAlert } from 'lucide-react';

export type AlertTone = 'error' | 'warning' | 'success' | 'info';

export interface AlertBannerProps {
  tone: AlertTone;
  children: React.ReactNode;
  /** `md` para el mensaje principal de una pantalla; `sm` (por defecto) dentro de un formulario. */
  size?: 'sm' | 'md';
  /** Ícono propio; si no se indica, el del tono: el color nunca es la única señal. */
  icon?: React.ReactNode;
  /** Botones debajo del mensaje («Reintentar», «Descartar»). */
  actions?: React.ReactNode;
  /** Solo para la separación con lo de alrededor. */
  className?: string;
}

const TONE_CLASS: Record<AlertTone, string> = {
  error: 'bg-[var(--color-md-error-container)] text-[var(--color-md-on-error-container)]',
  warning: 'bg-[var(--color-md-warning-container)] text-[var(--color-md-on-warning-container)]',
  success: 'bg-[var(--color-md-success-container)] text-[var(--color-md-on-success-container)]',
  info: 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]',
};

const TONE_ICON: Record<AlertTone, React.ReactNode> = {
  error: <TriangleAlert />,
  warning: <TriangleAlert />,
  success: <CheckCircle2 />,
  info: <Info />,
};

/**
 * Aviso de error, advertencia, éxito o información, con los colores de estado de `index.css`. Un error
 * interrumpe al lector de pantalla (`alert`); lo demás se anuncia cuando termina de hablar (`status`).
 */
export const AlertBanner: React.FC<AlertBannerProps> = ({ tone, children, size = 'sm', icon, actions, className = '' }) => (
  <div
    role={tone === 'error' ? 'alert' : 'status'}
    className={`${TONE_CLASS[tone]} ${
      size === 'md' ? 'rounded-2xl p-3.5 text-sm' : 'rounded-xl px-3 py-2 text-xs font-semibold soft:rounded-2xl'
    } ${className}`}
  >
    <div className={`flex items-start ${size === 'md' ? 'gap-2.5 [&>span>svg]:h-5 [&>span>svg]:w-5' : 'gap-2 [&>span>svg]:h-4 [&>span>svg]:w-4'}`}>
      <span className="shrink-0" aria-hidden="true">
        {icon ?? TONE_ICON[tone]}
      </span>
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</div>
    </div>
    {actions}
  </div>
);
