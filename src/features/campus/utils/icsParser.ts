import { toDateKey } from '../../../shared/utils/calendarDates.ts';

/**
 * Lector pequeño de calendarios iCal (RFC 5545): solo lo que usa el campus. Funciones puras, sin
 * dependencias, probadas en scripts/campus-ics.test.mjs.
 */

/** Evento del calendario, con fecha y hora ya en la zona local del dispositivo. */
export interface IcsEvent {
  uid: string;
  summary: string;
  description: string;
  categories: string;
  date: string;
  time?: string;
}

export class IcsFormatError extends Error {}

const MAX_EVENTS = 2000;

interface IcsProperty {
  params: string;
  value: string;
}

/** Deshace los escapes de texto: \n, \, \; y \\ */
function unescapeText(value: string): string {
  return value.replace(/\\([nN,;\\])/g, (_match, char: string) => (char.toLowerCase() === 'n' ? '\n' : char));
}

const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Acentos con nombre: «Oacute» → «Ó», «ntilde» → «ñ». */
const COMBINING: Record<string, string> = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327' };
function accentedLetter(entity: string): string | undefined {
  const mark = COMBINING[entity.slice(1)];
  const letter = mark && (entity[0] + mark).normalize('NFC');
  return letter?.length === 1 ? letter : undefined;
}

/** «--&gt;» → «-->». Una sola pasada: el resultado es texto plano, nunca se interpreta como HTML. */
export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi, (match, entity: string) => {
    if (!entity.startsWith('#')) return NAMED_ENTITIES[entity.toLowerCase()] ?? accentedLetter(entity) ?? match;
    const code = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

/** Minutos que la zona `timeZone` va por delante de UTC en ese instante. */
function zoneOffsetMinutes(timeZone: string, utc: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(new Date(utc));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Math.round((Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')) - utc) / 60_000);
}

/** Fecha y hora locales de un DTSTART: en UTC (…Z), con TZID, flotante o de día completo. */
export function parseIcsDate(property: IcsProperty): { date: string; time?: string } | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(property.value.trim());
  if (!match) return null;
  const [, y, mo, d, h, mi, , zulu] = match;
  const [year, month, day, hour, minute] = [Number(y), Number(mo) - 1, Number(d), Number(h ?? 0), Number(mi ?? 0)];
  if (month > 11 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  if (h === undefined) {
    const date = new Date(year, month, day);
    return date.getMonth() === month ? { date: toDateKey(date) } : null;
  }
  let moment = new Date(year, month, day, hour, minute);
  if (zulu) {
    moment = new Date(Date.UTC(year, month, day, hour, minute));
  } else {
    const timeZone = /;TZID="?([^";:]+)"?/i.exec(property.params)?.[1];
    if (timeZone) {
      try {
        const asUtc = Date.UTC(year, month, day, hour, minute);
        moment = new Date(asUtc - zoneOffsetMinutes(timeZone, asUtc) * 60_000);
      } catch {
        // Zona desconocida: se toma como hora local
      }
    }
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: toDateKey(moment), time: `${pad(moment.getHours())}:${pad(moment.getMinutes())}` };
}

/** Lee un `.ics`. Lanza IcsFormatError si no es un calendario; un evento suelto mal hecho se omite. */
export function parseIcs(text: string): IcsEvent[] {
  // Las líneas largas vienen «plegadas»: la continuación empieza con espacio o tabulador
  const lines = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  if (!lines.some((line) => line.trim() === 'BEGIN:VCALENDAR') || !lines.some((line) => line.trim() === 'END:VCALENDAR')) {
    throw new IcsFormatError('El contenido no es un calendario iCal completo.');
  }

  const events: IcsEvent[] = [];
  let current: Map<string, IcsProperty> | null = null;
  let nested = 0;
  for (const line of lines) {
    if (line.startsWith('BEGIN:')) {
      if (current) nested += 1; // p. ej. VALARM dentro del evento
      else if (line.trim() === 'BEGIN:VEVENT') current = new Map();
      continue;
    }
    if (!current) continue;
    if (line.startsWith('END:')) {
      if (nested > 0) {
        nested -= 1;
        continue;
      }
      const event = toEvent(current);
      current = null;
      if (event) events.push(event);
      if (events.length >= MAX_EVENTS) break;
      continue;
    }
    if (nested > 0) continue;
    const match = /^([A-Za-z0-9-]+)((?:;[^=:;]+=(?:"[^"]*"|[^:;]*))*):(.*)$/.exec(line);
    if (match) current.set(match[1].toUpperCase(), { params: match[2], value: match[3] });
  }
  return events;
}

function toEvent(properties: ReadonlyMap<string, IcsProperty>): IcsEvent | null {
  const read = (name: string) => unescapeText(properties.get(name)?.value ?? '').trim();
  const start = properties.get('DTSTART');
  const moment = start ? parseIcsDate(start) : null;
  const uid = read('UID').slice(0, 200);
  const summary = decodeEntities(read('SUMMARY')).replace(/\s+/g, ' ').trim();
  if (!uid || !summary || !moment) return null;
  return {
    uid,
    summary,
    description: decodeEntities(read('DESCRIPTION'))
      .replace(/\t/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, 8000),
    categories: read('CATEGORIES').slice(0, 120),
    ...moment,
  };
}
