import React, { useState } from 'react';
import { Bell, BellRing, CheckCircle2, ChevronRight, Clock, ExternalLink, School, Send, Sunrise, Volume2 } from 'lucide-react';
import { M3Switch, SettingsFieldLabel, SettingsPaperBlock, SettingsStack, SettingsVeil, ToggleChip } from './SettingsPrimitives';
import { SoundsSheet, type ToneKey } from './SoundsSheet';
import { ClassAlertPreview } from './ClassAlertPreview';
import { BrowserAlertsNote, NotificationPermissionNotice } from './NotificationPermissionNotice';
import { resolveNotificationTone } from '../notificationTones';
import { NotificationService, sectionTones } from '../../../shared/services/notificationService';
import { classMomentsSentence, leadLabel, leadMinutes } from '../../../shared/services/notificationTexts';
import { REMINDER_LEAD_OPTIONS, type AppSettings, type ReminderLeadMinutes } from '../types';
import type { AppPermissionStatus } from '../services/appPermissions';
import type { ScheduleSlot } from '../../schedule/types';
import type { Subject } from '../../subjects/types';
import { Button } from '../../../shared/components/atoms';
import { TimePickerField } from '../../../shared/components/pickers/TimePickerField';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { useTimeFormatter } from '../hooks/useTimeFormatter';

type SpecificNotificationKey = 'notify15MinBefore' | 'notifyAtClassStart' | 'notificationSound';

interface NotificationSettingsProps {
  settings: AppSettings;
  subjects: Subject[];
  slots: ScheduleSlot[];
  /** null: todavía no se sabe. */
  permissionStatus: AppPermissionStatus | null;
  isTesting: boolean;
  onToggleNotifications: (enabled: boolean) => void;
  onToggleSpecific: (key: SpecificNotificationKey) => void;
  onRequestPermission: () => void;
  onOpenPermissionSettings: () => void;
  onTestNotification: () => void;
  /** Cambia otros ajustes de avisos (anticipación, resumen del día). */
  onUpdate: (partial: Partial<AppSettings>) => void;
}

const MOMENTS: { key: SpecificNotificationKey; label: string; icon: React.ReactNode }[] = [
  { key: 'notify15MinBefore', label: 'Antes', icon: <Clock className="h-4 w-4" /> },
  { key: 'notifyAtClassStart', label: 'Al empezar', icon: <Bell className="h-4 w-4" /> },
];

/** Qué suena en cada sección. Horario y Agenda abren directo su lista de tonos; Estudio, sus cuatro momentos. */
const SoundsBlock: React.FC<{ settings: AppSettings; onUpdate: (partial: Partial<AppSettings>) => void; onToggleSound: () => void }> = ({ settings, onUpdate, onToggleSound }) => {
  const [isOpen, setIsOpen] = useState(false);
  // Cada apertura empieza en lo que se tocó: la hoja se monta de nuevo con esa sección
  const [target, setTarget] = useState<{ key?: ToneKey; nonce: number }>({ nonce: 0 });
  const tones = sectionTones(settings);
  const rows: { label: string; detail: string; key?: ToneKey }[] = [
    { label: 'Horario', detail: resolveNotificationTone(tones.schedule).label, key: 'notificationTone' },
    { label: 'Agenda', detail: resolveNotificationTone(tones.agenda).label, key: 'agendaTone' },
    { label: 'Estudio', detail: `${resolveNotificationTone(tones.studyStart).label} y 3 más` },
  ];
  const open = (key?: ToneKey) => {
    setTarget((prev) => ({ key, nonce: prev.nonce + 1 }));
    setIsOpen(true);
  };
  return (
    <SettingsPaperBlock
      icon={<Volume2 />}
      title="Sonido"
      subtitle={settings.notificationSound ? 'Cada sección tiene su tono: la reconoces sin mirar.' : 'Apagado: los avisos llegan en silencio.'}
      aside={<M3Switch checked={settings.notificationSound} onChange={onToggleSound} label="Sonido" />}
    >
      <ul className="grid gap-2 sm:grid-cols-3" aria-label="Tono de cada sección">
        {rows.map((row) => (
          <li key={row.label}>
            <button
              type="button"
              onClick={() => open(row.key)}
              className="flex min-h-14 w-full cursor-pointer items-center gap-2 rounded-2xl bg-[var(--color-md-on-surface)]/[0.05] py-2 pl-3.5 pr-2.5 text-left transition-[background-color,transform] duration-150 hover:bg-[var(--color-md-on-surface)]/[0.09] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] soft:rounded-3xl"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">{row.label}</span>
                <span className="line-clamp-2 text-xs leading-snug text-[var(--color-md-on-surface-variant)]">{row.detail}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <SoundsSheet key={target.nonce} isOpen={isOpen} onClose={() => setIsOpen(false)} settings={settings} onUpdate={onUpdate} initialKey={target.key} studyFirst={!target.key} />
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
      className="hit-44 inline-flex items-center gap-1.5 text-13px font-bold text-[var(--color-md-primary)] hover:underline"
    >
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      Ajustes de notificaciones de Windows
    </button>
  );
};

export const NotificationSettings: React.FC<NotificationSettingsProps> = ({
  settings,
  subjects,
  slots,
  permissionStatus,
  isTesting,
  onToggleNotifications,
  onToggleSpecific,
  onRequestPermission,
  onOpenPermissionSettings,
  onTestNotification,
  onUpdate,
}) => {
  const enabled = settings.notificationsEnabled;
  const { time } = useTimeFormatter();
  const moments = classMomentsSentence(settings);
  const summaryTime = settings.dailySummaryTime || '07:00';
  return (
    <SettingsStack>
      {/* 1. El interruptor de todo y, debajo, si este equipo puede avisar */}
      <SettingsPaperBlock
        icon={<BellRing />}
        title="Notificaciones"
        subtitle={enabled ? 'De tus clases, tu agenda y el resumen del día.' : 'Apagadas: no te avisará de nada.'}
        aside={<M3Switch checked={enabled} onChange={onToggleNotifications} label="Notificaciones" />}
      >
        {enabled && permissionStatus !== null && permissionStatus !== 'granted' && (
          <NotificationPermissionNotice status={permissionStatus} onRequest={onRequestPermission} onOpenSettings={onOpenPermissionSettings} />
        )}
        {enabled && permissionStatus === 'granted' && (
          <SettingsVeil className="flex flex-wrap items-center justify-between gap-2.5 py-2.5">
            <p className="flex items-center gap-2 text-13px font-semibold text-[var(--color-md-on-surface)]" role="status">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
              Este equipo tiene permiso
            </p>
            <Button variant="outline" size="sm" icon={<Send className="h-4 w-4" aria-hidden="true" />} isLoading={isTesting} onClick={onTestNotification}>
              Probar aviso
            </Button>
          </SettingsVeil>
        )}
        {enabled && permissionStatus === 'granted' && !NotificationService.canSchedule() && <BrowserAlertsNote />}
        <DesktopNotificationLink />
      </SettingsPaperBlock>

      {/* 2. Avisos de clase: cuándo, con cuánta anticipación y cómo se verán */}
      <SettingsPaperBlock
        icon={<School />}
        title="Avisos de clase"
        subtitle={!enabled ? 'Enciende las notificaciones para elegir cuándo.' : moments ? `Te avisa ${moments}.` : 'No te avisará de tus clases.'}
      >
        <div role="group" aria-label="Cuándo avisa de una clase" className="flex flex-wrap gap-2">
          {MOMENTS.map((moment) => (
            <ToggleChip key={moment.key} selected={settings[moment.key]} onToggle={() => onToggleSpecific(moment.key)} icon={moment.icon} label={moment.label} disabled={!enabled} />
          ))}
        </div>
        {enabled && settings.notify15MinBefore && (
          <SettingsVeil className="space-y-2">
            <SettingsFieldLabel id="reminder-lead-label" label="¿Cuánto antes?" />
            <div role="radiogroup" aria-labelledby="reminder-lead-label" className="flex flex-wrap gap-2">
              {REMINDER_LEAD_OPTIONS.map((minutes) => (
                <ChoiceChip key={minutes} on="card" role="radio" selected={leadMinutes(settings) === minutes} onClick={() => onUpdate({ reminderLeadMinutes: minutes as ReminderLeadMinutes })}>
                  {leadLabel(minutes)}
                </ChoiceChip>
              ))}
            </div>
          </SettingsVeil>
        )}
        {enabled && moments && <ClassAlertPreview settings={settings} slots={slots} subjects={subjects} />}
      </SettingsPaperBlock>

      {/* 3. Resumen del día: interruptor arriba, la hora solo con el resumen encendido */}
      <SettingsPaperBlock
        icon={<Sunrise />}
        title="Resumen del día"
        subtitle={enabled && settings.dailySummaryEnabled ? `Los días con clases o actividades, a las ${time(summaryTime)}.` : 'Un solo aviso con las clases y actividades del día.'}
        aside={
          <M3Switch checked={Boolean(settings.dailySummaryEnabled)} disabled={!enabled} onChange={(on) => onUpdate({ dailySummaryEnabled: on })} label="Resumen del día" />
        }
      >
        {enabled && settings.dailySummaryEnabled && (
          <SettingsVeil className="flex items-center justify-between gap-3 py-2">
            <span className="shrink-0 text-13px font-bold text-[var(--color-md-on-surface)]" aria-hidden="true">
              Hora del aviso
            </span>
            <div className="w-36 shrink-0">
              <TimePickerField
                id="daily-summary-time"
                value={summaryTime}
                onChange={(value) => value && onUpdate({ dailySummaryTime: value })}
                ariaLabel="Hora del resumen del día"
                dialogTitle="Hora del resumen del día"
              />
            </div>
          </SettingsVeil>
        )}
      </SettingsPaperBlock>

      {/* 4. Sonido: sirve también para el temporizador de Estudio, así que no depende del interruptor de arriba */}
      <SoundsBlock settings={settings} onUpdate={onUpdate} onToggleSound={() => onToggleSpecific('notificationSound')} />
    </SettingsStack>
  );
};
