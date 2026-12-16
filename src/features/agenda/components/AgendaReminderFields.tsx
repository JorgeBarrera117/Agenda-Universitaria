import React, { useState } from 'react';
import { BellOff, Check, Plus, X } from 'lucide-react';
import { FormSection } from '../../../shared/components/form';
import { DatePickerField } from '../../../shared/components/pickers/DatePickerField';
import { TimePickerField } from '../../../shared/components/pickers/TimePickerField';
import { M3Switch } from '../../settings/components/SettingsPrimitives';
import {
  AGENDA_ALERT_LABEL,
  AGENDA_ALERT_LEADS,
  AGENDA_DAILY_DAYS,
  AGENDA_MAX_ALERTS,
  AGENDA_MAX_REMIND_AT,
  type AgendaAlertLead,
  type AgendaDailyReminder,
} from '../types';
import { AGENDA_CHIP_CLASS, agendaChipTone } from './agendaChips';
import { toDateKey } from '../utils/agendaDates';

/** Avisos que se ven siempre; los demás, con «Más opciones» (o si ya están elegidos). */
const COMMON_LEADS: readonly AgendaAlertLead[] = ['at', '1h', '1d', '2d'];


interface AgendaReminderFieldsProps {
  leads: AgendaAlertLead[];
  onLeadsChange: (leads: AgendaAlertLead[]) => void;
  /** "YYYY-MM-DDTHH:mm". */
  remindAt: string[];
  onRemindAtChange: (values: string[]) => void;
  daily: AgendaDailyReminder | null;
  onDailyChange: (value: AgendaDailyReminder | null) => void;
  /** Fecha del evento ("YYYY-MM-DD"): punto de partida de un aviso con día y hora. */
  eventDate: string;
  hasTime: boolean;
  /** Las fechas concretas no se copian a una repetición. */
  repeating: boolean;
  notificationsEnabled: boolean;
  isTask: boolean;
}

/**
 * «Avisarme» del formulario de la agenda (ADR 043): varios avisos a la vez, días y horas concretos y
 * un aviso cada día hasta el evento.
 */
export const AgendaReminderFields: React.FC<AgendaReminderFieldsProps> = ({
  leads,
  onLeadsChange,
  remindAt,
  onRemindAtChange,
  daily,
  onDailyChange,
  eventDate,
  hasTime,
  repeating,
  notificationsEnabled,
  isTask,
}) => {
  const [showAll, setShowAll] = useState(() => leads.some((lead) => !COMMON_LEADS.includes(lead)));
  const visible = showAll ? AGENDA_ALERT_LEADS : AGENDA_ALERT_LEADS.filter((lead) => COMMON_LEADS.includes(lead) || leads.includes(lead));
  const full = leads.length >= AGENDA_MAX_ALERTS;
  const anyAlert = leads.length > 0 || remindAt.length > 0 || daily !== null;
  // Momento en que se abrió el formulario: para avisar de un día y hora que ya pasó
  const [nowValue] = useState(() => {
    const now = new Date();
    return `${toDateKey(now)}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });

  const toggleLead = (lead: AgendaAlertLead) => {
    if (leads.includes(lead)) onLeadsChange(leads.filter((l) => l !== lead));
    else if (!full) onLeadsChange(AGENDA_ALERT_LEADS.filter((l) => l === lead || leads.includes(l)));
  };

  const setRemindAtPart = (index: number, part: 'date' | 'time', value: string) => {
    const [day, time] = [remindAt[index].slice(0, 10), remindAt[index].slice(11)];
    const next = [...remindAt];
    next[index] = part === 'date' ? `${value || day}T${time}` : `${day}T${value || time}`;
    onRemindAtChange(next);
  };

  return (
    <FormSection title="Avisarme" description="Puedes elegir varios.">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Cuándo avisar">
        {visible.map((lead) => {
          const selected = leads.includes(lead);
          return (
            <button
              key={lead}
              type="button"
              aria-pressed={selected}
              disabled={!selected && full}
              onClick={() => toggleLead(lead)}
              className={`${AGENDA_CHIP_CLASS} ${agendaChipTone(selected)} disabled:opacity-40`}
            >
              {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              {AGENDA_ALERT_LABEL[lead]}
            </button>
          );
        })}
        {!showAll && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className={`${AGENDA_CHIP_CLASS} text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Más opciones
          </button>
        )}
      </div>
      {full && <p className="text-xs text-[var(--color-md-on-surface-variant)]">Hasta {AGENDA_MAX_ALERTS} avisos de este tipo.</p>}

      {/* Un día y una hora concretos */}
      {!repeating && (
        <div className="space-y-2">
          {remindAt.map((value, index) => (
            <div key={index}>
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <DatePickerField
                  id={`agenda-remind-at-date-${index}`}
                  value={value.slice(0, 10)}
                  onChange={(v) => setRemindAtPart(index, 'date', v)}
                  dialogTitle="Día del aviso"
                />
              </div>
              <div className="w-32 shrink-0">
                <TimePickerField
                  id={`agenda-remind-at-time-${index}`}
                  value={value.slice(11)}
                  onChange={(v) => setRemindAtPart(index, 'time', v)}
                  dialogTitle="Hora del aviso"
                  ariaLabel="Hora del aviso"
                />
              </div>
              <button
                type="button"
                onClick={() => onRemindAtChange(remindAt.filter((_, i) => i !== index))}
                aria-label="Quitar este aviso"
                className="hit-44 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-surface-container-high)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {value <= nowValue && (
              <p className="mt-1 text-xs font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]">Ese momento ya pasó: no avisará.</p>
            )}
            </div>
          ))}
          {remindAt.length < AGENDA_MAX_REMIND_AT && (
            <button
              type="button"
              onClick={() => onRemindAtChange([...remindAt, `${eventDate}T09:00`])}
              className={`${AGENDA_CHIP_CLASS} text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Aviso en un día y hora
            </button>
          )}
        </div>
      )}

      {/* Cada día hasta el evento */}
      <div className="space-y-2.5 rounded-2xl soft:rounded-3xl border border-[var(--color-md-outline-variant)] p-3">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[var(--color-md-on-surface)]">Avisarme cada día</p>
            <p className="text-xs text-[var(--color-md-on-surface-variant)]">
              {isTask ? 'Hasta la entrega; para al marcarla como hecha.' : 'Hasta el día del evento.'}
            </p>
          </div>
          <M3Switch
            checked={daily !== null}
            onChange={(on) => onDailyChange(on ? { days: 3, time: '19:00' } : null)}
            label="Avisarme cada día"
          />
        </div>
        {daily && (
          <>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Desde cuántos días antes">
              {AGENDA_DAILY_DAYS.map((days) => (
                <button
                  key={days}
                  type="button"
                  role="radio"
                  aria-checked={daily.days === days}
                  onClick={() => onDailyChange({ ...daily, days })}
                  className={`${AGENDA_CHIP_CLASS} ${agendaChipTone(daily.days === days)}`}
                >
                  {days === 7 ? '1 semana' : days === 14 ? '2 semanas' : `${days} días`}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-[var(--color-md-on-surface-variant)]">A las</span>
              <div className="w-32">
                <TimePickerField
                  value={daily.time}
                  onChange={(time) => time && onDailyChange({ ...daily, time })}
                  dialogTitle="Hora del aviso diario"
                  ariaLabel="Hora del aviso diario"
                />
              </div>
            </div>
          </>
        )}
      </div>

      {!hasTime && leads.length > 0 && (
        <p className="text-xs text-[var(--color-md-on-surface-variant)]">Sin hora, los avisos se calculan desde las 08:00 de ese día.</p>
      )}
      {!notificationsEnabled && anyAlert && (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#8C5000] dark:text-[#FFB86A]">
          <BellOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Las notificaciones están apagadas en Ajustes: no llegará el aviso.
        </p>
      )}
    </FormSection>
  );
};
