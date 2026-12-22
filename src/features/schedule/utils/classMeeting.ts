import { isWebUrl } from '../../../shared/utils/openExternalUrl';
import type { ScheduleSlot } from '../types';
import { isSlotVirtual, meetingPlatform } from './slotModality';

export interface ClassMeeting {
  url: string;
  /** «Unirse a Zoom» o, si no se reconoce la plataforma, «Unirse a la clase». */
  label: string;
}

/** La reunión de una clase virtual con enlace web; null si es presencial o solo guarda un ID. */
export function classMeeting(slot: ScheduleSlot): ClassMeeting | null {
  const url = slot.virtualLink?.trim();
  if (!url || !isSlotVirtual(slot) || !isWebUrl(url)) return null;
  const platform = meetingPlatform(url);
  return { url, label: platform ? `Unirse a ${platform}` : 'Unirse a la clase' };
}
