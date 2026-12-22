import React from 'react';
import { M3Switch } from '../../settings/components/SettingsPrimitives';

interface SwitchRowProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

/** Una regla de la sala con su interruptor. Van juntas en `SwitchGroup`, no cada una en su cajita. */
export const SwitchRow: React.FC<SwitchRowProps> = ({ title, description, checked, onChange, disabled = false }) => (
  <li className="flex min-h-14 items-center justify-between gap-3 py-2">
    <span className={`min-w-0 ${disabled ? 'opacity-60' : ''}`}>
      <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">{title}</span>
      <span className="block text-xs text-[var(--color-md-on-surface-variant)]">{description}</span>
    </span>
    <M3Switch checked={checked} onChange={onChange} label={title} disabled={disabled} />
  </li>
);

/** Reglas que tratan de lo mismo, en una lista con divisores y su título (proximidad y región común). */
export const SwitchGroup: React.FC<{ title?: string; children: React.ReactNode }> = ({ title, children }) => (
  <div>
    {title && <p className="pt-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">{title}</p>}
    <ul className="divide-y divide-[var(--color-md-outline-variant)]/40" aria-label={title}>
      {children}
    </ul>
  </div>
);
