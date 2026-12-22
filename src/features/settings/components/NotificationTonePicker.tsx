import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlarmClock,
  Gem,
  Backpack,
  BellRing,
  Bubbles,
  Castle,
  Check,
  Church,
  Clock4,
  Droplet,
  Droplets,
  Drum,
  Flower2,
  GraduationCap,
  Landmark,
  Music,
  Music4,
  Piano,
  Play,
  Radar,
  School,
  Smartphone,
  Square,
  Sun,
  TrainFront,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import {
  NOTIFICATION_TONE_GROUPS,
  NOTIFICATION_TONES,
  notificationToneUrl,
  resolveNotificationTone,
  type NotificationToneInfo,
  type StudySoundStage,
} from '../notificationTones';
import type { NotificationSoundTone } from '../types';
import { optionCardClass } from '../../../shared/styles/surfaces';

/** Ícono característico de cada tono (Record: un tono nuevo sin ícono no compila). */
const TONE_ICONS: Record<NotificationSoundTone, LucideIcon> = {
  study_digital_pulse: Activity,
  study_zen_bowl: Flower2,
  study_warm_marimba: Drum,
  study_crystal_chime: Gem,
  study_soft_alarm: AlarmClock,
  chime_school_jp: School,
  chime_big_ben: Clock4,
  chime_lycee_fr: Backpack,
  bell_retro_school: BellRing,
  chime_shinjuku_station: TrainFront,
  carillon_oxford: GraduationCap,
  bell_campus: Landmark,
  bell_harvard_chapel: Church,
  carillon_sorbonne: Castle,
  bell_berkeley_campanile: Sun,
  bowl_tibetan_zen: Flower2,
  tone_water_tuning_fork: Droplets,
  windchime_furin: Wind,
  sonar_study_ping: Radar,
  zen_drop: Droplet,
  kalimba_study_arpeggio: Music,
  harp_glissando_short: Music4,
  marimba_gentle: Drum,
  synth_warm_chord: Piano,
  pop_glass_organic: Bubbles,
  default: Smartphone,
};

const TAG_CLASS = 'rounded-full bg-current/10 px-2 py-px text-xs font-semibold';

interface NotificationTonePickerProps {
  value: NotificationSoundTone;
  onSelect: (tone: NotificationSoundTone) => void;
  /** Tonos que ya usa otra sección (se muestra «En …»; elegirlo los intercambia). */
  usedBy?: Partial<Record<NotificationSoundTone, string>>;
  /** Momento de Estudio que se está eligiendo; sin él, es un aviso de Horario o Agenda. */
  stage?: StudySoundStage;
}

/**
 * Catálogo de tonos M3 agrupado por familia. Cada tarjeta es una opción (role="radio") que al
 * elegirse suena, con un botón hermano para solo escucharla; solo suena un tono a la vez y el audio se detiene al
 * desmontar la sección. La descripción solo se muestra en el tono elegido para mantener la lista corta.
 */
export const NotificationTonePicker: React.FC<NotificationTonePickerProps> = ({ value, onSelect, usedBy, stage }) => {
  const selected = resolveNotificationTone(value).id;
  const [playing, setPlaying] = useState<NotificationSoundTone | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.onended = null;
      audio.pause();
      audio.currentTime = 0;
      audioRef.current = null;
    }
    setPlaying(null);
  };

  const togglePreview = (tone: NotificationSoundTone, file: string) => {
    const wasPlaying = playing === tone;
    stopPreview();
    if (!wasPlaying) play(tone, file);
  };

  const play = (tone: NotificationSoundTone, file: string) => {
    const audio = new Audio(notificationToneUrl(file));
    audio.onended = () => {
      if (audioRef.current === audio) {
        audioRef.current = null;
        setPlaying(null);
      }
    };
    audioRef.current = audio;
    setPlaying(tone);
    audio.play().catch(() => {
      if (audioRef.current === audio) {
        audioRef.current = null;
        setPlaying(null);
      }
    });
  };

  // Al salir de la subvista (o desactivar el sonido) se corta la preescucha en curso
  useEffect(
    () => () => {
      const audio = audioRef.current;
      if (audio) {
        audio.onended = null;
        audio.pause();
        audio.currentTime = 0;
        audioRef.current = null;
      }
    },
    []
  );

  // Elegir también lo hace sonar, como en los tonos del teléfono: se oye lo que se eligió
  const select = (tone: NotificationToneInfo) => {
    stopPreview();
    if (tone.file) play(tone.id, tone.file);
    if (tone.id !== selected) onSelect(tone.id);
  };

  // Son 26 tonos: la lista se abre en el que está puesto
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current?.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: 'center' });
  }, []);

  // Lo que se busca, primero: para Estudio, sus tonos; para un aviso, los timbres y campanas
  const groups = stage ? NOTIFICATION_TONE_GROUPS : [...NOTIFICATION_TONE_GROUPS.filter((g) => g.id !== 'study'), ...NOTIFICATION_TONE_GROUPS.filter((g) => g.id === 'study')];

  const renderTone = (tone: NotificationToneInfo) => {
    const isSelected = tone.id === selected;
    const isPlaying = playing === tone.id;
    const ToneIcon = TONE_ICONS[tone.id];
    const suggested = stage !== undefined && tone.suggestedFor === stage;
    const usedLabel = !isSelected ? usedBy?.[tone.id] : undefined;
    return (
      <div
        key={tone.id}
        className={`flex items-center gap-1 pr-2 ${optionCardClass(isSelected)}`}
      >
        {/* Toda la parte izquierda elige el tono */}
        <button
          type="button"
          role="radio"
          aria-checked={isSelected}
          aria-label={`${tone.label}, ${tone.badge}${suggested ? ', sugerido' : ''}${usedLabel ? `, ahora en ${usedLabel}` : ''}`}
          onClick={() => select(tone)}
          className="flex min-h-[60px] min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-2xl py-2 pl-3.5 text-left"
        >
          {isSelected ? <Check className="h-5 w-5 shrink-0" aria-hidden="true" /> : <ToneIcon className="h-5 w-5 shrink-0 opacity-75" aria-hidden="true" />}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold leading-snug">{tone.label}</span>
            {/* Al elegirlo, qué se oye; en los demás, de dónde viene */}
            <span className="block text-xs leading-snug opacity-80">{isSelected ? tone.description : tone.badge}</span>
            {(suggested || usedLabel) && (
              <span className="mt-1 flex flex-wrap gap-1">
                {suggested && <span className={TAG_CLASS}>Sugerido</span>}
                {usedLabel && <span className={TAG_CLASS}>En {usedLabel}</span>}
              </span>
            )}
          </span>
        </button>

        {/* Escuchar: botón tonal aparte (no elige el tono) */}
        {tone.file ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePreview(tone.id, tone.file as string);
            }}
            aria-label={isPlaying ? `Detener ${tone.label}` : `Escuchar ${tone.label}`}
            aria-pressed={isPlaying}
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-[background-color,color,transform] duration-150 ease-out active:scale-95 ${
              isPlaying
                ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-xs'
                : 'bg-[var(--color-md-primary)]/10 text-[var(--color-md-primary)] hover:bg-[var(--color-md-primary)]/20'
            }`}
          >
            {/* Mientras suena, un anillo que late */}
            {isPlaying && <span className="absolute inset-0 motion-safe:animate-ping rounded-full bg-[var(--color-md-primary)]/35" aria-hidden="true" />}
            {isPlaying ? (
              <Square className="relative h-4 w-4 fill-current" aria-hidden="true" />
            ) : (
              <Play className="relative ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
            )}
          </button>
        ) : (
          // El tono del sistema no se puede reproducir desde la app
          <span className="w-11 shrink-0 text-center text-xs font-semibold leading-tight text-[var(--color-md-on-surface-variant)]">
            Del sistema
          </span>
        )}
      </div>
    );
  };

  return (
    <div ref={listRef} role="radiogroup" aria-label="Tono de notificación" className="space-y-3">
      {groups.map((group) => {
        const tones = NOTIFICATION_TONES.filter((t) => t.group === group.id);
        if (tones.length === 0) return null;
        return (
          <div key={group.id} className="space-y-1.5">
            <p className="px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">{group.label}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{tones.map(renderTone)}</div>
          </div>
        );
      })}
    </div>
  );
};
