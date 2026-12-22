import React, { useEffect } from 'react';
import { PageHeader } from '../../../shared/components/PageHeader';
import { BACK_PRIORITY, useBackButton } from '../../../shared/hooks/useBackButton';
import type { ScheduleSlot } from '../../schedule/types';
import type { Subject } from '../../subjects/types';
import { useWeather } from '../state/weatherStore';
import { WeatherPanels } from './WeatherPanels';

interface WeatherPageProps {
  slots: readonly ScheduleSlot[];
  subjects: readonly Subject[];
  onBack: () => void;
}

/** Pantalla «Clima» que se abre al tocar el clima del Horario: el pronóstico completo y su configuración. */
export const WeatherPage: React.FC<WeatherPageProps> = ({ slots, subjects, onBack }) => {
  const { enabled, place } = useWeather();
  useBackButton(() => {
    onBack();
    return true;
  }, BACK_PRIORITY.SUBVIEW);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <div className="glass-legible mx-auto w-full max-w-3xl space-y-3 pb-16 text-[var(--color-md-on-surface)]">
      <PageHeader title="Clima" subtitle={(enabled && place?.name) || 'Horario'} onBack={onBack} backLabel="Volver al horario" />
      <WeatherPanels slots={slots} subjects={subjects} />
    </div>
  );
};
