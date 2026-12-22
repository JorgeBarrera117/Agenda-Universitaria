import React, { useState } from 'react';
import { ChevronDown, Coffee, Repeat, RotateCcw, SlidersHorizontal, Timer } from 'lucide-react';
import { optionCardClass } from '../../../shared/styles/surfaces';
import { M3Switch } from '../../settings/components/SettingsPrimitives';
import { isPhaseUntouched, studyTimer, useStudyTimer } from '../state/studyTimerStore';
import {
  DEFAULT_STUDY_CONFIG,
  STUDY_LIMITS,
  STUDY_PRESETS,
  studyProfileOf,
  type StudyConfig,
  type StudyDurationKey,
} from '../types';
import { Stepper } from './Stepper';

/** Límites efectivos: un descanso nunca más largo que la sesión (el largo, al menos 10 min). */
function effectiveLimits(config: StudyConfig): Record<StudyDurationKey, { min: number; max: number }> {
  return {
    focusMin: STUDY_LIMITS.focusMin,
    shortBreakMin: { min: STUDY_LIMITS.shortBreakMin.min, max: Math.min(STUDY_LIMITS.shortBreakMin.max, config.focusMin) },
    longBreakMin: {
      min: STUDY_LIMITS.longBreakMin.min,
      max: Math.min(STUDY_LIMITS.longBreakMin.max, Math.max(STUDY_LIMITS.longBreakMin.min, config.focusMin)),
    },
    longBreakEvery: STUDY_LIMITS.longBreakEvery,
  };
}

/** De la sesión más corta a la más larga. */
const PRESETS = [STUDY_PRESETS.quick, STUDY_PRESETS.classic, STUDY_PRESETS.deep];

/**
 * Ritmo del Pomodoro: tres perfiles con sus minutos a la vista (Rápido, Clásico, Profundo) o tiempos
 * propios (al cambiar un valor el perfil pasa solo a «Propio»), auto-inicio de pausas y sesiones, y
 * volver a los valores estándar. Con una fase en marcha, el cambio vale desde la siguiente.
 */
export const StudyRhythmPanel: React.FC = () => {
  const timer = useStudyTimer();
  const { config } = timer;
  const profile = studyProfileOf(config);
  // Como RhythmCard de la versión nativa: plegada, con el resumen del ritmo; se abre al tocarla
  const [showRhythm, setShowRhythm] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const profileLabel = profile === 'custom' ? 'Propio' : STUDY_PRESETS[profile].label;
  const limits = effectiveLimits(config);
  const isDefault =
    profile === 'classic' &&
    config.autoStartBreaks === DEFAULT_STUDY_CONFIG.autoStartBreaks &&
    config.autoStartPomodoros === DEFAULT_STUDY_CONFIG.autoStartPomodoros;
  const appliesNext = !isPhaseUntouched(timer);

  const set = (key: StudyDurationKey) => (value: number) => studyTimer.setConfig({ [key]: value });

  return (
    <section className="md-card space-y-3 rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-4 shadow-xs" aria-label="Ritmo">
      <button
        type="button"
        onClick={() => setShowRhythm((v) => !v)}
        aria-expanded={showRhythm}
        aria-controls="study-rhythm-body"
        className="flex min-h-12 w-full items-center gap-2.5 rounded-2xl px-1 py-1 text-left transition-colors duration-150 hover:bg-[var(--color-md-on-surface)]/[0.04]"
      >
        <SlidersHorizontal className="h-5 w-5 shrink-0 text-[var(--study-accent)]" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold leading-[21px] text-[var(--color-md-on-surface)]">Ritmo</span>
          <span className="block text-13px leading-[18px] text-[var(--color-md-on-surface-variant)]">
            {profileLabel} · {config.focusMin} min y {config.shortBreakMin} de descanso
          </span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-[var(--color-md-on-surface-variant)] transition-transform duration-150 ${showRhythm ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {showRhythm && (
      <div id="study-rhythm-body" className="space-y-3">

      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Perfil de tiempos">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            role="radio"
            aria-checked={profile === preset.id}
            aria-label={`${preset.label}: ${preset.focusMin} minutos y ${preset.shortBreakMin} de descanso`}
            onClick={() => studyTimer.applyPreset(preset.id)}
            className={`${optionCardClass(profile === preset.id)} flex min-h-14 min-w-0 flex-col items-center justify-center px-1 py-2 text-center`}
          >
            <span className="text-13px font-bold">{preset.label}</span>
            <span className="text-xs tabular-nums opacity-80">
              {preset.focusMin} + {preset.shortBreakMin}
            </span>
          </button>
        ))}
      </div>
      <p className="text-xs text-[var(--color-md-on-surface-variant)]">
        Minutos de estudio + descanso. Cada {config.longBreakEvery} sesiones, un descanso largo de {config.longBreakMin} min.
      </p>

      {appliesNext && (
        <p className="text-xs text-[var(--color-md-on-surface-variant)]">Hay una sesión empezada: los tiempos nuevos valen desde la siguiente.</p>
      )}

      <div className="divide-y divide-[var(--color-md-outline-variant)]/60 rounded-2xl bg-[var(--color-md-surface-container)] px-3">
        <div className="flex items-center justify-between gap-3 py-2.5">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--color-md-on-surface)]">Empezar los descansos solos</span>
            <span className="block text-11px text-[var(--color-md-on-surface-variant)]">Al terminar la sesión, sin tocar nada.</span>
          </span>
          <M3Switch checked={config.autoStartBreaks} onChange={(v) => studyTimer.setConfig({ autoStartBreaks: v })} label="Empezar los descansos solos" />
        </div>
        <div className="flex items-center justify-between gap-3 py-2.5">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--color-md-on-surface)]">Empezar las sesiones solas</span>
            <span className="block text-11px text-[var(--color-md-on-surface-variant)]">Al terminar el descanso, sin tocar nada.</span>
          </span>
          <M3Switch checked={config.autoStartPomodoros} onChange={(v) => studyTimer.setConfig({ autoStartPomodoros: v })} label="Empezar las sesiones solas" />
        </div>
      </div>

      {/* Ajustar a mano: fila desplegable con aspecto de botón */}
      <button
        type="button"
        onClick={() => setShowCustom((v) => !v)}
        aria-expanded={showCustom}
        aria-controls="study-custom-times"
        className="flex min-h-12 w-full items-center gap-2.5 rounded-2xl bg-[var(--color-md-surface-container)] px-3.5 py-2 text-left text-sm font-bold text-[var(--color-md-on-surface)] transition-[filter,transform] duration-150 hover:brightness-95 active:scale-[0.98]"
      >
        <SlidersHorizontal className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
        <span className="flex-1">{profile === 'custom' ? 'Tus tiempos' : 'Usar otros tiempos'}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)] transition-transform duration-150 ${showCustom ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {showCustom && (
      <div id="study-custom-times" className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
          <Stepper id="study-focus" label="Concentración" icon={<Timer className="h-3.5 w-3.5" />} unit="min" step={5} value={config.focusMin} {...limits.focusMin} onChange={set('focusMin')} />
          <Stepper id="study-short" label="Descanso corto" icon={<Coffee className="h-3.5 w-3.5" />} unit="min" value={config.shortBreakMin} {...limits.shortBreakMin} onChange={set('shortBreakMin')} />
          <Stepper id="study-long" label="Descanso largo" icon={<Coffee className="h-3.5 w-3.5" />} unit="min" step={5} value={config.longBreakMin} {...limits.longBreakMin} onChange={set('longBreakMin')} />
          <Stepper id="study-every" label="Descanso largo cada" icon={<Repeat className="h-3.5 w-3.5" />} unit="sesiones" value={config.longBreakEvery} {...limits.longBreakEvery} onChange={set('longBreakEvery')} />
        </div>

      </div>
      )}

      {/* Solo si hay algo distinto de los valores de fábrica (divulgación progresiva) */}
      {!isDefault && (
        <button
          type="button"
          onClick={() => {
            studyTimer.resetConfig();
            setShowCustom(false);
          }}
          className="hit-44 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[var(--color-md-outline)] text-sm font-bold text-[var(--study-accent)] transition-[background-color,transform] duration-150 hover:bg-[var(--study-accent)]/[0.08] active:scale-[0.98] active:bg-[var(--study-accent)]/[0.14]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Restablecer el ritmo
        </button>
      )}
      </div>
      )}
    </section>
  );
};
