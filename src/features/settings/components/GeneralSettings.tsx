import React, { useEffect, useState } from 'react';
import { ALargeSmall, Check, Clock, Monitor } from 'lucide-react';
import { M3Switch, SettingsPaperBlock, SettingsStack, SettingsVeil } from './SettingsPrimitives';
import { useAppSettings } from '../hooks/useAppSettings';
import { TEXT_SCALE_FACTORS, type TextScale, type TimeFormat } from '../types';
import { McpIntegrationSettings } from '../../mcp/components/McpIntegrationSettings';
import { optionCardClass } from '../../../shared/styles/surfaces';

const TIME_FORMATS: { id: TimeFormat; label: string; example: string }[] = [
  { id: '24h', label: '24 horas', example: '15:00' },
  { id: '12h', label: '12 horas', example: '3:00 p. m.' },
];

const TEXT_SCALES: { id: TextScale; label: string }[] = [
  { id: 'small', label: 'Pequeño' },
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Grande' },
  { id: 'xlarge', label: 'Muy grande' },
];

/** Ajustes → General: tamaño del texto, formato de hora y, en Windows, iniciar con el sistema y la integración MCP. */
export const GeneralSettings: React.FC = () => {
  const { settings, updateSettings } = useAppSettings();
  const desktop = window.electronAPI;
  const [launchAtLogin, setLaunchAtLogin] = useState<boolean | null>(null);

  useEffect(() => {
    if (!desktop?.getLaunchAtLogin) return;
    let active = true;
    void desktop.getLaunchAtLogin().then((enabled) => {
      if (active) setLaunchAtLogin(enabled);
    });
    return () => {
      active = false;
    };
  }, [desktop]);

  const current = settings.timeFormat ?? '24h';
  const currentScale = settings.textScale ?? 'normal';

  return (
    <SettingsStack>
      <SettingsPaperBlock
        icon={<ALargeSmall />}
        title="Tamaño del texto"
        subtitle="Agranda o achica las letras de toda la app. El cambio se ve al instante."
      >
        <div role="radiogroup" aria-label="Tamaño del texto" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TEXT_SCALES.map((option) => {
            const selected = currentScale === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => updateSettings({ textScale: option.id })}
                className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 px-2 py-2 ${optionCardClass(selected)}`}
              >
                {/* Muestra fija (en px): enseña cómo se verá cada tamaño sin depender del actual */}
                <span aria-hidden="true" className="font-display font-medium leading-none" style={{ fontSize: `${Math.round(20 * TEXT_SCALE_FACTORS[option.id])}px` }}>
                  Aa
                </span>
                <span className="text-xs font-medium">{option.label}</span>
                {selected && <Check className="absolute right-2 top-2 h-4 w-4" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <SettingsVeil className="py-2 text-sm text-[var(--color-md-on-surface)]">
          Así se lee un texto con este tamaño: <strong>Cálculo Diferencial · Aula 204</strong>
        </SettingsVeil>
      </SettingsPaperBlock>

      <SettingsPaperBlock icon={<Clock />} title="Formato de hora" subtitle="Cómo se ven las horas en el horario, avisos y widgets.">
        <div role="radiogroup" aria-label="Formato de hora" className="grid grid-cols-2 gap-2">
          {TIME_FORMATS.map((option) => {
            const selected = current === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => updateSettings({ timeFormat: option.id })}
                className={`relative px-3.5 py-2.5 text-left ${optionCardClass(selected)}`}
              >
                <span className="block text-sm font-medium">{option.label}</span>
                {selected && <Check className="absolute right-3 top-3 h-4 w-4" aria-hidden="true" />}
                <span className="block font-mono text-xs opacity-80">{option.example}</span>
              </button>
            );
          })}
        </div>
      </SettingsPaperBlock>

      {desktop?.getLaunchAtLogin && (
        <SettingsPaperBlock
          icon={<Monitor />}
          title="Esta computadora"
          subtitle="Al cerrar la ventana, la agenda sigue en la bandeja del sistema (junto al reloj) para avisarte."
        >
          <SettingsVeil className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Iniciar con Windows</p>
              <p className="text-11px text-[var(--color-md-on-surface-variant)]">Se abre oculta al encender la computadora.</p>
            </div>
            <M3Switch
              checked={launchAtLogin ?? false}
              disabled={launchAtLogin === null}
              onChange={(enabled) => void desktop.setLaunchAtLogin(enabled).then(setLaunchAtLogin)}
              label="Iniciar con Windows"
            />
          </SettingsVeil>
        </SettingsPaperBlock>
      )}

      {/* Asistentes de IA (MCP, ADR 015 y 018): solo en Windows, desactivado por defecto */}
      <McpIntegrationSettings />
    </SettingsStack>
  );
};
