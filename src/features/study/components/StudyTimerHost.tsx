import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { NotificationService, sectionTones } from '../../../shared/services/notificationService';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { studyRepository } from '../repositories/studyRepository';
import { getStudyTimerState, isStudyLongBreak, studyTimer, useStudyTimer } from '../state/studyTimerStore';
import { hasNativeStudyTimer, studyNativeTimer, toNativeState } from '../services/studyNativeTimer';
import { type StudyPhase } from '../types';
import { phaseEndText } from '../utils/studyStats';

const FALLBACK_COLOR = '#00639B';

/** Color principal del tema en #RRGGBB (la notificación de Android no entiende variables CSS). */
function themePrimaryHex(): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--color-md-primary').trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw;
  const rgb = raw.match(/^rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/i);
  if (rgb) return `#${rgb.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
  return FALLBACK_COLOR;
}

/**
 * Siempre montado (en App): vigila el temporizador del modo estudio aunque se esté en otra pestaña.
 * - Al terminar una fase guarda lo estudiado, avisa con un mensaje, vibra y suena el tono de esa
 *   fase (Ajustes → Sonidos): «empezar», «pausa» y «volver a estudiar».
 * - En Android mantiene la notificación en curso (cuenta regresiva con Pausar y Detener). Lo que
 *   se toque ahí con la app cerrada llega como eventos y se aplica al volver, en orden.
 */
export const StudyTimerHost: React.FC = () => {
  const timer = useStudyTimer();
  const { settings } = useAppSettings();
  const { subjects } = useSubjects();
  const [notice, setNotice] = useState<{ text: string; action?: ToastAction } | null>(null);
  // En Android, no se manda nada a la notificación hasta aplicar lo que pasó con la app cerrada
  const nativeReadyRef = useRef(!hasNativeStudyTimer);
  const tones = sectionTones(settings);
  const soundOn = settings.notificationSound;

  const saveFocus = useCallback((minutes: number, startedAt: string | null, subjectId: string | undefined) => {
    if (minutes < 1 || !startedAt) return;
    void studyRepository.add({ subjectId, startedAt, minutes });
  }, []);

  const systemNotices = settings.notificationsEnabled;
  const announce = useCallback(
    (finished: StudyPhase, wasLongBreak: boolean, justNow: boolean) => {
      const next = getStudyTimerState();
      const text = phaseEndText(finished, wasLongBreak, next.running, Math.round(next.phaseTotalMs / 60_000));
      // Si lo siguiente no empieza solo, se empieza desde el propio aviso, en cualquier apartado
      setNotice({ text, action: next.running ? undefined : { label: 'Empezar', onClick: () => studyTimer.start() } });
      // Con la ventana tapada o en la bandeja el aviso de la app no se ve: va también el del sistema
      if (justNow && systemNotices && !document.hasFocus()) void NotificationService.showNow('Estudio', text);
    },
    [systemNotices]
  );

  /**
   * Termina las fases cuya hora de fin ya pasó (en orden, cada una en su hora exacta). Con
   * `withSound`, suena el tono de la última; sin él (lo hizo la notificación), solo avisa.
   */
  const catchUp = useCallback(
    (until: number, withSound: boolean, withMessage = true) => {
      let current = getStudyTimerState();
      let last: StudyPhase | null = null;
      let lastWasLongBreak = false;
      // Con los dos auto-inicios encendidos podrían encadenarse muchas fases tras días cerrada: tope
      let guard = 0;
      while (current.running && current.endsAt !== null && current.endsAt <= until && guard < 200) {
        guard += 1;
        const end = current.endsAt;
        const subjectId = current.subjectId;
        // ¿La fase que termina es el descanso largo? (cierre de ciclo: su propio sonido)
        lastWasLongBreak = isStudyLongBreak(current);
        const { finished, focusMinutes, startedAt } = studyTimer.advance(true, end);
        if (finished === 'focus') saveFocus(focusMinutes, startedAt, subjectId);
        last = finished;
        current = getStudyTimerState();
      }
      if (last === null) return;
      if (withSound) {
        NotificationService.playToneId(
          last === 'focus' ? tones.studyBreak : lastWasLongBreak ? tones.studyLongResume : tones.studyResume,
          soundOn
        );
        navigator.vibrate?.([250, 120, 250]);
      }
      if (withMessage) announce(last, lastWasLongBreak, withSound);
    },
    [saveFocus, announce, tones.studyBreak, tones.studyResume, tones.studyLongResume, soundOn]
  );

  /** Aplica lo que se tocó en la notificación (o la alarma) mientras la app no estaba. */
  const applyNativeEvents = useCallback(async () => {
    const events = await studyNativeTimer.consumeEvents().catch(() => []);
    for (const event of events) {
      catchUp(event.at, false, false);
      if (event.type === 'pause') studyTimer.pause(event.at);
      else if (event.type === 'resume') studyTimer.start(event.at);
      else if (event.type === 'skip') {
        // «Saltar» en la notificación: como el botón de la app (lo estudiado hasta ahí se guarda)
        const subjectId = getStudyTimerState().subjectId;
        const { finished, focusMinutes, startedAt } = studyTimer.advance(false, event.at);
        if (finished === 'focus') saveFocus(focusMinutes, startedAt, subjectId);
      }
      else if (event.type === 'stop') {
        const subjectId = getStudyTimerState().subjectId;
        const { focusMinutes, startedAt } = studyTimer.reset(event.at);
        saveFocus(focusMinutes, startedAt, subjectId);
      }
    }
    // Lo que terminó sin evento (la notificación ya sonó): al día, sin repetir el sonido
    catchUp(Date.now(), false, events.some((e) => e.type === 'phaseEnd'));
  }, [catchUp, saveFocus]);

  // Android: la notificación en curso refleja siempre el estado del temporizador
  const subject = subjects.find((s) => s.id === timer.subjectId);
  const pushNative = useCallback(() => {
    if (!hasNativeStudyTimer || !nativeReadyRef.current) return;
    void studyNativeTimer
      .sync(
        toNativeState(getStudyTimerState(), {
          subject: subject?.name ?? '',
          color: subject?.color ?? themePrimaryHex(),
          breakTone: tones.studyBreak,
          resumeTone: tones.studyResume,
          longResumeTone: tones.studyLongResume,
          soundOn,
        })
      )
      .catch(() => undefined);
  }, [subject?.name, subject?.color, tones.studyBreak, tones.studyResume, tones.studyLongResume, soundOn]);
  const pushNativeRef = useRef(pushNative);
  useEffect(() => {
    pushNativeRef.current = pushNative;
    pushNative();
  }, [timer, pushNative]);

  // Android: primero ponerse al día con la notificación; después, escuchar sus botones
  useEffect(() => {
    if (!hasNativeStudyTimer) return;
    let handle: { remove: () => Promise<void> } | null = null;
    // Asíncrono: primero lee los eventos guardados y recién después manda el estado
    void Promise.resolve()
      .then(applyNativeEvents)
      .finally(() => {
        nativeReadyRef.current = true;
        pushNativeRef.current();
      });
    void studyNativeTimer.onEvent(() => void applyNativeEvents()).then((h) => {
      handle = h;
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible') void applyNativeEvents();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void handle?.remove();
    };
  }, [applyNativeEvents]);

  // Fin de fase con la app abierta: se comprueba con la hora de fin, cada segundo
  useEffect(() => {
    if (!timer.running || timer.endsAt === null) return;
    const check = () => {
      if (document.visibilityState === 'visible' || !hasNativeStudyTimer) catchUp(Date.now(), true);
    };
    check();
    const id = window.setInterval(check, 1000);
    return () => window.clearInterval(id);
  }, [timer.running, timer.endsAt, catchUp]);

  // Sonido al empezar una sesión nueva (no al reanudar una pausa)
  const prevRef = useRef(timer);
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = timer;
    const freshStart = !prev.running && timer.running && timer.phase === 'focus' && timer.focusElapsedMs === 0 && prev.phase === 'focus';
    if (freshStart && timer.endsAt !== null && timer.endsAt - Date.now() > 5_000) {
      NotificationService.playToneId(tones.studyStart, soundOn);
    }
  }, [timer, tones.studyStart, soundOn]);


  return <ContextualToast message={notice?.text ?? null} action={notice?.action} variant="success" bottomOffset="nav" durationMs={notice?.action ? 12_000 : 6000} onClose={() => setNotice(null)} />;
};
