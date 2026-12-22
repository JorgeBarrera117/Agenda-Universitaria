import type { ToastAction } from '../../../shared/components/ContextualToast';
import { studyRepository } from '../repositories/studyRepository';
import { getStudyTimerState, studyTimer } from '../state/studyTimerStore';
import { cutMessage } from '../utils/studyStats';

interface Cut {
  focusMinutes: number;
  startedAt: string | null;
}

/**
 * Terminar antes, saltar el descanso y reiniciar el ciclo. Lo estudiado hasta ahí se guarda (desde un
 * minuto) y todo se puede deshacer: el reloj vuelve a donde estaba y esa sesión sale del registro.
 */
export function useStudyControls(onNotice: (text: string, action?: ToastAction) => void) {
  const cut = async (title: string, run: () => Cut) => {
    const before = getStudyTimerState();
    const { focusMinutes, startedAt } = run();
    const saved =
      focusMinutes >= 1 && startedAt ? await studyRepository.add({ subjectId: before.subjectId, startedAt, minutes: focusMinutes }) : null;
    // Con menos de un minuto no se guarda nada: se dice, para que no parezca un fallo
    const tooShort = !saved && startedAt !== null && focusMinutes > 0;
    onNotice(tooShort ? `${title} Con menos de un minuto no se guarda.` : cutMessage(title, saved?.minutes ?? null), {
      label: 'Deshacer',
      onClick: () => {
        studyTimer.restore(before);
        if (saved) void studyRepository.delete(saved.id);
      },
    });
  };
  return {
    reset: () => void cut('Ciclo reiniciado.', () => studyTimer.reset()),
    skip: () => {
      const wasBreak = getStudyTimerState().phase === 'break';
      void cut(wasBreak ? 'Descanso saltado.' : 'Sesión terminada.', () => {
        const { finished, focusMinutes, startedAt } = studyTimer.advance(false);
        return finished === 'focus' ? { focusMinutes, startedAt } : { focusMinutes: 0, startedAt: null };
      });
    },
  };
}
