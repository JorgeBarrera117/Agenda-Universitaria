import React, { useEffect, useState } from 'react';
import { getVisibleTab, subscribeVisibleTab } from '../../../shared/navigation/activeTabStore';
import { BarChart3, Coffee, History, Pause, Play, RotateCcw, SkipForward, Timer, Volume2, VolumeX } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { SoundsSheet } from '../../settings/components/SoundsSheet';
import { M3Select } from '../../../shared/components/M3Select';
import { DetailSection } from '../../../shared/components/detail/DetailKit';
import { SectionHeader } from '../../../shared/components/SectionHeader';
import { SECTION_SPLIT_CLASS } from '../../../shared/styles/surfaces';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { NotchPiece } from '../../../shared/components/SectionTabPieces';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { getStudyTimerState, isPhaseUntouched, isStudyLongBreak, remainingNow, studyTimer, useStudyTimer } from '../state/studyTimerStore';
import { StudyRhythmPanel } from './StudyRhythmPanel';
import { StudyLogModal } from './StudyLogModal';
import { DraggableFAB } from '../../../shared/components/DraggableFAB';
import { WhenTabVisible } from '../../../shared/navigation/ActiveTab';
import { studyRepository } from '../repositories/studyRepository';
import { formatSessions, formatStudyMinutes, useStudyWeekStats } from '../hooks/useStudyStats';
import { echoSurface, useWallpaperEcho } from '../../../shared/wallpapers/useWallpaperEcho';
import { WallpaperEchoLayer } from '../../../shared/components/WallpaperEchoLayer';

/**
 * Paleta del Estudio (--study-* en index.css, la misma que StudyPalette.kt de la nativa): acento malva
 * para la concentración y verde salvia para el descanso.
 */
const STUDY_ACCENT = 'var(--study-accent)';
const STUDY_ON_ACCENT = 'var(--study-on-accent)';
const REST_COLOR = 'var(--study-rest)';
const REST_ON_COLOR = 'var(--study-on-rest)';
/** Al pasar de concentración a descanso los colores viran despacio (lavanda → salvia), sin saltos. */
const PHASE_TRANSITION = 'background-color 0.7s ease, color 0.7s ease, stroke 0.7s ease';
/** Botón secundario del Estudio: crema con borde sutil, para no competir con el temporizador. */
const STUDY_SECONDARY =
  'border border-[var(--study-secondary-edge)] bg-[var(--study-secondary)] text-[var(--study-on-secondary)] shadow-2xs transition-[transform,filter] duration-150 hover:brightness-95 active:scale-95';
/** Un poco más chico que antes: la tarjeta entera (con el aviso) cabe en la pantalla del teléfono. */
const RING_SIZE = 236;
const WEEKDAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const WEEKDAY_LONG = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const RING_STROKE = 14;

const formatClock = (ms: number) => {
  const totalSeconds = Math.ceil(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

/** Guarda lo estudiado al cortar una sesión a mitad (reiniciar o terminarla antes). */
function saveInterrupted(minutes: number, startedAt: string | null): void {
  if (minutes < 1 || !startedAt) return;
  void studyRepository.add({ subjectId: getStudyTimerState().subjectId, startedAt, minutes });
}

/**
 * Pestaña Estudio (modo Pomodoro): aro con el tiempo que queda (del color de la materia),
 * iniciar/pausar, reiniciar y saltar, el ritmo (25/5, 50/10, 15/3) y lo estudiado esta semana.
 * Cambiar de pestaña o salir de la app no detiene el temporizador: StudyTimerHost avisa al terminar.
 */
export const StudyView: React.FC = () => {
  const timer = useStudyTimer();
  const { subjects } = useSubjects();
  const stats = useStudyWeekStats();
  const { settings, updateSettings } = useAppSettings();
  const [now, setNow] = useState(() => Date.now());
  const [soundsOpen, setSoundsOpen] = useState(false);
  const [weekOpen, setWeekOpen] = useState(false);
  // Registro de estudio (como en la nativa): desde la pieza de la semana, la tarjeta o el botón flotante
  const [logOpen, setLogOpen] = useState(false);
  const soundOn = settings.notificationSound;
  // Con el acabado Suave, el reloj va sobre el papel tapiz (ADR 021)
  const echo = useWallpaperEcho();
  const dial = echoSurface(echo, '');
  const maxDay = Math.max(1, ...stats.byDay);
  const todayIndex = (new Date(now).getDay() + 6) % 7;

  // Redibuja cada medio segundo mientras corre y la pestaña se ve (el tiempo sale de la hora de fin).
  // Escucha la pestaña visible sin suscribir la vista: cambiar de pestaña no la vuelve a dibujar (decisión 58)
  useEffect(() => {
    if (!timer.running) return;
    let id: number | undefined;
    const sync = () => {
      const visible = getVisibleTab() === 'study';
      if (visible && id === undefined) {
        setNow(Date.now());
        id = window.setInterval(() => setNow(Date.now()), 500);
      } else if (!visible && id !== undefined) {
        window.clearInterval(id);
        id = undefined;
      }
    };
    sync();
    const unsubscribe = subscribeVisibleTab(sync);
    return () => {
      unsubscribe();
      if (id !== undefined) window.clearInterval(id);
    };
  }, [timer.running]);

  const remaining = remainingNow(timer, timer.running ? now : undefined);
  // Duración de la fase tal como empezó (un cambio de ritmo a mitad no hace saltar el aro)
  const total = timer.phaseTotalMs;
  const { config } = timer;
  const every = config.longBreakEvery;
  const progress = total > 0 ? 1 - remaining / total : 0;
  const isBreak = timer.phase === 'break';
  const isLongBreak = isStudyLongBreak(timer);
  const sessionStarted = timer.running || timer.focusStartedAt !== null;
  const radius = (RING_SIZE - RING_STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const doneInCycle = timer.focusCount % every;
  const ringColor = isBreak ? REST_COLOR : STUDY_ACCENT;
  const onRing = isBreak ? REST_ON_COLOR : STUDY_ON_ACCENT;
  // Pausa terminada: esperando que empiece la siguiente sesión del ciclo
  const waitingNext = !isBreak && !timer.running && timer.focusCount > 0 && timer.focusStartedAt === null;
  // Ciclo: «cada N» sesiones con su pausa (la última, larga). Durante la pausa, focusCount ya
  // cuenta la sesión que acaba de terminar, salvo si se cortó antes (esa no cuenta)
  const cycleIndex = timer.focusCount % every;
  const sessionsDone = isBreak && !timer.breakAfterSkip && cycleIndex === 0 ? every : cycleIndex;
  // La pausa en curso va después de la última sesión hecha, o de la que se cortó
  const currentBreak = timer.breakAfterSkip ? cycleIndex : sessionsDone - 1;
  const cycleSteps = Array.from({ length: every }, (_, i) => ({
    i,
    isLast: i === every - 1,
    sessionDone: i < sessionsDone,
    sessionCurrent: !isBreak && i === cycleIndex,
    breakCurrent: isBreak && i === currentBreak,
    breakDone: i < (isBreak ? currentBreak : cycleIndex),
  }));

  const activeSubjects = subjects.filter((s) => !s.isArchived || s.id === timer.subjectId);
  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.name ?? 'Sin materia';
  const maxMinutes = stats.bySubject[0]?.minutes ?? 1;

  const reset = () => {
    const { focusMinutes, startedAt } = studyTimer.reset();
    saveInterrupted(focusMinutes, startedAt);
  };
  const skip = () => {
    const { finished, focusMinutes, startedAt } = studyTimer.advance(false);
    if (finished === 'focus') saveInterrupted(focusMinutes, startedAt);
  };

  // El botón principal dice qué va a pasar, como en la nativa
  const primaryLabel = timer.running
    ? isBreak
      ? 'Pausar descanso'
      : 'Pausar concentración'
    : isBreak
      ? isPhaseUntouched(timer)
        ? 'Iniciar descanso'
        : 'Continuar descanso'
      : sessionStarted
        ? 'Continuar concentración'
        : waitingNext
          ? 'Iniciar siguiente sesión'
          : 'Iniciar concentración';
  // Controles del temporizador, a la vista (antes en ⋮; el dueño los quería visibles): saltar o terminar
  // con una fase en curso y reiniciar si hay ciclo. Sonidos queda como botón junto a «Materia»
  const cycleActive = isBreak || sessionStarted || timer.focusCount > 0;
  const canSkip = isBreak || sessionStarted;

  return (
    // Dentro del Estudio, el «principal» del tema es su malva: así los controles compartidos (ritmo,
    // interruptores, selector) siguen la paleta sin tocar cada componente
    <div
      className="glass-legible w-full space-y-3.5"
      style={{ '--color-md-primary': 'var(--study-accent)', '--color-md-on-primary': 'var(--study-on-accent)' } as React.CSSProperties}
    >
      {/* Cabecera común (ADR 020), a lo ancho como en las demás pestañas. Lo estudiado en la semana va en
          la línea de ayuda; antes era una insignia que repetía el total de «Esta semana» */}
      <SectionHeader
        // Ciruela profunda, como las cabeceras de los demás apartados
        areaColor={AREA_COLOR.study}
        title="Estudio"
        notch={
          // Con Suave, en tableta y PC: lo estudiado esta semana encaja en el hueco (ADR 021)
          // Tocar los minutos de la semana abre el registro, como en la nativa
          <button
            type="button"
            onClick={() => setLogOpen(true)}
            aria-label={`${formatStudyMinutes(stats.totalMinutes)} esta semana. Abrir el registro de estudio`}
            className="rounded-2xl transition-transform duration-150 active:scale-[0.98]"
          >
            <NotchPiece color={STUDY_ACCENT} icon={<BarChart3 aria-hidden="true" />}>
              {formatStudyMinutes(stats.totalMinutes)} esta semana
            </NotchPiece>
          </button>
        }
        subtitle={
          stats.totalMinutes > 0
            ? 'Bloques de concentración con descansos, por materia.'
            : 'Estudia por bloques de concentración con descansos, y mira cuánto le dedicas a cada materia.'
        }
      />

      <div className={`${SECTION_SPLIT_CLASS} lg:items-start`}>
        {/* Temporizador */}
        <section
          className="md-card card-tinted space-y-3 rounded-3xl p-4 shadow-xs sm:p-6"
          style={{ '--card-tint': ringColor } as React.CSSProperties}
          aria-label="Temporizador"
        >
          <div className="flex items-end gap-2">
            <M3Select<string>
              value={timer.subjectId ?? ''}
              onChange={(value) => studyTimer.setSubject(value || undefined)}
              label="Materia"
              placeholder="Sin materia"
              // El selector de materia, botón secundario: crema con borde sutil
              className="min-w-0 flex-1 [&_[role=combobox]]:border-[var(--study-secondary-edge)]! [&_[role=combobox]]:bg-[var(--study-secondary)]! [&_[role=combobox]]:text-[var(--study-on-secondary)]!"
              options={[
                { value: '', label: 'Sin materia' },
                ...activeSubjects.map((s) => ({
                  value: s.id,
                  label: s.name,
                  sublabel: s.code,
                  icon: <SubjectBadge icon={s.icon} color={s.color} size="sm" />,
                })),
              ]}
            />
            {/* Sonidos: botón directo con su estado en el ícono */}
            <button
              type="button"
              onClick={() => setSoundsOpen(true)}
              aria-label={soundOn ? 'Sonidos: activados' : 'Sonidos: en silencio'}
              title="Sonidos"
              className={`mb-0.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full ${STUDY_SECONDARY}`}
            >
              {soundOn ? <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" /> : <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" />}
            </button>
          </div>

          <div className="flex flex-col items-center gap-3">
            {/* El contenedor del temporizador: carbón con subtono violeta (verdoso en el descanso). Con
                Suave, el papel tapiz se asoma apenas por debajo (el papel tapiz es el sello de la app) */}
            <div className="relative isolate flex w-full justify-center overflow-hidden rounded-3xl py-2.5 text-[var(--study-on-timer)] sm:py-4">
              {dial.style && <span aria-hidden="true" className="absolute inset-0 -z-30" style={dial.style} />}
              <span
                aria-hidden="true"
                className="absolute inset-0 -z-20 motion-reduce:transition-none"
                style={{
                  backgroundColor: isBreak ? 'var(--study-timer-rest)' : 'var(--study-timer)',
                  opacity: echo?.kind === 'photo' ? 0.86 : 1,
                  transition: PHASE_TRANSITION,
                }}
              />
            <WallpaperEchoLayer echo={echo} />
            <div className="relative" style={{ width: RING_SIZE, height: RING_SIZE }}>
              <svg width={RING_SIZE} height={RING_SIZE} className="-rotate-90" aria-hidden="true">
                <circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={radius}
                  fill="none"
                  strokeWidth={RING_STROKE}
                  stroke="var(--study-track)"
                />
                <circle
                  cx={RING_SIZE / 2}
                  cy={RING_SIZE / 2}
                  r={radius}
                  fill="none"
                  strokeWidth={RING_STROKE}
                  strokeLinecap="round"
                  stroke={ringColor}
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - Math.min(1, Math.max(0, progress)))}
                  style={{ transition: `stroke-dashoffset 0.5s linear, ${PHASE_TRANSITION}` }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold motion-reduce:transition-none ${
                    isBreak
                      ? 'bg-[var(--study-rest-container)] text-[var(--study-on-rest-container)]'
                      : 'bg-[var(--study-header)] text-[var(--study-on-header)]'
                  }`}
                  style={{ transition: PHASE_TRANSITION }}
                >
                  {isBreak ? <Coffee className="h-3.5 w-3.5" aria-hidden="true" /> : <Timer className="h-3.5 w-3.5" aria-hidden="true" />}
                  {isBreak ? (isLongBreak ? 'Descanso largo' : 'Descanso') : 'Concentración'}
                </span>
                <span
                  className="font-mono text-6xl font-black tabular-nums"
                  role="timer"
                  aria-live="off"
                >
                  {formatClock(remaining)}
                </span>
                <span className="sr-only">{`${doneInCycle} de ${every} sesiones antes del descanso largo`}</span>
              </div>
            </div>
            </div>

            {/* La acción principal, con texto: dice qué va a pasar (como la nativa) */}
            <button
              type="button"
              onClick={() => (timer.running ? studyTimer.pause() : studyTimer.start())}
              className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full px-5 text-base font-bold shadow-[0_4px_12px_rgba(0,0,0,0.18)] active:scale-[0.98] motion-reduce:transition-none"
              style={{ backgroundColor: ringColor, color: onRing, transition: `transform 0.15s ease, ${PHASE_TRANSITION}` }}
            >
              {timer.running ? <Pause className="h-5 w-5 shrink-0" aria-hidden="true" /> : <Play className="h-5 w-5 shrink-0" aria-hidden="true" />}
              {primaryLabel}
            </button>
            {/* Acciones secundarias con texto, bajo la principal: solo cuando sirven */}
            {(canSkip || cycleActive) && (
              <div className="flex w-full gap-2">
                {cycleActive && (
                  <button
                    type="button"
                    onClick={reset}
                    className={`hit-44 flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-13px font-bold sm:gap-2 sm:px-3 sm:text-sm ${STUDY_SECONDARY}`}
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">Reiniciar ciclo</span>
                  </button>
                )}
                {canSkip && (
                  <button
                    type="button"
                    onClick={skip}
                    className={`hit-44 flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-13px font-bold sm:gap-2 sm:px-3 sm:text-sm ${STUDY_SECONDARY}`}
                  >
                    <SkipForward className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{isBreak ? 'Saltar descanso' : 'Terminar sesión'}</span>
                  </button>
                )}
              </div>
            )}
            {/* Pausa: mensaje grande con lo que queda para volver */}
            {isBreak && (
              <div className="flex w-full items-start gap-3 rounded-2xl soft:rounded-3xl bg-[var(--study-rest-container)] px-3.5 py-2.5 text-[var(--study-on-rest-container)]" role="status">
                <Coffee className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-base font-black">{isLongBreak ? '¡Descanso largo, te lo ganaste!' : '¡Hora de una pausa!'}</p>
                  <p className="text-sm">
                    {stats.byDay[todayIndex] > 0 && <>Hoy llevas {formatStudyMinutes(stats.byDay[todayIndex])}. </>}
                    Levántate, estírate y toma agua.{' '}
                    {timer.running ? (
                      <>
                        Vuelves a estudiar en <strong className="font-mono tabular-nums">{formatClock(remaining)}</strong>.
                      </>
                    ) : (
                      'Toca «Iniciar descanso» para empezar la pausa.'
                    )}
                  </p>
                </div>
              </div>
            )}
            {waitingNext && (
              <div className="flex w-full items-start gap-3 rounded-2xl soft:rounded-3xl bg-[var(--study-header)] px-3.5 py-2.5 text-[var(--study-on-header)]" role="status">
                <Timer className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-base font-black">¡Pausa terminada!</p>
                  <p className="text-sm">
                    Toca «Iniciar siguiente sesión» para empezar la sesión {cycleIndex + 1} de {every}.
                  </p>
                </div>
              </div>
            )}

            {/* Tu ciclo: sesiones y pausas (la cuarta pausa es larga) */}
            <div className="w-full space-y-1.5">
              <p className="text-11px font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">Tu ciclo</p>
              <ol className="flex items-stretch gap-1" aria-label="Sesiones y pausas del ciclo">
                {cycleSteps.map((step) => (
                  <React.Fragment key={step.i}>
                    <li
                      className={`flex h-9 flex-[5] items-center justify-center rounded-lg text-11px font-bold soft:rounded-full ${
                        step.sessionCurrent || step.sessionDone
                          ? 'bg-[var(--study-accent)] text-[var(--study-on-accent)]'
                          : 'border border-[var(--study-secondary-edge)] bg-[var(--study-secondary)] text-[var(--study-on-secondary)]'
                      } ${step.sessionCurrent ? 'ring-2 ring-[var(--study-on-header)]/45' : step.sessionDone ? 'opacity-55' : ''}`}
                      aria-label={`Sesión ${step.i + 1}: ${config.focusMin} min${step.sessionCurrent ? ', ahora' : step.sessionDone ? ', hecha' : ''}`}
                    >
                      {config.focusMin}′
                    </li>
                    <li
                      className={`flex h-9 items-center justify-center rounded-lg soft:rounded-full ${step.isLast ? 'flex-[3]' : 'flex-[2]'} ${
                        step.breakCurrent
                          ? 'bg-[var(--study-rest)] text-[var(--study-on-rest)] ring-2 ring-[var(--study-on-rest-container)]/45'
                          : step.breakDone
                            ? 'bg-[var(--study-rest)] text-[var(--study-on-rest)] opacity-55'
                            : 'bg-[var(--study-rest-container)] text-[var(--study-on-rest-container)]'
                      }`}
                      aria-label={`${step.isLast ? 'Pausa larga' : 'Pausa'}: ${step.isLast ? config.longBreakMin : config.shortBreakMin} min${
                        step.breakCurrent ? ', ahora' : step.breakDone ? ', hecha' : ''
                      }`}
                    >
                      <Coffee className="h-3 w-3" aria-hidden="true" />
                    </li>
                  </React.Fragment>
                ))}
              </ol>
            </div>

            {/* Solo cuando aporta algo: el botón ▶ ya se explica solo (paradoja del usuario activo) */}
            {(timer.running || isBreak) && (
              <p className="text-center text-xs text-[var(--color-md-on-surface-variant)]">
                {timer.running
                  ? 'Puedes cambiar de pestaña o salir de la app: te avisamos al terminar.'
                  : 'Toca «Iniciar descanso», o «Saltar descanso» para seguir con la siguiente sesión.'}
              </p>
            )}
          </div>
        </section>

        <div className="space-y-3.5">
          <StudyRhythmPanel />

          <DetailSection
            icon={<BarChart3 className="h-4 w-4" />}
            title="Esta semana"
            trailing={<span className="text-sm font-black text-[var(--color-md-on-surface)]">{formatStudyMinutes(stats.totalMinutes)}</span>}
          >
            {stats.bySubject.length === 0 ? (
              <p className="text-xs text-[var(--color-md-on-surface-variant)]">Aún no estudiaste esta semana. ¡Empieza tu primera sesión!</p>
            ) : (
              <>
              {/* La semana en píldoras (ADR 021): cada día se llena según lo estudiado; hoy, en el color
                  principal. Los números exactos están en «Ver la semana día por día» */}
              <ol className="mb-3.5 flex gap-1.5" aria-label="Minutos por día">
                {stats.byDay.map((minutes, i) => (
                  <li key={WEEKDAY_LONG[i]} className="flex flex-1 flex-col items-center gap-1" aria-label={`${WEEKDAY_LONG[i]}: ${formatStudyMinutes(minutes)}`}>
                    <span
                      aria-hidden="true"
                      className={`relative flex h-16 w-full max-w-7 overflow-hidden rounded-full bg-[var(--color-md-surface-container-high)] ${i > todayIndex ? 'opacity-45' : ''}`}
                    >
                      <span
                        className="absolute inset-x-0 bottom-0 bg-[var(--study-accent)]"
                        style={{ height: minutes > 0 ? `${Math.max(18, (minutes / maxDay) * 100)}%` : 0 }}
                      />
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-11px font-bold ${
                        i === todayIndex
                          ? 'bg-[var(--study-accent)] text-[var(--study-on-accent)]'
                          : 'text-[var(--color-md-on-surface-variant)]'
                      }`}
                    >
                      {WEEKDAY_SHORT[i]}
                    </span>
                  </li>
                ))}
              </ol>
              <ul className="space-y-2.5">
                {stats.bySubject.slice(0, 8).map((row) => {
                  const rowSubject = subjects.find((s) => s.id === row.subjectId);
                  return (
                    <li key={row.subjectId || 'none'} className="space-y-1">
                      <div className="flex items-center gap-2 text-sm">
                        {rowSubject ? (
                          <SubjectBadge icon={rowSubject.icon} color={rowSubject.color} size="sm" />
                        ) : (
                          <Timer className="h-4 w-4 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-semibold text-[var(--color-md-on-surface)]">{subjectName(row.subjectId)}</span>
                        <span className="shrink-0 text-xs font-bold text-[var(--color-md-on-surface-variant)]">
                          {formatStudyMinutes(row.minutes)} · {formatSessions(row.sessions)}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-md-surface-container-high)]" aria-hidden="true">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.max(4, (row.minutes / maxMinutes) * 100)}%`, backgroundColor: rowSubject?.color ?? STUDY_ACCENT }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              </>
            )}
            <div className="mt-1 flex gap-2">
              {stats.totalMinutes > 0 && (
                <button
                  type="button"
                  onClick={() => setWeekOpen(true)}
                  className={`hit-44 inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-bold ${STUDY_SECONDARY}`}
                >
                  <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Día por día
                </button>
              )}
              <button
                type="button"
                onClick={() => setLogOpen(true)}
                aria-label="Registro de sesiones"
                className={`hit-44 inline-flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-bold ${STUDY_SECONDARY}`}
              >
                <History className="h-4 w-4 shrink-0" aria-hidden="true" />
                Registro
              </button>
            </div>
          </DetailSection>
        </div>
      </div>

      <StudyLogModal isOpen={logOpen} onClose={() => setLogOpen(false)} subjects={subjects} />
      {/* El botón del apartado (como en la nativa): en Estudio abre el registro */}
      <WhenTabVisible tab="study">
        <DraggableFAB colorScheme="study" onClick={() => setLogOpen(true)} label="Abrir registro de estudio" icon={<History className="h-6 w-6 stroke-[2.2]" />} />
      </WhenTabVisible>

      <SoundsSheet isOpen={soundsOpen} onClose={() => setSoundsOpen(false)} settings={settings} onUpdate={updateSettings} />

      <Modal isOpen={weekOpen} onClose={() => setWeekOpen(false)} title="Tu semana de estudio" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-md-on-surface-variant)]">
            {formatStudyMinutes(stats.totalMinutes)} en {formatSessions(stats.sessions)}, de lunes a hoy.
          </p>
          {/* Minutos por día: barra más alta el día que más estudiaste */}
          <ol className="flex h-36 items-end gap-2" aria-label="Minutos por día">
            {stats.byDay.map((minutes, i) => (
              <li key={WEEKDAY_LONG[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-11px font-bold tabular-nums text-[var(--color-md-on-surface-variant)]">{minutes > 0 ? minutes : ''}</span>
                <span
                  className="w-full rounded-t-lg"
                  style={{
                    height: `${Math.max(minutes > 0 ? 6 : 2, (minutes / maxDay) * 100)}%`,
                    backgroundColor: minutes > 0 ? STUDY_ACCENT : 'var(--color-md-outline-variant)',
                    opacity: i > todayIndex ? 0.35 : 1,
                  }}
                  aria-label={`${WEEKDAY_LONG[i]}: ${formatStudyMinutes(minutes)}`}
                />
                <span className={`text-xs font-bold ${i === todayIndex ? 'text-[var(--study-accent)]' : 'text-[var(--color-md-on-surface-variant)]'}`}>
                  {WEEKDAY_SHORT[i]}
                </span>
              </li>
            ))}
          </ol>
          {stats.bySubject.length > 0 && (
            <ul className="divide-y divide-[var(--color-md-outline-variant)]/60 soft:space-y-1.5 soft:divide-y-0">
              {stats.bySubject.map((row) => {
                const rowSubject = subjects.find((s) => s.id === row.subjectId);
                const share = stats.totalMinutes > 0 ? Math.round((row.minutes / stats.totalMinutes) * 100) : 0;
                return (
                  <li
                    key={row.subjectId || 'none'}
                    className="flex items-center gap-2.5 py-2.5 text-sm soft:rounded-3xl soft:bg-[var(--color-md-on-surface)]/[0.05] soft:px-3"
                  >
                    {rowSubject ? (
                      <SubjectBadge icon={rowSubject.icon} color={rowSubject.color} size="sm" />
                    ) : (
                      <Timer className="h-4 w-4 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-[var(--color-md-on-surface)]">{subjectName(row.subjectId)}</span>
                      <span className="block text-xs text-[var(--color-md-on-surface-variant)]">
                        {formatStudyMinutes(row.minutes)} · {formatSessions(row.sessions)}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-black tabular-nums text-[var(--color-md-on-surface)]">{share}%</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Modal>
    </div>
  );
};
