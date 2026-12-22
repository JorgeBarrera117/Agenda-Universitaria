import type { AgendaEvent, AgendaEventType } from '../types/index.ts';

/**
 * Qué se puede dar por terminado en la agenda y con qué palabras (ADR 047). Un cumpleaños y un día
 * libre no se completan: solo pasan.
 */
interface CompletionWords {
  /** Estado en la tarjeta y en la ficha. */
  status: string;
  /** Cómo se dice en una frase: «Marcar como …». */
  as: string;
  /** Para el aviso: «Parcial 1 marcado como rendido.» */
  marked: string;
}

const COMPLETION_WORDS: Partial<Record<AgendaEventType, CompletionWords>> = {
  task: { status: 'Hecha', as: 'hecha', marked: 'marcada como hecha' },
  exam: { status: 'Rendido', as: 'rendido', marked: 'marcado como rendido' },
  lesson: { status: 'Hecha', as: 'hecha', marked: 'marcada como hecha' },
  forum: { status: 'Hecho', as: 'hecho', marked: 'marcado como hecho' },
  reminder: { status: 'Listo', as: 'listo', marked: 'marcado como listo' },
};

/** Las palabras del tipo, o `undefined` si ese tipo no se completa. */
export function completionWords(type: AgendaEventType): CompletionWords | undefined {
  return COMPLETION_WORDS[type];
}

export function isCompletable(type: AgendaEventType): boolean {
  return completionWords(type) !== undefined;
}

/**
 * Valor que se guarda en `done`: las tareas llevan siempre sí o no (como en las versiones anteriores);
 * lo demás solo lo lleva cuando está completado.
 */
export function storedDone(type: AgendaEventType, done: boolean | undefined): AgendaEvent['done'] {
  if (type === 'task') return Boolean(done);
  return isCompletable(type) && done ? true : undefined;
}

/**
 * ¿Se puede pasar a mañana con un toque? Lo pendiente que venció o es para hoy; lo que ya tiene fecha
 * por delante se cambia al editarlo, y a lo de cada año no se le mueve la fecha.
 */
export function canPostpone(event: AgendaEvent, todayKey: string): boolean {
  return isCompletable(event.type) && !event.done && !event.yearly && event.date <= todayKey;
}

/** Texto del botón de completar o de volver a dejarlo pendiente. */
export function completionActionLabel(type: AgendaEventType, done: boolean | undefined): string {
  return done ? 'Marcar como pendiente' : `Marcar como ${completionWords(type)?.as ?? 'hecha'}`;
}
