import React, { useLayoutEffect, useRef, useState } from 'react';
import { Check, Layers, Monitor, Moon, Palette, Plus, Sun, Wand2, X, Zap } from 'lucide-react';
import { SegmentedControl, type SegmentedOption } from '../../../shared/components/form';
import {
  MATERIAL_COLOR_PALETTES,
  isValidCustomPalette,
  paletteDisplayName,
  type ThemeTokenSet,
} from '../../../shared/utils/theme';
import { M3Switch, SettingsPaperBlock } from './SettingsPrimitives';
import { CustomPaletteCreator } from './CustomPaletteCreator';
import { CardSurfacePicker } from './CardSurfacePicker';
import { isPerformanceModeAuto, isPerformanceModeOn } from '../../../shared/utils/deviceProfile';
import type {
  AppSettings,
  CardSurfaceStyle,
  CustomPaletteSettings,
  MaterialColorTheme,
  PresetPalette,
  ThemeMode,
} from '../types';

const THEME_OPTIONS: SegmentedOption<ThemeMode>[] = [
  { value: 'light', label: 'Claro', icon: <Sun className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  { value: 'dark', label: 'Oscuro', icon: <Moon className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  { value: 'system', label: 'Auto', icon: <Monitor className="h-4 w-4 shrink-0" aria-hidden="true" /> },
];

const PRESET_KEYS = Object.keys(MATERIAL_COLOR_PALETTES) as PresetPalette[];

interface ThemeColorSectionProps {
  settings: AppSettings;
  onThemeChange: (theme: ThemeMode) => void;
  onPaletteChange: (palette: MaterialColorTheme) => void;
  /** Guarda y aplica la paleta creada a partir de un color propio. */
  onCustomPaletteApply: (palette: CustomPaletteSettings) => void;
}

/**
 * Color (ADR 021, decisión 53): un solo bloque de papel con el modo de luminosidad y las paletas en
 * una fila de círculos que se desliza (el nombre de la elegida va en la etiqueta del título). Antes eran
 * dos bloques y una cuadrícula de cinco filas que ocupaba media pantalla del teléfono. El círculo «+»,
 * siempre primero, abre "Crea tu paleta" en su propio bloque, debajo.
 */
export const ThemeColorSection: React.FC<ThemeColorSectionProps> = ({
  settings,
  onThemeChange,
  onPaletteChange,
  onCustomPaletteApply,
}) => {
  const paletteButtonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const paletteRowRef = useRef<HTMLDivElement>(null);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const currentPalette = settings.colorPalette || 'default';
  const customPalette = isValidCustomPalette(settings.customPalette) ? settings.customPalette : null;
  // "Tu paleta" aparece primero en cuanto existe
  const paletteKeys: MaterialColorTheme[] = customPalette ? ['custom', ...PRESET_KEYS] : PRESET_KEYS;
  const creatorSeed =
    customPalette?.seed ??
    (currentPalette !== 'custom' ? (MATERIAL_COLOR_PALETTES[currentPalette] ?? MATERIAL_COLOR_PALETTES.default).seed : '#00639B');
  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const activeSubtitle =
    currentPalette === 'custom'
      ? customPalette
        ? `Creada con ${customPalette.seed}`
        : ''
      : (MATERIAL_COLOR_PALETTES[currentPalette] ?? MATERIAL_COLOR_PALETTES.default).subtitle;

  const selectedIndex = paletteKeys.indexOf(currentPalette);

  // La paleta elegida se ve al abrir y al cambiar: se centra en la fila (solo en horizontal, sin mover la página)
  useLayoutEffect(() => {
    const row = paletteRowRef.current;
    const button = paletteButtonsRef.current[selectedIndex];
    if (!row || !button) return;
    const target = button.offsetLeft - (row.clientWidth - button.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [selectedIndex]);

  // Navegación con flechas dentro del grupo de paletas (radiogroup con tabindex itinerante)
  const handlePaletteKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + paletteKeys.length) % paletteKeys.length;
    onPaletteChange(paletteKeys[next]);
    paletteButtonsRef.current[next]?.focus();
  };

  return (
    <>
      <SettingsPaperBlock
        icon={<Palette />}
        title="Color"
        subtitle="Modo y paleta de toda la app. Con «+» creas la tuya."
        aside={
          <span className="inline-flex min-w-0 max-w-[9rem] items-center gap-1.5 rounded-full bg-[var(--color-md-primary-container)] px-2.5 py-1 text-11px font-bold text-[var(--color-md-on-primary-container)] sm:max-w-none">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-md-primary)]" aria-hidden="true" />
            <span className="truncate">{paletteDisplayName(currentPalette)}</span>
          </span>
        }
      >
        {/* Auto sigue al modo claro u oscuro del dispositivo */}
        <SegmentedControl tone="tonal" value={settings.theme} onChange={onThemeChange} options={THEME_OPTIONS} ariaLabel="Modo de luminosidad" />

        {/* Teléfono: fila deslizable, «+» fijo al inicio y un degradado que avisa que hay más. Desde tableta, todas a la vista */}
        <div className="-mx-1 flex items-center gap-2 sm:items-start">
          {/* «+»: crear o editar tu paleta */}
          <button
            type="button"
            onClick={() => setCreatorOpen((open) => !open)}
            aria-expanded={creatorOpen}
            aria-controls="custom-palette-creator"
            aria-label={customPalette ? 'Editar tu paleta' : 'Crea tu paleta'}
            title={customPalette ? 'Editar tu paleta' : 'Crea tu paleta'}
            className={`ml-1 flex h-11 w-11 shrink-0 items-center sm:mt-1.5 justify-center rounded-full border-2 border-dashed transition-all duration-150 ease-out active:scale-95 ${
              creatorOpen
                ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                : 'border-[var(--color-md-outline)] text-[var(--color-md-on-surface-variant)] hover:border-[var(--color-md-primary)] hover:text-[var(--color-md-primary)]'
            }`}
          >
            {creatorOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
          </button>
          <div
            ref={paletteRowRef}
            role="radiogroup"
            aria-label="Paletas de color del tema"
            data-no-swipe="true"
            className="flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 py-1.5 pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pr-1 sm:[mask-image:none]"
          >
            {paletteKeys.map((key, index) => {
              const palette =
                key === 'custom' && customPalette
                  ? { name: 'Tu paleta', light: customPalette.light, dark: customPalette.dark }
                  : MATERIAL_COLOR_PALETTES[key === 'custom' ? 'default' : key];
              const tokens: ThemeTokenSet = isDark ? palette.dark : palette.light;
              const isSelected = currentPalette === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    paletteButtonsRef.current[index] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={palette.name}
                  title={palette.name}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onPaletteChange(key)}
                  onKeyDown={(e) => handlePaletteKeyDown(e, index)}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${
                    isSelected
                      ? 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--md-card-surface)]'
                      : 'ring-1 ring-[var(--color-md-outline-variant)] hover:scale-105'
                  }`}
                  style={{ backgroundColor: tokens.primaryContainer }}
                >
                  {/* Núcleo primary de la propia paleta; la elegida lleva la marca */}
                  <span
                    aria-hidden="true"
                    className="flex h-1/2 w-1/2 items-center justify-center rounded-full"
                    style={{ backgroundColor: tokens.primary, color: tokens.onPrimary }}
                  >
                    {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activeSubtitle && (
          <p className="text-11px text-[var(--color-md-on-surface-variant)]" aria-live="polite">
            {activeSubtitle}
          </p>
        )}
      </SettingsPaperBlock>

      {/* "Crea tu paleta": su propio bloque, para que la vista previa y los colores tengan aire */}
      {creatorOpen && (
        <SettingsPaperBlock
          id="custom-palette-creator"
          className="m3-tab-enter-right"
          icon={<Wand2 />}
          title={customPalette ? 'Editar tu paleta' : 'Crea tu paleta'}
          subtitle="Toca cada color para cambiarlo; la vista previa se actualiza al momento."
          aside={
            <button
              type="button"
              onClick={() => setCreatorOpen(false)}
              aria-label="Cerrar el creador de paletas"
              title="Cerrar"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-on-surface)]/[0.08]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          }
        >
          <CustomPaletteCreator
            initialRecipe={
              // La receta guardada; las paletas de 1.7.10.54 (solo color) o una nueva parten del estilo equilibrado
              (customPalette?.recipe && /^#[0-9a-f]{6}$/i.test(customPalette.recipe.seed) ? customPalette.recipe : null) ?? {
                seed: creatorSeed,
                style: 'balanced',
                accent: null,
                backgroundTint: 'neutral',
                backgroundSource: 'primary',
                backgroundColor: null,
                exactColors: true,
                textColor: null,
              }
            }
            isActive={currentPalette === 'custom'}
            onApply={onCustomPaletteApply}
          />
        </SettingsPaperBlock>
      )}
    </>
  );
};

interface CardStyleSectionProps {
  settings: AppSettings;
  onCardSurfaceChange: (style: CardSurfaceStyle) => void;
  onPerformanceModeChange: (enabled: boolean) => void;
}

/** "Tarjetas y rendimiento": acabado de tarjetas y Modo Ultra Fluidez, cada uno en su bloque. */
export const CardStyleSection: React.FC<CardStyleSectionProps> = ({ settings, onCardSurfaceChange, onPerformanceModeChange }) => (
  <>
    <SettingsPaperBlock icon={<Layers />} title="Acabado de tarjetas" subtitle="Cómo se ven las tarjetas sobre tu papel tapiz.">
      <CardSurfacePicker value={settings.cardSurfaceStyle} onChange={onCardSurfaceChange} wallpaperStyle={settings.wallpaperStyle || 'campus'} />
      {isPerformanceModeOn(settings) && settings.cardSurfaceStyle === 'glass' && (
        <p className="text-xs text-[var(--color-md-on-surface-variant)]">
          Con el Modo Ultra Fluidez activo, el cristal se muestra sin transparencia para ahorrar batería.
        </p>
      )}
    </SettingsPaperBlock>

    <SettingsPaperBlock
      icon={<Zap />}
      title="Modo Ultra Fluidez (Bajo consumo)"
      subtitle={
        <>
          Desactiva desenfoques pesados y sombras para máxima velocidad y ahorro de batería.
          {isPerformanceModeAuto(settings) && (
            <span className="mt-1 block font-semibold text-[var(--color-md-primary)]">
              Activado automáticamente: este equipo tiene poca memoria. Puedes apagarlo si quieres.
            </span>
          )}
        </>
      }
      aside={<M3Switch checked={isPerformanceModeOn(settings)} onChange={onPerformanceModeChange} label="Modo Ultra Fluidez (Bajo consumo)" />}
    />
  </>
);
