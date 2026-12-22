import React from 'react';
import { Check, Paintbrush, SwatchBook } from 'lucide-react';
import { MATERIAL_COLOR_PALETTES, paletteDisplayName, paletteLightTokens } from '../../../shared/utils/theme';
import { AREA_KEYS, AREA_TONE_SETS, DEFAULT_AREA_TONES, PALETTE_AREA_TONES, paletteDeepTone, type AreaToneSet, type PresetAreaToneSet } from '../../../shared/utils/areaTones';
import { COLOR_PROFILES, activeColorProfile, type ColorProfile } from '../colorProfiles';
import { SettingsPaperBlock } from './SettingsPrimitives';
import type { AppSettings } from '../types';

interface ColorProfileSectionProps {
  settings: AppSettings;
  /** Se ve en oscuro: la muestra de cada perfil usa los tonos de su paleta en oscuro. */
  isDark: boolean;
  onProfileChange: (profile: ColorProfile) => void;
}

const TONE_KEYS = Object.keys(AREA_TONE_SETS) as PresetAreaToneSet[];

/** Una tira de puntos de color: los siete tonos de un juego, o el orden de la paleta. */
const ToneDots: React.FC<{ colors: string[]; size?: 'sm' | 'md' }> = ({ colors, size = 'sm' }) => (
  <span className="flex items-center gap-1" aria-hidden="true">
    {colors.map((color, index) => (
      <span
        key={index}
        className={`shrink-0 rounded-full ${size === 'md' ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'}`}
        style={{ backgroundColor: color }}
      />
    ))}
  </span>
);

const toneColors = (set: PresetAreaToneSet) => AREA_KEYS.map((key) => AREA_TONE_SETS[set].colors[key]);

/**
 * Miniatura de un perfil: el fondo de su paleta, la barra de arriba, una cabecera del color profundo
 * de un apartado con su tarjeta debajo y la cápsula del menú de abajo.
 */
const ProfilePreview: React.FC<{ profile: ColorProfile; isDark: boolean }> = ({ profile, isDark }) => {
  const palette = MATERIAL_COLOR_PALETTES[profile.palette as keyof typeof MATERIAL_COLOR_PALETTES] ?? MATERIAL_COLOR_PALETTES.default;
  const tokens = isDark ? palette.dark : palette.light;
  const tones = AREA_TONE_SETS[profile.areaTones].colors;
  // Sin color propio, las barras toman un tono hondo de la paleta (aquí, su color principal)
  const barAuto = `color-mix(in srgb, ${tokens.primary} 88%, #000000)`;
  return (
    <span className="relative block h-[4.5rem] overflow-hidden rounded-xl" style={{ backgroundColor: tokens.surface }} aria-hidden="true">
      <span className="absolute inset-x-1.5 top-1.5 h-2 rounded-full" style={{ backgroundColor: profile.topBarColor ?? barAuto }} />
      <span className="absolute inset-x-1.5 top-[1.1rem] h-5 rounded-lg" style={{ backgroundColor: tones.subjects }}>
        <span className="absolute left-1.5 top-1.5 h-1 w-2/5 rounded-full bg-[#F6F2EA]" />
        <span className="absolute left-1.5 top-3 h-1 w-3/5 rounded-full bg-[#F6F2EA]/70" />
      </span>
      <span className="absolute inset-x-1.5 top-[2.6rem] flex h-3.5 items-center gap-1 rounded-md px-1" style={{ backgroundColor: tokens.cardBg }}>
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tones.notes }} />
        <span className="h-1 w-3/5 rounded-full" style={{ backgroundColor: tokens.onSurfaceVariant, opacity: 0.5 }} />
      </span>
      <span className="absolute bottom-1 left-1/2 h-2 w-1/2 -translate-x-1/2 rounded-full" style={{ backgroundColor: profile.navBarColor ?? barAuto }} />
    </span>
  );
};

/**
 * Perfil de colores (Ajustes → Apariencia, después del modo): Elegante, Vivo, Tierra o Grafito, en una
 * fila de miniaturas. Cada uno fija de una vez la paleta, los tonos de los apartados y el color de los
 * menús; el subtítulo cuenta qué es el elegido. Si algo ya no coincide, queda «Personalizado».
 */
export const ColorProfileSection: React.FC<ColorProfileSectionProps> = ({ settings, isDark, onProfileChange }) => {
  const active = activeColorProfile(settings);

  return (
    <SettingsPaperBlock
        icon={<SwatchBook />}
        title="Perfil de colores"
        subtitle={
          active
            ? `${active.description} Cambia paleta, apartados y menús; el papel tapiz no se toca.`
            : 'Cambiaste parte de los colores. Elige un perfil para volver a uno completo; el papel tapiz no se toca.'
        }
        aside={
          <span className="rounded-full bg-[var(--color-md-primary-container)] px-2.5 py-1 text-11px font-bold text-[var(--color-md-on-primary-container)]">
            {active?.name ?? 'Personalizado'}
          </span>
        }
      >
        <div role="radiogroup" aria-label="Perfil de colores" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {COLOR_PROFILES.map((profile) => {
            const selected = active?.id === profile.id;
            return (
              <button
                key={profile.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onProfileChange(profile)}
                aria-label={`${profile.name}: ${profile.description}`}
                className={`group flex flex-col gap-1.5 rounded-2xl p-1 pb-1.5 text-left transition-all duration-150 ease-out active:scale-[0.98] ${
                  selected
                    ? 'bg-[var(--color-md-primary-container)] ring-2 ring-[var(--color-md-primary)]'
                    : 'bg-[var(--color-md-on-surface)]/[0.04] ring-1 ring-[var(--color-md-outline-variant)] hover:bg-[var(--color-md-on-surface)]/[0.07]'
                }`}
              >
                <ProfilePreview profile={profile} isDark={isDark} />
                <span className="flex items-center gap-1 px-1">
                  <span
                    className={`min-w-0 flex-1 truncate text-xs font-bold ${
                      selected ? 'text-[var(--color-md-on-primary-container)]' : 'text-[var(--color-md-on-surface)]'
                    }`}
                  >
                    {profile.name}
                  </span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 stroke-[3] text-[var(--color-md-on-primary-container)]" aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>
    </SettingsPaperBlock>
  );
};

interface AreaTonesSectionProps {
  settings: AppSettings;
  onAreaTonesChange: (tones: AreaToneSet) => void;
}

/** Colores de los apartados (Apariencia → Paleta y apartados): el juego de tonos, aparte del perfil. */
export const AreaTonesSection: React.FC<AreaTonesSectionProps> = ({ settings, onAreaTonesChange }) => {
  const tones = settings.areaTones ?? DEFAULT_AREA_TONES;
  const fromPalette = tones === PALETTE_AREA_TONES;
  const palette = settings.colorPalette || 'default';
  const light = paletteLightTokens(palette, settings.customPalette);
  const paletteName = paletteDisplayName(palette);
  return (
      <SettingsPaperBlock
        icon={<Paintbrush />}
        title="Colores de los apartados"
        subtitle="Las cabeceras y los botones de crear de Horario, Agenda, Materias, Docentes, Apuntes, Archivos y Estudio."
      >
        <div role="radiogroup" aria-label="Colores de los apartados" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {/* De la paleta (ADR 041): todos los apartados con el color principal de la paleta */}
          <button
            type="button"
            role="radio"
            aria-checked={fromPalette}
            onClick={() => onAreaTonesChange(PALETTE_AREA_TONES)}
            className={`col-span-2 flex min-h-14 flex-col items-start justify-center gap-1.5 rounded-2xl px-3 py-2 text-left transition-all duration-150 ease-out active:scale-[0.98] sm:col-span-4 ${
              fromPalette
                ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] ring-2 ring-[var(--color-md-primary)]'
                : 'bg-[var(--color-md-on-surface)]/[0.04] text-[var(--color-md-on-surface)] ring-1 ring-[var(--color-md-outline-variant)] hover:bg-[var(--color-md-on-surface)]/[0.07]'
            }`}
          >
            <span className="flex w-full items-center gap-1">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-13px font-bold">De la paleta</span>
                <span className="truncate text-xs opacity-80">Todos con el color de {paletteName}</span>
              </span>
              {fromPalette && <Check className="h-3.5 w-3.5 shrink-0 stroke-[3]" aria-hidden="true" />}
            </span>
            {/* Su orden: el principal hondo, el principal y sus contenedores */}
            <ToneDots colors={[paletteDeepTone(light.primary), light.primary, light.primaryContainer, light.secondaryContainer]} size="md" />
          </button>
          {TONE_KEYS.map((key) => {
            const selected = tones === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onAreaTonesChange(key)}
                className={`flex min-h-14 flex-col items-start justify-center gap-1.5 rounded-2xl px-3 py-2 text-left transition-all duration-150 ease-out active:scale-[0.98] ${
                  selected
                    ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] ring-2 ring-[var(--color-md-primary)]'
                    : 'bg-[var(--color-md-on-surface)]/[0.04] text-[var(--color-md-on-surface)] ring-1 ring-[var(--color-md-outline-variant)] hover:bg-[var(--color-md-on-surface)]/[0.07]'
                }`}
              >
                <span className="flex w-full items-center gap-1 text-13px font-bold">
                  <span className="flex-1">{AREA_TONE_SETS[key].name}</span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 stroke-[3]" aria-hidden="true" />}
                </span>
                <ToneDots colors={toneColors(key)} size="md" />
              </button>
            );
          })}
        </div>
      </SettingsPaperBlock>
  );
};
