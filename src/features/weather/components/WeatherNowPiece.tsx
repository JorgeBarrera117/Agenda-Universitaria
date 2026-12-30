import React from 'react';
import { HeaderDataPill } from '../../../shared/components/SectionTabPieces';
import { useWeather } from '../state/weatherStore';
import { weatherNow } from '../utils/weatherSummary';
import { WeatherIcon } from './WeatherIcon';

interface WeatherNowPieceProps {
  todayKey: string;
  onOpen: () => void;
  /** `header`: píldora de la cabecera de color (Suave). `chip`: la de los demás acabados. */
  variant: 'header' | 'chip';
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
  return (
    <button type="button" onClick={onOpen} aria-label={label} className="hit-44 rounded-full transition-transform duration-150 active:scale-[0.98]">
      <HeaderDataPill icon={<WeatherIcon code={code} />} opens>
        <span className="max-w-[10rem] truncate sm:max-w-none">{text}</span>
      </HeaderDataPill>
    </button>
  );
};
