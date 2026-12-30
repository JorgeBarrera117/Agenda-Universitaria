import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck,
  ChevronRight,
  Clock,
  Coffee,
  Play,
  RefreshCcw,
  Repeat,
  Square,
  Timer,
  Check,
} from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { sectionTones } from '../../../shared/services/notificationService';
import { notificationToneUrl, resolveNotificationTone, type StudySoundStage } from '../notificationTones';
import { ContextualToast, type ToastAction } from '../../../shared/components/ContextualToast';
import { NotificationTonePicker } from './NotificationTonePicker';
import type { AppSettings, NotificationSoundTone } from '../types';

export type ToneKey = 'notificationTone' | 'agendaTone' | 'studyStartTone' | 'studyBreakTone' | 'studyResumeTone' | 'studyLongResumeTone';

interface ToneSlot {
  key: ToneKey;
  /** Nombre corto (para «En Agenda» en el selector). */
  name: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  /** Momento de Estudio: sus tonos sugeridos se marcan y van primero. */
  stage?: StudySoundStage;
}

const SECTIONS: { title: string; slots: ToneSlot[] }[] = [
  {
    title: 'Avisos',
    slots: [
      { key: 'notificationTone', name: 'Horario', label: 'Horario', description: 'Antes y al iniciar cada clase, y el resumen del día', icon: <Clock className="h-5 w-5" /> },
      { key: 'agendaTone', name: 'Agenda', label: 'Agenda', description: 'Tareas, exámenes, recordatorios y repasos', icon: <CalendarCheck className="h-5 w-5" /> },
    ],
  },
  {
    title: 'Estudio',
    slots: [
      { key: 'studyStartTone', name: 'Inicio', label: 'Al empezar a estudiar', description: 'Cuando inicias una sesión de concentración', icon: <Timer className="h-5 w-5" />, stage: 'start' },
      { key: 'studyBreakTone', name: 'Fin de sesión', label: 'Al terminar la sesión', description: 'Cuando termina la sesión y toca descansar', icon: <Coffee className="h-5 w-5" />, stage: 'focusEnd' },
      { key: 'studyResumeTone', name: 'Fin de descanso', label: 'Fin de descanso corto', description: 'Cuando termina una pausa corta y vuelves a estudiar', icon: <Repeat className="h-5 w-5" />, stage: 'shortBreakEnd' },
      { key: 'studyLongResumeTone', name: 'Cierre de ciclo', label: 'Fin de descanso largo', description: 'Cierre de ciclo: termina el descanso largo y empieza otro ciclo', icon: <RefreshCcw className="h-5 w-5" />, stage: 'longBreakEnd' },
    ],
  },
];

const ALL_SLOTS = SECTIONS.flatMap((section) => section.slots);

interface SoundsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdate: (partial: Partial<AppSettings>) => void;
  /** Abierta desde Estudio: sus sonidos van primero. */
  studyFirst?: boolean;
  /** Abre directo la lista de tonos de esa sección (se cambia con otra `key`). */
  initialKey?: ToneKey;
}

/**
 * Sonidos de la app por sección, en una hoja: primero la lista (qué suena en cada caso, con ▶
 * para escucharlo) y al tocar una fila, el catálogo de tonos. Ninguna sección repite tono: si el
 * elegido ya lo usa otra, se intercambian, así cada aviso se reconoce por su sonido.
 */
export const SoundsSheet: React.FC<SoundsSheetProps> = ({ isOpen, onClose, settings, onUpdate, studyFirst = false, initialKey }) => {
  const [editing, setEditing] = useState<ToneSlot | null>(() => ALL_SLOTS.find((slot) => slot.key === initialKey) ?? null);
  const [notice, setNotice] = useState<{ id: number; text: string; action: ToastAction } | null>(null);
  const [playing, setPlaying] = useState<ToneKey | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tones = sectionTones(settings);
  const current: Record<ToneKey, NotificationSoundTone> = {
    notificationTone: tones.schedule,
    agendaTone: tones.agenda,
    studyStartTone: tones.studyStart,
    studyBreakTone: tones.studyBreak,
    studyResumeTone: tones.studyResume,
    studyLongResumeTone: tones.studyLongResume,
  };

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(null);
  };

  useEffect(
    () => () => {
      audioRef.current?.pause();
    },
    []
  );

  const preview = (key: ToneKey) => {
    const wasPlaying = playing === key;
    stop();
    if (wasPlaying) return;
    const file = resolveNotificationTone(current[key]).file;
    if (!file) return;
    const audio = new Audio(notificationToneUrl(file));
    audio.onended = () => setPlaying((p) => (p === key ? null : p));
    audioRef.current = audio;
    setPlaying(key);
    audio.play().catch(() => setPlaying(null));
  };

  const choose = (slot: ToneSlot, tone: NotificationSoundTone) => {
    const previous = current[slot.key];
    const owner = ALL_SLOTS.find((s) => s.key !== slot.key && current[s.key] === tone);
    // Sin repetidos: si otra sección tenía ese tono, se queda con el que esta tenía
    onUpdate(owner ? { [slot.key]: tone, [owner.key]: previous } : { [slot.key]: tone });
    if (!owner) return;
    // El intercambio cambia algo que no se está viendo: se dice y se puede deshacer
    setNotice((prev) => ({
      id: (prev?.id ?? 0) + 1,
      text: `${owner.label} ahora suena con «${resolveNotificationTone(previous).label}».`,
      action: { label: 'Deshacer', onClick: () => onUpdate({ [slot.key]: previous, [owner.key]: tone }) },
    }));
  };

  const usedBy = (slot: ToneSlot): Partial<Record<NotificationSoundTone, string>> => {
    const result: Partial<Record<NotificationSoundTone, string>> = {};
    for (const other of ALL_SLOTS) if (other.key !== slot.key) result[current[other.key]] = other.key.startsWith('study') ? `Estudio · ${other.name}` : other.name;
    return result;
  };

  const close = () => {
    stop();
    setEditing(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={close} title={editing ? `Sonido · ${editing.label}` : 'Sonidos'} maxWidth="lg">
      {editing ? (
        <div className="space-y-3">
          {/* Volver: botón tonal claro (el título del modal ya dice qué sonido se elige) */}
          <button
            type="button"
            onClick={() => {
              stop();
              setEditing(null);
            }}
            className="hit-44 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-md-secondary-container)] pl-3 pr-4 text-sm font-bold text-[var(--color-md-on-secondary-container)] transition-[filter,transform] duration-150 hover:brightness-95 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Todos los sonidos
          </button>
          <p className="text-13px text-[var(--color-md-on-surface-variant)]">
            {editing.description}. Al tocar un tono se elige y suena; si ya lo usa otra sección, se intercambian.
          </p>
          <NotificationTonePicker key={editing.key} value={current[editing.key]} onSelect={(tone) => choose(editing, tone)} usedBy={usedBy(editing)} stage={editing.stage} />
        </div>
      ) : (
        <div className="space-y-4">
          {!settings.notificationSound && (
            <div className="flex items-center gap-3 rounded-2xl bg-[var(--color-md-secondary-container)] py-2 pl-3.5 pr-2 text-[var(--color-md-on-secondary-container)]">
              <p className="min-w-0 flex-1 text-xs font-semibold">El sonido está apagado: los avisos llegan en silencio.</p>
              <button
                type="button"
                onClick={() => onUpdate({ notificationSound: true })}
                className="hit-44 inline-flex h-10 shrink-0 items-center rounded-full px-3.5 text-13px font-bold ring-1 ring-inset ring-current transition-transform duration-150 active:scale-95"
              >
                Activar
              </button>
            </div>
          )}
          {(studyFirst ? [...SECTIONS].reverse() : SECTIONS).map((section) => (
            <section key={section.title} className="space-y-1.5">
              <h3 className="px-1 text-xs font-bold uppercase tracking-wide text-[var(--color-md-on-surface-variant)]">{section.title}</h3>
              <ul className="space-y-1.5">
                {section.slots.map((slot) => {
                  const tone = resolveNotificationTone(current[slot.key]);
                  const isPlaying = playing === slot.key;
                  return (
                    <li key={slot.key} className="flex items-center gap-1 rounded-2xl bg-[var(--color-md-surface-container)] pr-1">
                      <button
                        type="button"
                        onClick={() => {
                          stop();
                          setEditing(slot);
                        }}
                        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-2xl py-2 pl-3 text-left transition-colors hover:bg-[var(--color-md-surface-container-high)]"
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]"
                          aria-hidden="true"
                        >
                          {slot.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-[var(--color-md-on-surface)]">{slot.label}</span>
                          <span className="block truncate text-xs text-[var(--color-md-on-surface-variant)]">
                            {tone.label} · {tone.badge}
                          </span>
                        </span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
                      </button>
                      {tone.file && (
                        <button
                          type="button"
                          onClick={() => preview(slot.key)}
                          aria-label={isPlaying ? `Detener ${tone.label}` : `Escuchar el sonido de ${slot.label}`}
                          aria-pressed={isPlaying}
                          className={`hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors ${
                            isPlaying
                              ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                              : 'text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]'
                          }`}
                        >
                          {isPlaying ? <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> : <Play className="h-4 w-4 fill-current" aria-hidden="true" />}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">Cada sección tiene su propio tono, así reconoces el aviso sin mirar la pantalla.</p>
        </div>
      )}
      <ModalActions>
        <button
          type="button"
          onClick={close}
          className="inline-flex items-center justify-center gap-1.5 hit-44 h-10 rounded-full bg-[var(--color-md-primary)] px-6 text-sm font-bold text-[var(--color-md-on-primary)] hover:bg-[var(--color-md-primary-hover)]"
        ><Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          Listo
        </button>
      </ModalActions>
      <ContextualToast key={notice?.id} message={notice?.text ?? null} action={notice?.action} variant="success" bottomOffset="composer" onClose={() => setNotice(null)} />
    </Modal>
  );
};
