import React from 'react';
import { Timer } from 'lucide-react';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { HEADER_CHIP_TOKENS } from '../../../shared/components/headerTools';
import { CHIP_ROW_CLASS } from '../../../shared/styles/surfaces';
import { studyTimer, useStudyTimer } from '../state/studyTimerStore';
import { STUDY_PRESETS, studyProfileOf } from '../types';

/** De la sesión más corta a la más larga, como en el panel «Ritmo». */
const PRESETS = [STUDY_PRESETS.quick, STUDY_PRESETS.classic, STUDY_PRESETS.deep];

/**
 * Los tres ritmos a un clic, en la cabecera de PC (ADR 066). Los tiempos propios y lo que empieza solo siguen en
 * el panel «Ritmo». Con una fase en marcha, el cambio vale desde la siguiente.
 */
export const StudyRhythmChips: React.FC = () => {
  const profile = studyProfileOf(useStudyTimer().config);
  return (
    <div className="min-w-0 flex-[0_1_auto] xl:shrink-0" style={HEADER_CHIP_TOKENS}>
      <ScrollRow className={CHIP_ROW_CLASS} role="radiogroup" aria-label="Ritmo: minutos de estudio y de descanso">
        {PRESETS.map((preset) => (
          <ChoiceChip
            key={preset.id}
            role="radio"
            selected={profile === preset.id}
            onClick={() => studyTimer.applyPreset(preset.id)}
            icon={<Timer className="h-4 w-4" aria-hidden="true" />}
            title={`${preset.focusMin} minutos de estudio y ${preset.shortBreakMin} de descanso`}
          >
            {preset.label} · {preset.focusMin} + {preset.shortBreakMin}
          </ChoiceChip>
        ))}
      </ScrollRow>
    </div>
  );
};
