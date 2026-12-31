import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, CircleCheck, Clock, CloudSun, Droplet, GraduationCap, Laptop, RefreshCw, Umbrella } from 'lucide-react';
import { Button } from '../../../shared/components/atoms/Button';
import { EmptyState } from '../../../shared/components/EmptyState';
import { ScrollRow } from '../../../shared/components/ScrollRow';
import { toDateKey, fromDateKey, WEEKDAYS_LONG } from '../../../shared/utils/calendarDates';
import { addDaysToKey } from '../../agenda/utils/agendaDates';
import type { ScheduleSlot } from '../../schedule/types';
import { isSlotVirtual } from '../../schedule/utils/slotModality';
import { M3Switch, SettingsPaperBlock, SettingsStack } from '../../settings/components/SettingsPrimitives';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import type { Subject } from '../../subjects/types';
import { useWeather, weatherStore } from '../state/weatherStore';
import type { WeatherForecast, WeatherHour } from '../types';
import {
  dayWeatherLine,
  degrees,
  forecastDay,
  hourAt,
  hourClock,
  hoursFrom,
  isRainCode,
  RAIN_CHANCE_ALERT,
  rainAdvice,
  rainWindow,
  weatherLabel,
} from '../utils/weather';
import { WeatherIcon } from './WeatherIcon';
import { WeatherPlaceCard } from './WeatherPlaceCard';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';

/** La hora en curso, al minuto: el pronóstico avanza solo mientras la página está abierta. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

function agoLabel(fetchedAt: number, now: Date): string {
  const minutes = Math.floor((now.getTime() - fetchedAt) / 60_000);
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} min`;
  if (minutes < 48 * 60) return `hace ${Math.floor(minutes / 60)} h`;
  return `hace ${Math.floor(minutes / (24 * 60))} días`;
}

const NowCard: React.FC<{ forecast: WeatherForecast; todayKey: string }> = ({ forecast, todayKey }) => {
  const { format } = useTimeFormatter();
  const today = forecastDay(forecast, todayKey);
  return (
    <SettingsPaperBlock icon={<CloudSun />} title="Ahora" subtitle={forecast.placeName}>
      <div className="flex items-center gap-3.5">
        <WeatherIcon code={forecast.currentCode} className="h-11 w-11 shrink-0 text-[var(--color-md-primary)]" />
        <p>
          <span className="block text-4xl font-black leading-none tabular-nums">{degrees(forecast.currentTempC)}</span>
          <span className="mt-1 block text-sm text-[var(--color-md-on-surface-variant)]">{weatherLabel(forecast.currentCode)}</span>
        </p>
      </div>
      {today && (
        <p className="text-sm leading-relaxed">
          {dayWeatherLine(today, forecast, format).replace(/^Clima: /, 'Hoy: ')}
          {!rainWindow(forecast, todayKey) && (isRainCode(today.code) ? ' Poca probabilidad de lluvia.' : ' No se espera lluvia.')}
        </p>
      )}
    </SettingsPaperBlock>
  );
};

const HourColumn: React.FC<{ hour: WeatherHour; first: boolean; todayKey: string }> = ({ hour, first, todayKey }) => {
  const formatter = useTimeFormatter();
  const nextDay = !hour.time.startsWith(todayKey);
  const time = formatter.time(hourClock(hour));
  const chance = hour.rainChance ?? 0;
  const label = first ? 'Ahora' : nextDay && hourClock(hour) === '00:00' ? 'Mañana' : time;
  const rainy = chance >= RAIN_CHANCE_ALERT;
  return (
    <li
      className={`flex min-w-[4.25rem] shrink-0 flex-col items-center gap-1 rounded-2xl px-2 py-2.5 ${
        first
          ? 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]'
          : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)]'
      }`}
    >
      <span className="sr-only">
        {`${first ? 'Ahora' : time}${nextDay ? ' de mañana' : ''}: ${weatherLabel(hour.code)}, ${degrees(hour.tempC)}, ${chance} % de lluvia`}
      </span>
      <span aria-hidden="true" className="whitespace-nowrap text-xs font-semibold opacity-80">{label}</span>
      <WeatherIcon code={hour.code} className={`h-5 w-5 ${first ? '' : 'text-[var(--color-md-primary)]'}`} />
      <span aria-hidden="true" className="text-base font-bold tabular-nums">{degrees(hour.tempC)}</span>
      <span aria-hidden="true" className={`flex items-center gap-0.5 text-11px tabular-nums ${rainy ? 'font-bold' : 'opacity-80'}`}>
        <Droplet className={`h-3 w-3 ${rainy ? 'fill-current' : ''}`} />
        {chance} %
      </span>
    </li>
  );
};

const HoursCard: React.FC<{ forecast: WeatherForecast; now: Date; todayKey: string }> = ({ forecast, now, todayKey }) => {
  const hours = hoursFrom(forecast, now);
  if (hours.length === 0) return null;
  // «Ahora» dice lo mismo que la tarjeta de arriba: lo medido, no lo previsto para esa hora
  const currentHour = (hour: WeatherHour): WeatherHour =>
    forecast.currentTempC === null ? hour : { ...hour, tempC: forecast.currentTempC, code: forecast.currentCode };
  return (
    <SettingsPaperBlock icon={<Clock />} title="Próximas 24 horas" subtitle="Desliza para ver más horas.">
      <ScrollRow as="ul" data-no-swipe="true" className="flex gap-1.5 overflow-x-auto custom-scrollbar pb-1" aria-label="Pronóstico por horas">
        {hours.map((hour, index) => (
          <HourColumn key={hour.time} hour={index === 0 ? currentHour(hour) : hour} first={index === 0} todayKey={todayKey} />
        ))}
      </ScrollRow>
    </SettingsPaperBlock>
  );
};

const ClassesCard: React.FC<{
  forecast: WeatherForecast;
  todayKey: string;
  slots: readonly ScheduleSlot[];
  subjects: readonly Subject[];
}> = ({ forecast, todayKey, slots, subjects }) => {
  const formatter = useTimeFormatter();
  const weekday = ((fromDateKey(todayKey).getDay() + 6) % 7) + 1;
  const today = slots.filter((slot) => slot.dayOfWeek === weekday).sort((a, b) => a.startTime.localeCompare(b.startTime));
  if (today.length === 0) return null;
  const advice = rainAdvice(slots, subjects, todayKey, forecast, formatter.format);
  const allVirtual = today.every((slot) => isSlotVirtual(slot));
  const AdviceIcon = advice ? Umbrella : allVirtual ? Laptop : CircleCheck;
  return (
    <SettingsPaperBlock icon={<GraduationCap />} title="Tus clases de hoy" subtitle="El clima a la hora de cada una.">
      <ul className="space-y-1.5">
        {today.map((slot) => {
          const hour = hourAt(forecast, todayKey, slot.startTime);
          const subject = subjects.find((s) => s.id === slot.subjectId);
          return (
            <li key={slot.id} className="flex min-h-11 items-center gap-2.5">
              <SubjectBadge icon={subject?.icon} color={subject?.color} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{subject?.name ?? 'Clase'}</p>
                <p className="text-13px text-[var(--color-md-on-surface-variant)]">
                  {formatter.time(slot.startTime)}
                  {isSlotVirtual(slot) && ' · virtual'}
                </p>
              </div>
              {hour && (
                <>
                  <WeatherIcon code={hour.code} className="h-5 w-5 shrink-0 text-[var(--color-md-on-surface-variant)]" />
                  <span className="sr-only">{weatherLabel(hour.code)},</span>
                  <span className="w-9 text-sm font-semibold tabular-nums">{degrees(hour.tempC)}</span>
                  <span className="flex w-14 items-center gap-1 text-13px tabular-nums text-[var(--color-md-on-surface-variant)]">
                    <Umbrella className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {hour.rainChance ?? 0} %<span className="sr-only"> de lluvia</span>
                  </span>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <p className="flex items-start gap-2.5 rounded-2xl bg-[var(--color-md-surface-container)] p-3 text-sm">
        <AdviceIcon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
        {advice ??
          (allVirtual
            ? 'Hoy tus clases son virtuales: no tienes que salir con este clima.'
            : 'No se espera lluvia a la hora de tus clases presenciales.')}
      </p>
    </SettingsPaperBlock>
  );
};

const DaysCard: React.FC<{ forecast: WeatherForecast; now: Date; todayKey: string; busy: boolean }> = ({ forecast, now, todayKey, busy }) => {
  const tomorrowKey = addDaysToKey(todayKey, 1);
  // Desde hoy: el pronóstico usa la hora del lugar y puede traer todavía el día anterior
  const days = forecast.days.filter((day) => day.date >= todayKey);
  // Todas las barras comparten escala: de la mínima a la máxima de estos días
  const temps = days.flatMap((day) => [day.minC, day.maxC]).filter((temp) => temp !== null);
  const coldest = Math.min(...temps);
  const span = Math.max(1, Math.max(...temps) - coldest);
  return (
    <SettingsPaperBlock icon={<CalendarDays />} title="Próximos días">
      <ul className="space-y-0.5">
        {days.map((day) => (
          <li key={day.date} className="flex min-h-9 items-center gap-2.5 text-sm">
            <span className="min-w-0 flex-1 truncate">
              {day.date === todayKey ? 'Hoy' : day.date === tomorrowKey ? 'Mañana' : WEEKDAYS_LONG[fromDateKey(day.date).getDay()]}
            </span>
            <WeatherIcon code={day.code} className="h-5 w-5 shrink-0 text-[var(--color-md-on-surface-variant)]" />
            <span className="sr-only">{weatherLabel(day.code)},</span>
            <span className="w-11 text-right text-13px tabular-nums text-[var(--color-md-on-surface-variant)]">
              {day.rainChance ?? 0} %<span className="sr-only"> de lluvia</span>
            </span>
            <span className="w-8 text-right tabular-nums text-[var(--color-md-on-surface-variant)]">
              <span className="sr-only">mínima </span>
              {degrees(day.minC)}
            </span>
            <span aria-hidden="true" className="relative h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-[var(--color-md-on-surface)]/10 sm:w-32">
              {day.minC !== null && day.maxC !== null && (
                <span
                  className="absolute inset-y-0 min-w-1.5 rounded-full bg-[var(--color-md-primary)]"
                  style={{ left: `${((day.minC - coldest) / span) * 100}%`, right: `${100 - ((day.maxC - coldest) / span) * 100}%` }}
                />
              )}
            </span>
            <span className="w-8 font-semibold tabular-nums">
              <span className="sr-only">máxima </span>
              {degrees(day.maxC)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-[var(--color-md-on-surface-variant)]">Actualizado {agoLabel(forecast.fetchedAt, now)}</p>
        <Button
          variant="secondary"
          size="sm"
          icon={<RefreshCw className="h-4 w-4" />}
          isLoading={busy}
          onClick={() => void weatherStore.refresh(true)}
        >
          Actualizar
        </Button>
      </div>
    </SettingsPaperBlock>
  );
};

interface WeatherPanelsProps {
  /** Con las clases, la página dice el clima a la hora de cada una (desde el Horario). */
  slots?: readonly ScheduleSlot[];
  subjects?: readonly Subject[];
}

/**
 * El contenido de la página «Clima» (ADR 052): el pronóstico arriba y la configuración debajo. Es el
 * mismo desde el Horario y desde Ajustes → Clima. Apagado, explica para qué sirve y se activa ahí mismo.
 */
export const WeatherPanels: React.FC<WeatherPanelsProps> = ({ slots, subjects }) => {
  const { enabled, rainAdvice: adviseRain, forecast, busy } = useWeather();
  const now = useNow();
  const todayKey = toDateKey(now);

  // Al elegir otra ciudad, el pronóstico nuevo está arriba: se sube a verlo
  const placeName = forecast?.placeName;
  const shownPlace = useRef(placeName);
  useEffect(() => {
    if (!placeName || placeName === shownPlace.current) return;
    shownPlace.current = placeName;
    window.scrollTo({ top: 0 });
  }, [placeName]);

  const mainSwitch = (
    <SettingsPaperBlock
      icon={<CloudSun />}
      title="Mostrar el clima"
      subtitle="En el Horario y en el resumen del día de tus clases."
      aside={<M3Switch checked={enabled} onChange={weatherStore.setEnabled} label="Mostrar el clima" />}
    />
  );

  // Apagado: se dice para qué sirve antes de pedir que se active (ley de Pico-final)
  if (!enabled) {
    return (
      <EmptyState
        icon={<CloudSun />}
        title="El clima, a la hora de tus clases"
        description="Temperatura y lluvia por horas en tu Horario, y un aviso si conviene llevar paraguas. Al activarlo eliges tu ciudad."
        action={
          <Button size="md" onClick={() => weatherStore.setEnabled(true)} icon={<CloudSun className="h-4 w-4" />}>
            Mostrar el clima
          </Button>
        }
      />
    );
  }
  if (!forecast) {
    return (
      <SettingsStack>
        <WeatherPlaceCard />
        {mainSwitch}
      </SettingsStack>
    );
  }
  return (
    <SettingsStack>
      <NowCard forecast={forecast} todayKey={todayKey} />
      <HoursCard forecast={forecast} now={now} todayKey={todayKey} />
      {slots && subjects && forecastDay(forecast, todayKey) && (
        <ClassesCard forecast={forecast} todayKey={todayKey} slots={slots} subjects={subjects} />
      )}
      <DaysCard forecast={forecast} now={now} todayKey={todayKey} busy={busy} />
      <WeatherPlaceCard />
      <SettingsPaperBlock
        icon={<Umbrella />}
        title="Avisarme si va a llover en mis clases"
        subtitle="En el resumen del día, si se espera lluvia a la hora de una clase presencial."
        aside={<M3Switch checked={adviseRain} onChange={weatherStore.setRainAdvice} label="Avisarme si va a llover en mis clases" />}
      />
      {mainSwitch}
    </SettingsStack>
  );
};
