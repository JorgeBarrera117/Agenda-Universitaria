import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Send,
  ShieldAlert,
  Sunrise,
  Volume2,
  ShieldCheck,
} from 'lucide-react';
import { M3Switch, SettingsFieldLabel, SettingsPaperBlock, SettingsStack, SettingsVeil, ToggleChip } from './SettingsPrimitives';
import { settingsChipClass } from '../../../shared/styles/surfaces';
import { SoundsSheet } from './SoundsSheet';
import { resolveNotificationTone } from '../notificationTones';
import { sectionTones } from '../../../shared/services/notificationService';
import { REMINDER_LEAD_OPTIONS, type AppSettings, type NotificationSoundTone, type ReminderLeadMinutes } from '../types';
import { TimePickerField } from '../../../shared/components/pickers/TimePickerField';

type SpecificNotificationKey = 'notify15MinBefore' | 'notifyAtClassStart' | 'notificationSound';

interface NotificationSettingsProps {
  settings: AppSettings;
  hasPermission: boolean | null;
  isTesting: boolean;
  onToggleNotifications: (enabled: boolean) => void;
  onToggleSpecific: (key: SpecificNotificationKey) => void;
  onRequestPermission: () => void;
  onTestNotification: () => void;
  /** Cambia otros ajustes de avisos (anticipación, resumen del día). */
  onUpdate: (partial: Partial<AppSettings>) => void;
}

const MOMENTS: { key: SpecificNotificationKey; label: string; icon: React.ReactNode }[] = [
  { key: 'notify15MinBefore', label: 'Antes de la clase', icon: <Clock className="h-4 w-4" /> },
  { key: 'notifyAtClassStart', label: 'Al iniciar', icon: <Bell className="h-4 w-4" /> },
  { key: 'notificationSound', label: 'Sonido', icon: <Volume2 className="h-4 w-4" /> },
];

/** Resumen de los sonidos por sección y acceso a la hoja «Sonidos» (sin una lista larga aquí). */
const SoundsBlock: React.FC<{ settings: AppSettings; onUpdate: (partial: Partial<AppSettings>) => void }> = ({ settings, onUpdate }) => {
  const [isOpen, setIsOpen] = useState(false);
  const tones = sectionTones(settings);
  const rows: { label: string; tone: NotificationSoundTone }[] = [
    { label: 'Horario', tone: tones.schedule },
    { label: 'Agenda', tone: tones.agenda },
    { label: 'Estudio', tone: tones.studyBreak },
  ];
  return (
    <SettingsPaperBlock
      icon={<Volume2 />}
      title="Sonidos"
      subtitle="Cada sección suena distinto: Horario, Agenda y Estudio (al empezar, en la pausa y al volver)."
    >
      <ul className="grid gap-2 sm:grid-cols-3" aria-label="Sonido de cada sección">
        {rows.map((row) => (
          <li key={row.label}>
            <SettingsVeil className="px-3 py-2">
              <span className="block text-11px font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">{row.label}</span>
              <span className="block truncate text-sm font-bold text-[var(--color-md-on-surface)]">
                {resolveNotificationTone(row.tone).label}
              </span>
            </SettingsVeil>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[var(--color-md-outline)] px-5 text-sm font-bold text-[var(--color-md-primary)] transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--color-md-primary)]/[0.08] active:scale-[0.98] sm:w-auto"
      >
        <Volume2 className="h-4 w-4" aria-hidden="true" />
        Configurar sonidos
      </button>
      <SoundsSheet isOpen={isOpen} onClose={() => setIsOpen(false)} settings={settings} onUpdate={onUpdate} />
    </SettingsPaperBlock>
  );
};

/** Solo en la versión de escritorio: acceso a los ajustes de notificaciones de Windows. */
const DesktopNotificationLink: React.FC = () => {
  const desktop = window.electronAPI;
  if (!desktop?.openNotificationSettings) return null;
  return (
    <button
      type="button"
      onClick={() => void desktop.openNotificationSettings()}
      className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--color-md-primary)] hover:underline"
    >
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      Ajustes de notificaciones de Windows
    </button>
  );
};

export const NotificationSettings: React.FC<NotificationSettingsProps> = ({
  settings,
  hasPermission,
  isTesting,
  onToggleNotifications,
  onToggleSpecific,
  onRequestPermission,
  onTestNotification,
  onUpdate,
}) => {
  const enabled = settings.notificationsEnabled;
  return (
    <SettingsStack>
      {/* 1. El interruptor general y, debajo, si el sistema deja avisar */}
      <SettingsPaperBlock
        icon={<BellRing />}
        title="Recordatorios de clases"
        subtitle="Alertas locales en este dispositivo antes de cada materia."
        aside={<M3Switch checked={enabled} onChange={onToggleNotifications} label="Recordatorios de clases" />}
      >
        <SettingsVeil className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-xs font-semibold text-[var(--color-md-on-surface)]" role="status">
            {hasPermission === null ? (
              <Loader2 className="h-4 w-4 animate-spin text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
            ) : hasPermission ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--color-md-primary)]" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
            )}
            Permiso del sistema:{' '}
            {hasPermission === null ? 'comprobando…' : hasPermission ? 'concedido' : 'pendiente'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {hasPermission === false && (
              <button
                type="button"
                onClick={onRequestPermission}
                className="gap-1.5 hit-44 inline-flex h-10 items-center rounded-full bg-[var(--color-md-primary)] px-4 text-xs font-bold text-[var(--color-md-on-primary)] shadow-2xs transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-hover)] active:scale-95"
              ><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                Conceder
              </button>
            )}
            <button
              type="button"
              onClick={onTestNotification}
              disabled={isTesting}
              className="hit-44 inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--color-md-outline)] bg-[var(--md-card-surface)] px-4 text-xs font-bold text-[var(--color-md-primary)] transition-all duration-150 ease-out hover:bg-[var(--color-md-primary-container)] active:scale-95 disabled:opacity-50"
            >
              {isTesting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Probar aviso
            </button>
          </div>
        </SettingsVeil>
        <DesktopNotificationLink />
      </SettingsPaperBlock>

      {/* 2. Cuándo y cómo: momentos y anticipación */}
      <SettingsPaperBlock
        icon={<Clock />}
        title="Cuándo y cómo avisarte"
        subtitle={enabled ? 'Puedes elegir más de uno.' : 'Activa los recordatorios para elegir cuándo.'}
      >
        <div className="flex flex-wrap gap-2">
          {MOMENTS.map((moment) => (
            <ToggleChip
              key={moment.key}
              selected={settings[moment.key]}
              onToggle={() => onToggleSpecific(moment.key)}
              icon={moment.icon}
              label={moment.label}
              disabled={!enabled}
            />
          ))}
        </div>
        {enabled && settings.notify15MinBefore && (
          <SettingsVeil className="space-y-2">
            <SettingsFieldLabel id="reminder-lead-label" label="¿Cuánto antes?" help="Minutos antes de que empiece la clase." />
            <div role="radiogroup" aria-labelledby="reminder-lead-label" className="flex flex-wrap gap-2">
              {REMINDER_LEAD_OPTIONS.map((minutes) => {
                const selected = (settings.reminderLeadMinutes ?? 15) === minutes;
                return (
                  <button
                    key={minutes}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onUpdate({ reminderLeadMinutes: minutes as ReminderLeadMinutes })}
                    className={settingsChipClass(selected)}
                  >
                    {minutes === 60 ? '1 h' : `${minutes} min`}
                  </button>
                );
              })}
            </div>
          </SettingsVeil>
        )}
      </SettingsPaperBlock>

      {/* 3. Resumen del día: interruptor arriba, la hora solo con el resumen encendido */}
      <SettingsPaperBlock
        icon={<Sunrise />}
        title="Resumen del día"
        subtitle="Cada mañana, un aviso con las clases que tienes ese día."
        aside={
          <M3Switch
            checked={Boolean(settings.dailySummaryEnabled)}
            disabled={!enabled}
            onChange={(on) => onUpdate({ dailySummaryEnabled: on })}
            label="Resumen del día"
          />
        }
      >
        {enabled && settings.dailySummaryEnabled && (
          <SettingsVeil className="flex items-center justify-between gap-3 py-2">
            <span className="text-xs font-bold text-[var(--color-md-on-surface)]" aria-hidden="true">
              Hora del aviso
            </span>
            <TimePickerField
              id="daily-summary-time"
              value={settings.dailySummaryTime || '07:00'}
              onChange={(time) => time && onUpdate({ dailySummaryTime: time })}
              ariaLabel="Hora del resumen del día"
              dialogTitle="Hora del resumen del día"
              className="w-36"
            />
          </SettingsVeil>
        )}
      </SettingsPaperBlock>

      {/* 4. Sonidos por sección */}
      <SoundsBlock settings={settings} onUpdate={onUpdate} />
    </SettingsStack>
  );
};
