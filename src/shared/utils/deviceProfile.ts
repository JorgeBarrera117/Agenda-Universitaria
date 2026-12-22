import type { AppSettings } from '../../features/settings/types';

interface NavigatorWithMemory extends Navigator {
  /** GB de RAM aproximados (0.25, 0.5, 1, 2, 4, 8…), redondeados hacia abajo. Solo Chromium. */
  deviceMemory?: number;
}

export interface DeviceHardware {
  /** GB aproximados, o undefined si el navegador no lo informa (Firefox, Safari). */
  memory?: number;
  /** Hilos del procesador, o undefined si no se sabe. */
  threads?: number;
  /** Computadora (ratón o panel táctil como puntero principal) y no teléfono o tableta. */
  computer: boolean;
}

/**
 * ¿Es un equipo modesto? Lo que falta por saber no cuenta en contra.
 * - Teléfono: 3 GB se informan como 2, así que "2 o menos" agrupa los de 3 GB o menos (gama de
 *   entrada, Helio y similares). Casi todos tienen 8 núcleos: el procesador no dice nada.
 * - Computadora: 4 GB o menos (Windows ya ocupa casi todo), un procesador de 2 hilos, o uno de 4
 *   hilos con 8 GB o menos (portátiles de entrada o de hace años).
 */
export function isModestHardware({ memory, threads, computer }: DeviceHardware): boolean {
  const memoryUpTo = (gb: number) => memory !== undefined && memory > 0 && memory <= gb;
  if (!computer) return memoryUpTo(2);
  const threadsUpTo = (count: number) => threads !== undefined && threads > 0 && threads <= count;
  return memoryUpTo(4) || threadsUpTo(2) || (threadsUpTo(4) && memoryUpTo(8));
}

/** ¿La app corre en una computadora? */
export function isComputer(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false);
}

let lowEnd: boolean | undefined;

/** ¿Este equipo es modesto? No cambia mientras la app está abierta: se calcula una vez. */
export function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  lowEnd ??= isModestHardware({
    memory: (navigator as NavigatorWithMemory).deviceMemory,
    threads: navigator.hardwareConcurrency,
    computer: isComputer(),
  });
  return lowEnd;
}

/**
 * Modo Ultra Fluidez efectivo: el que eligió el estudiante o, si nunca lo tocó, activado de
 * fábrica en los equipos modestos.
 */
export function isPerformanceModeOn(settings: Pick<AppSettings, 'performanceMode' | 'performanceModeChosen'>): boolean {
  if (settings.performanceModeChosen) return settings.performanceMode;
  return settings.performanceMode || isLowEndDevice();
}

/** ¿Está activo solo porque el equipo es modesto (no porque el estudiante lo eligiera)? */
export function isPerformanceModeAuto(settings: Pick<AppSettings, 'performanceMode' | 'performanceModeChosen'>): boolean {
  return !settings.performanceModeChosen && !settings.performanceMode && isLowEndDevice();
}
