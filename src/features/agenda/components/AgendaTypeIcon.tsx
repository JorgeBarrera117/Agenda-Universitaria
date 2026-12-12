import React from 'react';
import { Bell, ClipboardList, MessageSquareText, PartyPopper, Presentation, SquareCheckBig, Sun } from 'lucide-react';
import type { AgendaEventType } from '../types';

/** Ícono de cada tipo de evento de la agenda. */
export const AgendaTypeIcon: React.FC<{ type: AgendaEventType; className?: string }> = ({ type, className = 'h-4 w-4' }) => {
  switch (type) {
    case 'task':
      return <SquareCheckBig className={className} aria-hidden="true" />;
    case 'exam':
      return <ClipboardList className={className} aria-hidden="true" />;
    case 'lesson':
      return <Presentation className={className} aria-hidden="true" />;
    case 'forum':
      return <MessageSquareText className={className} aria-hidden="true" />;
    case 'birthday':
      return <PartyPopper className={className} aria-hidden="true" />;
    case 'holiday':
      return <Sun className={className} aria-hidden="true" />;
    default:
      return <Bell className={className} aria-hidden="true" />;
  }
};
