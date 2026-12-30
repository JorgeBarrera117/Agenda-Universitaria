import React from 'react';
import { ChevronRight, GraduationCap, Edit2, Target } from 'lucide-react';
import type { AppSettings } from '../types';
import { StudentAvatar } from './StudentAvatar';
import { useSeason } from '../../../shared/seasons/useSeason';
import { backAccessory, topAccessory } from '../../../shared/avatar/accessories';
import { AvatarWithAccessories } from '../../../shared/avatar/AvatarWithAccessories';
import { echoSurface, useWallpaperEcho } from '../../../shared/wallpapers/useWallpaperEcho';
import { WallpaperEchoLayer } from '../../../shared/components/WallpaperEchoLayer';

interface StudentCredentialProps {
  settings: AppSettings;
  onEdit: () => void;
}

/**
 * Tarjeta "Mi perfil" en la portada de Ajustes. Antes era una credencial plegable que muchos no
 * reconocían como editable: ahora es una tarjeta tonal M3 con la foto (y un lápiz encima), el nombre
 * y una invitación clara; tocarla abre el perfil directamente.
 */
export const StudentCredential: React.FC<StudentCredentialProps> = ({ settings, onEdit }) => {
  const name = settings.studentName?.trim();
  const career = settings.careerName?.trim();
  const goal = settings.semesterGoal?.trim();
  const hasProfile = Boolean(name || career || settings.studentAvatarUrl);
  // Suave (ADR 021): la tarjeta del perfil repite el papel tapiz, como la tarjeta del día del Horario
  const echo = useWallpaperEcho();
  const top = topAccessory(settings.avatarAccessory, useSeason());
  const back = backAccessory(settings.avatarBackdrop);
  const surface = echoSurface(echo, 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] shadow-2xs');

  return (
    <section aria-label="Mi perfil">
      <button
        type="button"
        onClick={onEdit}
        style={surface.style}
        className={`group relative isolate flex w-full items-center gap-4 overflow-hidden rounded-3xl p-4 text-left transition-[transform,box-shadow] duration-150 ease-out hover:shadow-xs active:scale-[0.98] ${
          echo ? 'shadow-[var(--md-elevation-soft)] sm:p-5' : ''
        } ${surface.className}`}
      >
        <WallpaperEchoLayer echo={echo} />
        {/* Con adorno, la foto deja aire para que no se corte en el borde de la tarjeta */}
        <AvatarWithAccessories top={top} back={back} className={`${top ? 'mt-5' : ''} ${back ? 'mx-2' : ''}`}>
          <StudentAvatar
            avatarUrl={settings.studentAvatarUrl}
            name={name}
            className={`rounded-[40%] text-xl ring-2 ring-[var(--color-md-card-bg)] ${top || back ? 'h-14 w-14' : 'h-16 w-16'}`}
            fallback={
              <span className="flex h-full w-full items-center justify-center bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]">
                <GraduationCap className="h-7 w-7" />
              </span>
            }
          />
          {/* Lápiz sobre la foto: deja claro que se puede personalizar */}
          <span
            aria-hidden="true"
            className={`absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full shadow-xs ring-2 transition-transform duration-150 group-hover:scale-110 ${
              echo
                ? 'bg-[var(--color-md-card-bg)] text-[var(--color-md-primary)] ring-current/30'
                : 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] ring-[var(--color-md-primary-container)]'
            }`}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </span>
        </AvatarWithAccessories>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-black">{name || 'Personaliza tu perfil'}</span>
          <span className="block truncate text-xs font-medium opacity-90">
            {career || (hasProfile ? 'Añade tu carrera o facultad' : 'Agrega tu foto, nombre y carrera')}
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-11px font-bold ${
                echo ? 'bg-current/15' : 'bg-[var(--color-md-card-bg)]/70'
              }`}
            >
              {settings.semesterName || 'Ciclo académico'}
            </span>
            {goal && (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1 text-11px font-semibold opacity-90">
                <Target className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{goal}</span>
              </span>
            )}
          </span>
        </span>

        <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 opacity-70 transition-transform duration-150 group-hover:translate-x-0.5" />
      </button>
    </section>
  );
};
