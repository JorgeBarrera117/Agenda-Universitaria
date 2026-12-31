import React from 'react';
import { HeaderDataPill, NotchPiece } from '../../../shared/components/SectionTabPieces';
import { useWeather } from '../state/weatherStore';
import { weatherNow } from '../utils/weatherSummary';
import { WeatherIcon } from './WeatherIcon';

interface WeatherNowPieceProps {
  todayKey: string;
  onOpen: () => void;
  /** `notch`: en el hueco de la cabecera de PC. `header`: píldora de la del teléfono. `chip`: la de los demás acabados. */
  variant: 'notch' | 'header' | 'chip';
}

/** El clima de ahora en la cabecera del Horario, la primera pantalla de la app (ADR 052). Abre la página. */
export const WeatherNowPiece: React.FC<WeatherNowPieceProps> = ({ todayKey, onOpen, variant }) => {
  const { text, label, code } = weatherNow(useWeather(), todayKey);
  if (variant === 'chip') {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        className="hit-44 inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--color-md-secondary-container)] px-3 text-xs font-bold text-[var(--color-md-on-secondary-container)] transition-[filter,transform] duration-150 ease-out hover:brightness-[0.97] active:scale-95"
      >
        <WeatherIcon code={code} className="h-4 w-4 shrink-0" />
        {text}
      </button>
    );
  }
  if (variant === 'notch') {
    return (
      <button type="button" onClick={onOpen} aria-label={label} className="rounded-2xl transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[0.98]">
        <NotchPiece icon={<WeatherIcon code={code} />}>{text}</NotchPiece>
      </button>
    );
  }
  return (
    <button type="button" onClick={onOpen} aria-label={label} className="hit-44 rounded-full transition-transform duration-150 active:scale-[0.98]">
      <HeaderDataPill icon={<WeatherIcon code={code} />} opens>
        <span className="max-w-[10rem] truncate sm:max-w-none">{text}</span>
      </HeaderDataPill>
    </button>
  );
};
