import type { AgendaEventType } from '../../agenda/types';

export type AlertKind = 'class' | 'summary' | 'agenda';

/**
 * Un aviso que ya llegó (ADR 054). Se guarda con lo que decía en ese momento: si después cambia el
 * horario o se borra la actividad, el historial sigue contando lo que pasó.
 */
export interface AlertLogEntry {
  /** Una fila por clase y día, por resumen o por aviso de la agenda: volver a guardarlo no lo duplica. */
  id: string;
  kind: AlertKind;
  /** Cuándo llegó (ISO). */
  at: string;
  /** Día de la clase o del resumen, "YYYY-MM-DD". */
  dateKey?: string;
  title: string;
  body: string;
  subjectId?: string;
  subjectName?: string;
  /** Clase. */
  slotId?: string;
  startTime?: string;
  endTime?: string;
  place?: string;
  /** Actividad de la agenda. */
  eventId?: string;
  eventType?: AgendaEventType;
  eventTitle?: string;
  eventDate?: string;
  eventTime?: string;
  eventPlace?: string;
}
