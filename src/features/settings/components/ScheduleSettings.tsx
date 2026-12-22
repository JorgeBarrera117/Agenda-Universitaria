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
import { Button } from '../../../shared/components/atoms';
import { SegmentedControl, formInputClass, type SegmentedOption } from '../../../shared/components/form';
import { SettingsFieldLabel, SettingsPaperBlock, SettingsStack } from './SettingsPrimitives';
import { WEEKDAYS_LONG } from '../../../shared/utils/calendarDates';
import { getDisplayedDays } from '../../schedule/utils/visibleDays';
import type { ScheduleSlot } from '../../schedule/types';
import type { AppSettings } from '../types';
import { NewSemesterWizardModal } from './NewSemesterWizardModal';

interface ScheduleSettingsProps {
  settings: AppSettings;
  slots: readonly ScheduleSlot[];
  /** Materias en curso: lo que se archiva al cerrar el semestre. */
  activeSubjects: number;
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
  slots,
  activeSubjects,
  semesterInput,
  onSemesterInputChange,
  onSaveSemester,
  onViewModeChange,
  onVisibleDaysChange,
  onShowToast,
}) => {
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  // Días con clases fuera del rango elegido: se dicen por su nombre, porque el horario los muestra igual
  const inRange = getDisplayedDays(settings.visibleDays, []);
  const extraDays = getDisplayedDays(settings.visibleDays, slots.map((slot) => slot.dayOfWeek))
    .filter((day) => !inRange.includes(day))
    .map((day) => WEEKDAYS_LONG[day % 7].toLowerCase());
  const hasChanges = semesterInput.trim() !== '' && semesterInput.trim() !== settings.semesterName;

  return (
    <SettingsStack>
      {/* 1. El nombre del periodo: un solo campo con su botón, en su propia tarjeta */}
      <SettingsPaperBlock
        icon={<CalendarRange />}
        title="Semestre actual"
        subtitle="Su nombre aparece en tu perfil y en la cabecera del horario."
      >
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onSaveSemester();
          }}
        >
          <label htmlFor="settings-semester" className="sr-only">
            Nombre del semestre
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
          {/* Solo cuando hay algo que guardar: apagado al lado del campo parecía roto (von Restorff) */}
          {hasChanges && (
            <Button type="submit" variant="primary" icon={<Save className="h-4 w-4" aria-hidden="true" />} className="min-h-11 shrink-0">
              Guardar
            </Button>
          )}
        </form>
      </SettingsPaperBlock>

      {/* 2. Cómo se ve el horario: la vista y los días van juntos, son la misma decisión */}
      <SettingsPaperBlock icon={<Layers />} title="Cómo se abre el horario" subtitle="Lo que ves al entrar en Horario.">
        <div className="space-y-2">
          <SettingsFieldLabel
            id="settings-view-label"
            label="Vista predeterminada"
            help="Automática: por día en el teléfono y por semana en la computadora."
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
            help={
              extraDays.length > 0
                ? `Tienes clases el ${extraDays.join(' y el ')}: se muestra igual.`
                : 'Si un día tiene clases, se muestra aunque quede fuera.'
            }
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
        subtitle={`${
          activeSubjects > 0 ? `Archiva ${activeSubjects === 1 ? 'tu materia' : `tus ${activeSubjects} materias`} y deja` : 'Deja'
        } listo el horario para el siguiente. Tus apuntes, archivos y docentes se quedan, y antes se guarda una copia.`}
      >
        <Button
          variant="outline"
          icon={<GraduationCap className="h-4 w-4" aria-hidden="true" />}
          onClick={() => setIsWizardOpen(true)}
          className="min-h-11 w-full sm:w-auto"
        >
          Cerrar {settings.semesterName || 'el semestre'}…
        </Button>
      </SettingsPaperBlock>

      {/* Se monta solo al abrirse: cada vez empieza desde el paso 1 */}
      {isWizardOpen && (
        <NewSemesterWizardModal
          isOpen
          onClose={() => setIsWizardOpen(false)}
          onCompleted={() => {
            setIsWizardOpen(false);
            onShowToast('Listo: empezó tu nuevo semestre.');
          }}
        />
      )}
    </SettingsStack>
  );
};
