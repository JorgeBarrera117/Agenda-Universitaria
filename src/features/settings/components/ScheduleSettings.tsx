import React, { useState } from 'react';
import {
  Calendar,
  CalendarRange,
  GraduationCap,
  Layers,
  MonitorSmartphone,
  Edit2,
  Save,
  Briefcase,
  CalendarDays,
} from 'lucide-react';
import { SegmentedControl, formInputClass, type SegmentedOption } from '../../../shared/components/form';
import { SettingsFieldLabel, SettingsPaperBlock, SettingsStack } from './SettingsPrimitives';
import type { AppSettings } from '../types';
import { NewSemesterWizardModal } from './NewSemesterWizardModal';

interface ScheduleSettingsProps {
  settings: AppSettings;
  semesterInput: string;
  onSemesterInputChange: (value: string) => void;
  onSaveSemester: () => void;
  onViewModeChange: (view: AppSettings['defaultScheduleView']) => void;
  onVisibleDaysChange: (days: AppSettings['visibleDays']) => void;
  onShowToast: (message: string) => void;
}

const VIEW_OPTIONS: SegmentedOption<AppSettings['defaultScheduleView']>[] = [
  { value: 'auto', label: 'Automática', shortLabel: 'Auto', icon: <MonitorSmartphone className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  { value: 'weekly', label: 'Semanal', icon: <Layers className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  { value: 'daily', label: 'Por día', icon: <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" /> },
];

const DAY_RANGE_OPTIONS: SegmentedOption<AppSettings['visibleDays']>[] = [
  { icon: <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'mon-fri', label: 'Lun - Vie' },
  { icon: <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'mon-sat', label: 'Lun - Sáb' },
  { icon: <CalendarRange className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'all', label: 'Toda la semana', shortLabel: 'Todos' },
];

export const ScheduleSettings: React.FC<ScheduleSettingsProps> = ({
  settings,
  semesterInput,
  onSemesterInputChange,
  onSaveSemester,
  onViewModeChange,
  onVisibleDaysChange,
  onShowToast,
}) => {
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const hasChanges = semesterInput.trim() !== '' && semesterInput.trim() !== settings.semesterName;

  return (
    <SettingsStack>
      {/* 1. El nombre del periodo: un solo campo con su botón, en su propia tarjeta */}
      <SettingsPaperBlock
        icon={<CalendarRange />}
        title="Periodo lectivo actual"
        subtitle="Aparece en tu credencial y en la cabecera del horario."
      >
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveSemester();
          }}
        >
          <label htmlFor="settings-semester" className="sr-only">
            Periodo lectivo actual
          </label>
          {/* Campo editable: borde inferior marcado y lápiz, para no confundirlo con el botón Guardar */}
          <div className="relative min-w-0 flex-1">
            <input
              id="settings-semester"
              type="text"
              value={semesterInput}
              onChange={(e) => onSemesterInputChange(e.target.value)}
              placeholder="Ej.: Semestre 2026-I"
              className={`${formInputClass} border-b-2 border-b-[var(--color-md-outline)] pr-10 hover:border-b-[var(--color-md-on-surface-variant)]`}
            />
            <Edit2
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-md-on-surface-variant)]"
              aria-hidden="true"
            />
          </div>
          <button
            type="submit"
            disabled={!hasChanges}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-primary)] px-4 text-xs font-bold text-[var(--color-md-on-primary)] shadow-2xs transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-hover)] active:scale-95 disabled:pointer-events-none disabled:opacity-40"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Guardar
          </button>
        </form>
      </SettingsPaperBlock>

      {/* 2. Cómo se ve el horario: la vista y los días van juntos, son la misma decisión */}
      <SettingsPaperBlock icon={<Layers />} title="Cómo se abre el horario" subtitle="Lo que ves al entrar en Horario.">
        <div className="space-y-2">
          <SettingsFieldLabel
            id="settings-view-label"
            label="Vista predeterminada"
            help="Automática: Día en el celular y Semana en la PC."
          />
          <SegmentedControl
            value={settings.defaultScheduleView}
            onChange={onViewModeChange}
            options={VIEW_OPTIONS}
            tone="tonal"
            ariaLabel="Vista predeterminada del horario"
          />
        </div>
        <div className="space-y-2">
          <SettingsFieldLabel
            id="settings-days-label"
            label="Días visibles"
            help="Los días con clases se muestran siempre, aunque queden fuera del rango."
          />
          <SegmentedControl
            value={settings.visibleDays}
            onChange={onVisibleDaysChange}
            options={DAY_RANGE_OPTIONS}
            tone="tonal"
            ariaLabel="Días visibles en el horario"
          />
        </div>
      </SettingsPaperBlock>

      {/* 3. Cierre del semestre: abre el asistente (respaldo → nuevo nombre → opciones) */}
      <SettingsPaperBlock
        icon={<GraduationCap />}
        title="Cerrar el semestre"
        subtitle="¿Terminaste el semestre? Archiva las materias cursadas, conserva todos tus apuntes y prepara tu horario para el nuevo período."
      >
        <button
          type="button"
          onClick={() => setIsWizardOpen(true)}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[var(--color-md-outline)] px-4 text-sm font-bold text-[var(--color-md-primary)] transition-all duration-150 ease-out hover:bg-[var(--color-md-primary)]/[0.08] active:scale-[0.98] sm:w-auto"
        >
          <GraduationCap className="h-4 w-4" aria-hidden="true" />
          Finalizar semestre actual
        </button>
      </SettingsPaperBlock>

      {/* Se monta solo al abrirse: cada vez empieza desde el paso 1 */}
      {isWizardOpen && (
        <NewSemesterWizardModal
          isOpen
          onClose={() => setIsWizardOpen(false)}
          onCompleted={() => {
            setIsWizardOpen(false);
            onShowToast('¡Bienvenido al nuevo ciclo lectivo! Tu horario está listo.');
          }}
        />
      )}
    </SettingsStack>
  );
};
