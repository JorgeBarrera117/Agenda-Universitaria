import { useEffect } from 'react';
import { agendaRepository } from '../repositories/agendaRepository';
import { useTodayKey } from './useTodayKey';

/**
 * Cumpleaños y recordatorios «cada año» (ADR 043): al abrir la app y al pasar la medianoche, los que
 * ya pasaron se mueven a su fecha del año siguiente.
 */
export function useYearlyRollover(): void {
  const todayKey = useTodayKey();
  useEffect(() => {
    agendaRepository.rollYearly(todayKey).catch(() => {
      // Si falla, se intenta otra vez al día siguiente; los avisos ya usan la fecha del próximo año
    });
  }, [todayKey]);
}
