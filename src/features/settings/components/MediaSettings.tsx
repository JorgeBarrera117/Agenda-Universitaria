import React from 'react';
import { Camera, Check, Gauge, Sparkles } from 'lucide-react';
import { optionCardClass } from '../../../shared/styles/surfaces';
import type { AppSettings } from '../types';
import { SettingsPaperBlock, SettingsStack } from './SettingsPrimitives';

interface MediaSettingsProps {
  imageQuality: AppSettings['imageQuality'];
  onImageQualityChange: (quality: AppSettings['imageQuality']) => void;
}

const QUALITY_OPTIONS: { value: AppSettings['imageQuality']; label: string; size: string; description: string; icon: React.ReactNode }[] = [
  {
    value: 'balanced',
    label: 'Equilibrada',
    size: '720p',
    description: 'Fórmulas y texto se leen bien, y las fotos ocupan poco. Recomendada.',
    icon: <Gauge className="h-4 w-4" />,
  },
  {
    value: 'high',
    label: 'Alta nitidez',
    size: '1080p',
    description: 'Para diapositivas con letra muy pequeña. Ocupa más espacio.',
    icon: <Sparkles className="h-4 w-4" />,
  },
];

/** Ajustes → Fotografías: las dos calidades con lo que ofrecen a la vista, para comparar sin probar. */
export const MediaSettings: React.FC<MediaSettingsProps> = ({ imageQuality, onImageQualityChange }) => (
  <SettingsStack>
    <SettingsPaperBlock
      icon={<Camera />}
      title="Resolución de las fotos"
      subtitle="Para las del pizarrón y las diapositivas. Las que ya guardaste no cambian."
    >
      <div role="radiogroup" aria-label="Resolución de las fotos" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {QUALITY_OPTIONS.map((option) => {
          const selected = imageQuality === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onImageQualityChange(option.value)}
              className={`flex flex-col gap-1 p-3.5 text-left ${optionCardClass(selected)}`}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <span aria-hidden="true">{option.icon}</span>
                <span className="flex-1">
                  {option.label} <span className="font-medium opacity-80">· {option.size}</span>
                </span>
                {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </span>
              <span className="text-13px leading-snug opacity-85">{option.description}</span>
            </button>
          );
        })}
      </div>
    </SettingsPaperBlock>
  </SettingsStack>
);
