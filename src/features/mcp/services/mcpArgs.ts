import { addDaysToKey, isDateKey, isTimeValue } from '../../agenda/utils/agendaDates';
import type { Subject } from '../../subjects/types';

/**
 * Validación de los argumentos que manda el asistente (MCP). Llegan como JSON sin tipos: aquí se
 * comprueban y se convierten, y cualquier error se lanza con un mensaje que el asistente entiende.
 */
export type ToolArgs = Record<string, unknown>;

/** Minúsculas y sin tildes, para comparar «Cálculo» con «calculo». */
export const fold = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function optionalString(args: ToolArgs, key: string, maxLength = 20_000): string | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new Error(`«${key}» debe ser un texto.`);
  const trimmed = value.trim();
  if (trimmed.length > maxLength) throw new Error(`«${key}» es demasiado largo (máximo ${maxLength} caracteres).`);
  return trimmed;
}

export function requiredString(args: ToolArgs, key: string, maxLength?: number): string {
  const value = optionalString(args, key, maxLength);
  if (!value) throw new Error(`Falta «${key}».`);
  return value;
}

export function optionalInteger(args: ToolArgs, key: string, min: number, max: number): number | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`«${key}» debe ser un número entero entre ${min} y ${max}.`);
  }
  return value;
}

export function optionalBoolean(args: ToolArgs, key: string): boolean | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'boolean') throw new Error(`«${key}» debe ser true o false.`);
  return value;
}

export function optionalStringList(args: ToolArgs, key: string, maxItems: number, maxLength: number): string[] {
  const value = args[key];
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) throw new Error(`«${key}» debe ser una lista de textos.`);
  if (value.length > maxItems) throw new Error(`«${key}» admite como máximo ${maxItems} elementos.`);
  return (value as string[]).map((item) => item.trim()).filter(Boolean).map((item) => item.slice(0, maxLength));
}

/** Rechaza claves que la herramienta no conoce (un error de escritura del asistente no pasa en silencio). */
export function rejectUnknownKeys(args: ToolArgs, allowed: readonly string[]): void {
  const unknown = Object.keys(args).filter((key) => !allowed.includes(key));
  if (unknown.length) throw new Error(`Campos no admitidos: ${unknown.join(', ')}. Válidos: ${allowed.join(', ')}.`);
}

/** «hoy», «mañana», «pasado mañana», «ayer» o AAAA-MM-DD → clave de día local. */
export function resolveDay(input: string | undefined, todayKey: string): string {
  if (!input) return todayKey;
  const word = fold(input);
  if (word === 'hoy') return todayKey;
  if (word === 'manana') return addDaysToKey(todayKey, 1);
  if (word === 'pasado manana') return addDaysToKey(todayKey, 2);
  if (word === 'ayer') return addDaysToKey(todayKey, -1);
  if (isDateKey(input)) return input;
  throw new Error('La fecha debe ser «hoy», «mañana», «pasado mañana» o AAAA-MM-DD.');
}

/** "HH:mm" (24 h) válida o error. */
export function parseTime(input: string): string {
  if (!isTimeValue(input)) throw new Error('La hora debe tener el formato HH:mm (24 h), por ejemplo 08:30.');
  return input;
}

/** Materia en curso por nombre (o parte) o código. Si hay varias o ninguna, el error las nombra. */
export function resolveSubject(input: string, subjects: readonly Subject[]): Subject {
  const active = subjects.filter((subject) => !subject.isArchived);
  const query = fold(input);
  const byCode = active.filter((subject) => subject.code && fold(subject.code) === query);
  const byName = active.filter((subject) => fold(subject.name).includes(query));
  const exact = active.filter((subject) => fold(subject.name) === query);
  const matches = byCode.length ? byCode : exact.length ? exact : byName;
  if (matches.length === 1) return matches[0];
  const names = active.map((subject) => subject.name).join(', ') || 'ninguna';
  if (matches.length === 0) throw new Error(`No hay ninguna materia en curso que coincida con «${input}». Materias: ${names}.`);
  throw new Error(`«${input}» coincide con varias materias (${matches.map((s) => s.name).join(', ')}). Sé más específico.`);
}
