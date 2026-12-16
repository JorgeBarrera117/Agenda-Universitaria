import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  Check,
  Layers,
  Monitor,
  Moon,
  MousePointerClick,
  Palette,
  PanelBottom,
  Pipette,
  Plus,
  Sun,
  SunMoon,
  Wand2,
  X,
  Zap,
  CircleDot,
  Menu,
  RectangleHorizontal,
} from 'lucide-react';
import { M3ColorPickerModal, SegmentedControl, type SegmentedOption } from '../../../shared/components/form';
import {
  MATERIAL_COLOR_PALETTES,
  isValidCustomPalette,
  navBarInkFor,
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
  NavBarShape,
  PresetPalette,
  ThemeMode,
} from '../types';

const THEME_OPTIONS: SegmentedOption<ThemeMode>[] = [
  { value: 'light', label: 'Claro', icon: <Sun className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  { value: 'dark', label: 'Oscuro', icon: <Moon className="h-4 w-4 shrink-0" aria-hidden="true" /> },
  { value: 'system', label: 'Auto', icon: <Monitor className="h-4 w-4 shrink-0" aria-hidden="true" /> },
];

const PRESET_KEYS = Object.keys(MATERIAL_COLOR_PALETTES) as PresetPalette[];

interface ThemeModeSectionProps {
  value: ThemeMode;
  onChange: (theme: ThemeMode) => void;
}

/** Modo (Ajustes → Apariencia, siempre el primero): claro, oscuro o el del dispositivo. */
export const ThemeModeSection: React.FC<ThemeModeSectionProps> = ({ value, onChange }) => (
  <SettingsPaperBlock icon={<SunMoon />} title="Modo" subtitle="«Auto» sigue al modo claro u oscuro de tu dispositivo.">
    <SegmentedControl tone="tonal" value={value} onChange={onChange} options={THEME_OPTIONS} ariaLabel="Modo de luminosidad" />
  </SettingsPaperBlock>
);

interface ThemeColorSectionProps {
  settings: AppSettings;
  onPaletteChange: (palette: MaterialColorTheme) => void;
  /** Guarda y aplica la paleta creada a partir de un color propio. */
  onCustomPaletteApply: (palette: CustomPaletteSettings) => void;
}

/**
 * Paleta (ADR 021, decisión 53; Apariencia → Paleta y apartados): las paletas en una fila de círculos
 * que se desliza (el nombre de la elegida va en la etiqueta del título). El modo va aparte, primero en
 * Apariencia (ADR 040). El círculo «+», siempre primero, abre "Crea tu paleta" en su propio bloque.
 */
export const ThemeColorSection: React.FC<ThemeColorSectionProps> = ({
  settings,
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
        title="Paleta"
        subtitle="Los colores de fondo, tarjetas y botones de toda la app. Con «+» creas la tuya."
        aside={
          <span className="inline-flex min-w-0 max-w-[9rem] items-center gap-1.5 rounded-full bg-[var(--color-md-primary-container)] px-2.5 py-1 text-11px font-bold text-[var(--color-md-on-primary-container)] sm:max-w-none">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--color-md-primary)]" aria-hidden="true" />
            <span className="truncate">{paletteDisplayName(currentPalette)}</span>
          </span>
        }
      >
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
              className="hit-44 flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-on-surface)]/[0.08]"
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

/** Acabado de tarjetas (Apariencia → Tarjetas). */
export const CardFinishSection: React.FC<Omit<CardStyleSectionProps, 'onPerformanceModeChange'>> = ({ settings, onCardSurfaceChange }) => (
    <SettingsPaperBlock icon={<Layers />} title="Acabado de tarjetas" subtitle="Cómo se ven las tarjetas sobre tu papel tapiz.">
      <CardSurfacePicker value={settings.cardSurfaceStyle} onChange={onCardSurfaceChange} wallpaperStyle={settings.wallpaperStyle || 'campus'} />
      {isPerformanceModeOn(settings) && settings.cardSurfaceStyle === 'glass' && (
        <p className="text-xs text-[var(--color-md-on-surface-variant)]">
          Con el Modo Ultra Fluidez activo, el cristal se muestra sin transparencia para ahorrar batería.
        </p>
      )}
    </SettingsPaperBlock>
);

/** Modo Ultra Fluidez (al final de Apariencia): es de rendimiento, no de color. */
export const PerformanceModeSection: React.FC<Omit<CardStyleSectionProps, 'onCardSurfaceChange'>> = ({ settings, onPerformanceModeChange }) => (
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
);

/** Colores sugeridos para la barra de abajo: oscuros y claros, que combinan con el papel tapiz. */
const NAV_BAR_PRESETS: { color: string; name: string }[] = [
  { color: '#232326', name: 'Grafito' },
  { color: '#1F2A44', name: 'Azul tinta' },
  { color: '#5B1F2E', name: 'Vino' },
  { color: '#1E3B2F', name: 'Bosque' },
  { color: '#FFFFFF', name: 'Blanco' },
  { color: '#EDE3D1', name: 'Arena' },
  { color: '#DCD6F2', name: 'Lavanda' },
  { color: '#D3EDE2', name: 'Menta' },
];

interface NavBarColorSectionProps {
  /** Color propio guardado ('#RRGGBB'); sin valor, la barra toma el tono automático de la paleta. */
  value?: string;
  onChange: (color: string | undefined) => void;
  /** Textos para usarla también con la barra superior. */
  title?: string;
  subtitle?: string;
  ariaLabel?: string;
  pickerTitle?: string;
}

interface NavBarLayoutSectionProps {
  /** Forma de la barra: cápsula flotante o acoplada abajo. */
  shape: NavBarShape;
  onShapeChange: (shape: NavBarShape) => void;
  /** El botón de crear va dentro de la barra (true) o flota sobre el contenido (false). */
  actionInBar: boolean;
  onActionInBarChange: (inBar: boolean) => void;
}

const NAV_SHAPE_OPTIONS: SegmentedOption<NavBarShape>[] = [
  { icon: <RectangleHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'capsule', label: 'En cápsula' },
  { icon: <PanelBottom className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'docked', label: 'Acoplado abajo' },
];

const NAV_ACTION_OPTIONS: SegmentedOption<'floating' | 'inBar'>[] = [
  { icon: <CircleDot className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'floating', label: 'Flotante' },
  { icon: <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />, value: 'inBar', label: 'Dentro del menú' },
];

/**
 * Barra de abajo (ADR 021, decisión 64): «Paleta» (la de siempre) o un color propio, de los sugeridos o
 * de «Otro color». El texto y la píldora activa se eligen solos para que se lean sobre el color.
 */
/**
 * Menú inferior (Ajustes → Apariencia → Menú inferior): su forma y dónde va el botón de crear, cada
 * uno en su bloque (en pantallas anchas no hay menú abajo y el botón sigue flotando).
 */
export const NavBarLayoutSection: React.FC<NavBarLayoutSectionProps> = ({ shape, onShapeChange, actionInBar, onActionInBarChange }) => (
  <>
    <SettingsPaperBlock icon={<PanelBottom />} title="Forma del menú" subtitle="En cápsula flota con aire alrededor; acoplado va pegado al borde de abajo.">
      <SegmentedControl value={shape} onChange={onShapeChange} options={NAV_SHAPE_OPTIONS} ariaLabel="Forma del menú de abajo" />
    </SettingsPaperBlock>
    <SettingsPaperBlock icon={<MousePointerClick />} title="Botón de crear" subtitle="El botón de cada apartado para añadir algo nuevo.">
      <SegmentedControl
        value={actionInBar ? 'inBar' : 'floating'}
        onChange={(next) => onActionInBarChange(next === 'inBar')}
        options={NAV_ACTION_OPTIONS}
        ariaLabel="Lugar del botón de crear"
      />
    </SettingsPaperBlock>
  </>
);

export const NavBarColorSection: React.FC<NavBarColorSectionProps> = ({
  value,
  onChange,
  title = 'Color',
  subtitle = 'El mismo en claro y en oscuro. «Automático» usa un tono de tu paleta que resalta sobre el fondo.',
  ariaLabel = 'Color de la barra de abajo',
  pickerTitle = 'Color de la barra de abajo',
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const current = value?.toUpperCase();
  const isPreset = NAV_BAR_PRESETS.some((preset) => preset.color === current);
  // Orden del grupo: Paleta, los sugeridos y «Otro color» (que muestra el propio si no es sugerido)
  const optionCount = NAV_BAR_PRESETS.length + 2;
  const selectedIndex = !current ? 0 : isPreset ? NAV_BAR_PRESETS.findIndex((preset) => preset.color === current) + 1 : optionCount - 1;
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const currentName = !current ? 'Automático' : (NAV_BAR_PRESETS.find((preset) => preset.color === current)?.name ?? current);

  const selectIndex = (index: number) => {
    if (index === 0) onChange(undefined);
    else if (index <= NAV_BAR_PRESETS.length) onChange(NAV_BAR_PRESETS[index - 1].color);
    else setPickerOpen(true);
  };

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + optionCount) % optionCount;
    // Con las flechas solo se mueve el foco hasta «Otro color»: abrir el selector espera a Enter o Espacio
    if (next < optionCount - 1) selectIndex(next);
    buttonsRef.current[next]?.focus();
  };

  const swatchClass = (selected: boolean) =>
    `flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${
      selected
        ? 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--md-card-surface)]'
        : 'ring-1 ring-[var(--color-md-outline-variant)] hover:scale-105'
    }`;

  return (
    <SettingsPaperBlock
      icon={<Palette />}
      title={title}
      subtitle={subtitle}
      aside={
        <span className="inline-flex min-w-0 max-w-[8rem] items-center gap-1.5 rounded-full bg-[var(--color-md-primary-container)] px-2.5 py-1 text-11px font-bold text-[var(--color-md-on-primary-container)] sm:max-w-none">
          <span
            className="h-2 w-2 shrink-0 rounded-full ring-1 ring-[var(--color-md-outline-variant)]"
            style={{ backgroundColor: current ?? 'var(--md-card-surface)' }}
            aria-hidden="true"
          />
          <span className="truncate">{currentName}</span>
        </span>
      }
    >
      <div
        role="radiogroup"
        aria-label={ariaLabel}
        data-no-swipe="true"
        className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1.5 pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pr-1 sm:[mask-image:none]"
      >
        {/* Automático: un tono hondo de la paleta que resalta sobre el fondo (index.css, --bar-auto-*) */}
        <button
          ref={(el) => {
            buttonsRef.current[0] = el;
          }}
          type="button"
          role="radio"
          aria-checked={selectedIndex === 0}
          aria-label="Automático: un tono de tu paleta que resalta"
          title="Automático"
          tabIndex={selectedIndex === 0 ? 0 : -1}
          onClick={() => selectIndex(0)}
          onKeyDown={(e) => handleKeyDown(e, 0)}
          className={`${swatchClass(selectedIndex === 0)} bg-[var(--bar-auto-fill)] text-[var(--bar-auto-ink)]`}
        >
          {selectedIndex === 0 ? <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" /> : <Palette className="h-4 w-4" aria-hidden="true" />}
        </button>

        {NAV_BAR_PRESETS.map((preset, i) => {
          const index = i + 1;
          const selected = selectedIndex === index;
          return (
            <button
              key={preset.color}
              ref={(el) => {
                buttonsRef.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={preset.name}
              title={preset.name}
              tabIndex={selected ? 0 : -1}
              onClick={() => selectIndex(index)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={swatchClass(selected)}
              style={{ backgroundColor: preset.color, color: navBarInkFor(preset.color) }}
            >
              {selected && <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />}
            </button>
          );
        })}

        {/* Otro color: abre el selector; si el color guardado no es sugerido, se muestra aquí */}
        <button
          ref={(el) => {
            buttonsRef.current[optionCount - 1] = el;
          }}
          type="button"
          role="radio"
          aria-checked={selectedIndex === optionCount - 1}
          aria-label={current && !isPreset ? `Otro color: ${current}` : 'Otro color'}
          title="Otro color"
          tabIndex={selectedIndex === optionCount - 1 ? 0 : -1}
          onClick={() => setPickerOpen(true)}
          onKeyDown={(e) => handleKeyDown(e, optionCount - 1)}
          className={`${swatchClass(selectedIndex === optionCount - 1)} ${current && !isPreset ? '' : 'border-2 border-dashed border-[var(--color-md-outline)] text-[var(--color-md-on-surface-variant)]'}`}
          style={current && !isPreset ? { backgroundColor: current, color: navBarInkFor(current) } : undefined}
        >
          <Pipette className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <M3ColorPickerModal
        isOpen={pickerOpen}
        initialColor={current ?? '#232326'}
        onClose={() => setPickerOpen(false)}
        onApply={(color) => {
          onChange(color.toUpperCase());
          setPickerOpen(false);
        }}
        title={pickerTitle}
        showIconContrastHint={false}
      />
    </SettingsPaperBlock>
  );
};
