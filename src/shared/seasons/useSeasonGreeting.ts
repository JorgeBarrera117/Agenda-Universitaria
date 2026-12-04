import { useEffect, useState } from 'react';
import { Flame, PartyPopper, TreePine, type LucideIcon } from 'lucide-react';
import { useSeason } from './useSeason';
import { seasonGreeting, type SeasonGreeting } from './seasonService';

const DISMISS_KEY = 'agenda_season_greeting_hidden_on';
/** Aviso entre todas las copias del saludo (una por cabecera): al cerrar una, se cierran todas. */
const HIDDEN_EVENT = 'agenda-season-greeting-hidden';

function todayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function isHiddenToday(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === todayKey();
  } catch {
    return false;
  }
}

export interface SeasonGreetingState {
  greeting: SeasonGreeting;
  Icon: LucideIcon;
  hideForToday: () => void;
}

/**
 * El saludo de temporada con su cuenta atrás, o null si no hay temporada o se ocultó hoy.
 * Cerrarlo lo oculta solo por hoy: al día siguiente vuelve con la cuenta actualizada.
 */
export function useSeasonGreeting(): SeasonGreetingState | null {
  const season = useSeason();
  const [hidden, setHidden] = useState(isHiddenToday);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    // Las vistas pueden quedar montadas varios días: la cuenta atrás se actualiza cada hora
    const timer = window.setInterval(() => {
      setNow(new Date());
      setHidden(isHiddenToday());
    }, 60 * 60_000);
    const onHidden = () => setHidden(true);
    window.addEventListener(HIDDEN_EVENT, onHidden);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(HIDDEN_EVENT, onHidden);
    };
  }, []);

  if (!season || hidden) return null;

  const hideForToday = () => {
    try {
      localStorage.setItem(DISMISS_KEY, todayKey());
    } catch {
      // Sin almacenamiento solo se oculta hasta recargar
    }
    window.dispatchEvent(new Event(HIDDEN_EVENT));
  };

  return {
    greeting: seasonGreeting(season, now),
    // 31 de diciembre: la fogata del año viejo; en enero, la fiesta; en Navidad, el árbol
    Icon: season === 'christmas' ? TreePine : now.getMonth() === 11 ? Flame : PartyPopper,
    hideForToday,
  };
}
