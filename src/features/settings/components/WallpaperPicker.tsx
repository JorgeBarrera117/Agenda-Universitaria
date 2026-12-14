import React, { useMemo, useState } from 'react';
import { Check, ChevronDown, ImageIcon, Loader2, Palette, Pipette, Trash2 } from 'lucide-react';
import { M3ColorPickerModal } from '../../../shared/components/form';
import { navBarInkFor } from '../../../shared/utils/theme';
import type { WallpaperStyle } from '../types';
import {
  WALLPAPER_CATEGORIES,
  WALLPAPER_PATTERNS,
  getPatternMask,
  isPatternWallpaper,
  patternMaskSize,
  type PatternWallpaperId,
  type WallpaperCategory,
} from '../../../shared/wallpapers/wallpaperPatterns';

type CategoryId = WallpaperCategory | 'personal';

interface WallpaperPickerProps {
  value: WallpaperStyle;
  onChange: (style: WallpaperStyle) => void;
  /** Miniatura de la foto propia, si hay una guardada. */
  customPreview: string | null;
  /** Abre el selector de archivos para subir una foto. */
  onRequestUpload: () => void;
  /** Borra la foto propia. */
  onRemovePhoto: () => void;
  /** Crea la paleta de la app con los colores de la foto. */
  onUsePhotoColors: () => void;
  photoColorsBusy: boolean;
  /** Color del fondo liso ('#RRGGBB'); sin valor, el del tema. */
  solidColor?: string;
  /** Pone el fondo liso con ese color (undefined: el del tema). */
  onSolidColorChange: (color: string | undefined) => void;
}

/** Colores sugeridos para el fondo liso: claros para el modo claro y oscuros para el oscuro. */
const SOLID_PRESETS: { color: string; name: string }[] = [
  { color: '#F3ECE2', name: 'Arena' },
  { color: '#E6DFF0', name: 'Lavanda' },
  { color: '#DCE7D8', name: 'Salvia' },
  { color: '#DCE8F2', name: 'Cielo' },
  { color: '#F5DFDC', name: 'Rosa' },
  { color: '#FFF3CC', name: 'Vainilla' },
  { color: '#26232B', name: 'Carbón' },
  { color: '#1E2A3A', name: 'Noche' },
];

const validSolid = (color: string | undefined) => (color && /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : undefined);

function categoryOf(style: WallpaperStyle): CategoryId {
  return isPatternWallpaper(style) ? WALLPAPER_PATTERNS[style].category : 'personal';
}

const PATTERN_IDS = Object.keys(WALLPAPER_PATTERNS) as PatternWallpaperId[];

/**
 * Galería de papeles tapiz agrupada por categorías (chips de filtro M3).
 * - Plegada por defecto (ADR 021, decisión 54): una fila con la miniatura y el nombre del fondo actual y
 *   «Cambiar». Así el papel tapiz sigue a la vista sin quitarle el protagonismo a las opciones de toda la app.
 * - Se abre en la categoría del fondo actual.
 * - Cada miniatura muestra el patrón real con el color del tema.
 * - El nombre del fondo elegido se ve siempre, aunque esté en otra categoría.
 */
export const WallpaperPicker: React.FC<WallpaperPickerProps> = ({
  value,
  onChange,
  customPreview,
  onRequestUpload,
  onRemovePhoto,
  onUsePhotoColors,
  photoColorsBusy,
  solidColor,
  onSolidColorChange,
}) => {
  const [category, setCategory] = useState<CategoryId>(() => categoryOf(value));
  const [open, setOpen] = useState(false);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const solid = validSolid(solidColor);

  const items = useMemo(
    () => (category === 'personal' ? [] : PATTERN_IDS.filter((id) => WALLPAPER_PATTERNS[id].category === category)),
    [category]
  );

  const currentLabel = isPatternWallpaper(value)
    ? WALLPAPER_PATTERNS[value].label
    : value === 'custom'
      ? 'Mi foto'
      : solid
        ? `Color liso · ${SOLID_PRESETS.find((preset) => preset.color === solid)?.name ?? 'tu color'}`
        : 'Color liso · del tema';

  return (
    <div className="space-y-3">
      {/* El fondo actual y el botón que abre la galería */}
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="relative flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--color-md-outline-variant)]/60 bg-[var(--color-md-surface)]"
        >
          {isPatternWallpaper(value) ? (
            <PatternThumb id={value} />
          ) : value === 'custom' && customPreview ? (
            <img src={customPreview} alt="" className="h-full w-full object-cover" />
          ) : (
            <SolidThumb color={solid} />
          )}
        </span>
        <span className="min-w-0 flex-1" aria-live="polite">
          <span className="block text-xs text-[var(--color-md-on-surface-variant)]">Fondo actual</span>
          <strong className="block truncate text-sm text-[var(--color-md-on-surface)]">{currentLabel}</strong>
        </span>
        <button
          type="button"
          onClick={() => {
            // Al abrir, la galería muestra la categoría del fondo que tienes puesto
            if (!open) setCategory(categoryOf(value));
            setOpen((o) => !o);
          }}
          aria-expanded={open}
          aria-controls="wallpaper-gallery"
          className="hit-44 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-md-on-surface)]/[0.06] px-4 text-sm font-bold text-[var(--color-md-on-surface)] transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--color-md-on-surface)]/[0.1] active:scale-[0.98]"
        >
          {open ? 'Listo' : 'Cambiar'}
          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {open && (
        <div id="wallpaper-gallery" className="space-y-3">
        {/* Categorías: chips de filtro con desplazamiento horizontal en pantallas estrechas */}
        {/* Degradado en el borde derecho: indica que hay más categorías al deslizar */}
        <div
          role="tablist"
          aria-label="Categorías de papel tapiz"
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none]"
        >
          {WALLPAPER_CATEGORIES.map((cat) => {
            const selected = category === cat.id;
            const containsCurrent = categoryOf(value) === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setCategory(cat.id)}
                // Con Suave (ADR 021): píldoras como el resto de Ajustes; la elegida en tinta, las demás sobre un velo
                className={`hit-44 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] soft:rounded-full soft:px-3.5 soft:font-bold ${
                  selected
                    ? 'border-transparent bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)] soft:bg-[var(--color-md-primary)] soft:text-[var(--color-md-on-primary)]'
                    : 'border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-on-surface)]/[0.06] soft:border-transparent soft:bg-[var(--color-md-on-surface)]/[0.05] soft:hover:bg-[var(--color-md-on-surface)]/[0.09]'
                }`}
              >
                {selected && <Check className="h-4 w-4" aria-hidden="true" />}
                {cat.label}
                {/* Punto: aquí está el fondo que tienes puesto */}
                {containsCurrent && !selected && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-md-primary)]" aria-label="(fondo actual)" />
                )}
              </button>
            );
          })}
        </div>

        <div role="radiogroup" aria-label="Papel tapiz" className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((id) => (
            <WallpaperTile key={id} label={WALLPAPER_PATTERNS[id].label} selected={value === id} onSelect={() => onChange(id)}>
              <PatternThumb id={id} />
            </WallpaperTile>
          ))}

          {category === 'personal' && (
            <>
              <WallpaperTile
                label={customPreview ? 'Mi foto' : 'Subir foto'}
                selected={value === 'custom'}
                onSelect={() => (customPreview ? onChange('custom') : onRequestUpload())}
              >
                {customPreview ? (
                  <img src={customPreview} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-[var(--color-md-primary)]">
                    <ImageIcon className="h-5 w-5" aria-hidden="true" />
                    <span className="text-11px font-bold">Subir</span>
                  </span>
                )}
              </WallpaperTile>
              <WallpaperTile label="Color liso" selected={value === 'none'} onSelect={() => onSolidColorChange(solid)}>
                <SolidThumb color={solid} />
              </WallpaperTile>
            </>
          )}
        </div>

        {/* Tu foto: cambiarla, quitarla o sacar de ella los colores de la app (todo en un mismo sitio) */}
        {category === 'personal' && value === 'custom' && customPreview && (
          <div className="space-y-2 rounded-2xl bg-[var(--color-md-on-surface)]/[0.05] p-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRequestUpload}
                className="hit-44 inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[var(--color-md-secondary-container)] px-4 text-xs font-bold text-[var(--color-md-on-secondary-container)] transition-transform duration-150 ease-out active:scale-[0.98]"
              >
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
                Cambiar foto
              </button>
              <button
                type="button"
                onClick={onRemovePhoto}
                aria-label="Quitar mi foto"
                title="Quitar mi foto"
                className="hit-44 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-on-surface)]/[0.08] hover:text-[var(--color-md-on-surface)]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {/* El color de la app sale de la foto, como Material You en Android (ADR 021) */}
            <button
              type="button"
              onClick={onUsePhotoColors}
              disabled={photoColorsBusy}
              className="hit-44 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-md-primary)] px-4 text-xs font-bold text-[var(--color-md-on-primary)] shadow-2xs transition-[transform,opacity] duration-150 ease-out active:scale-[0.98] disabled:opacity-60"
            >
              {photoColorsBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Palette className="h-4 w-4" aria-hidden="true" />}
              Usar los colores de mi foto
            </button>
          </div>
        )}

        {/* Color liso: el del tema, uno sugerido o cualquiera con «Otro color» */}
        {category === 'personal' && value === 'none' && (
          <div className="space-y-2 rounded-2xl bg-[var(--color-md-on-surface)]/[0.05] p-3">
            <span className="block text-xs font-bold text-[var(--color-md-on-surface)]">Color del fondo</span>
            <div
              role="radiogroup"
              aria-label="Color del fondo liso"
              data-no-swipe="true"
              className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1.5 pr-8 [mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent)] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:pr-1 sm:[mask-image:none]"
            >
              <button
                type="button"
                role="radio"
                aria-checked={!solid}
                aria-label="Del tema: el color de fondo de tu paleta"
                title="Del tema"
                onClick={() => onSolidColorChange(undefined)}
                className={`${swatchClass(!solid)} bg-[var(--color-md-surface)] text-[var(--color-md-primary)]`}
              >
                {!solid ? <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" /> : <Palette className="h-4 w-4" aria-hidden="true" />}
              </button>
              {SOLID_PRESETS.map((preset) => {
                const selected = solid === preset.color;
                return (
                  <button
                    key={preset.color}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={preset.name}
                    title={preset.name}
                    onClick={() => onSolidColorChange(preset.color)}
                    className={swatchClass(selected)}
                    style={{ backgroundColor: preset.color, color: navBarInkFor(preset.color) }}
                  >
                    {selected && <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />}
                  </button>
                );
              })}
              {/* Otro color: cualquiera; si el elegido no es sugerido, se ve aquí */}
              {(() => {
                const own = solid && !SOLID_PRESETS.some((preset) => preset.color === solid);
                return (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={Boolean(own)}
                    aria-label={own ? `Otro color: ${solid}` : 'Otro color'}
                    title="Otro color"
                    onClick={() => setColorPickerOpen(true)}
                    className={`${swatchClass(Boolean(own))} ${own ? '' : 'border-2 border-dashed border-[var(--color-md-outline)] text-[var(--color-md-on-surface-variant)]'}`}
                    style={own && solid ? { backgroundColor: solid, color: navBarInkFor(solid) } : undefined}
                  >
                    <Pipette className="h-4 w-4" aria-hidden="true" />
                  </button>
                );
              })()}
            </div>
            <p className="text-11px text-[var(--color-md-on-surface-variant)]">
              «Del tema» usa el fondo de tu paleta y cambia solo entre claro y oscuro.
            </p>
          </div>
        )}

        </div>
      )}

      <M3ColorPickerModal
        isOpen={colorPickerOpen}
        initialColor={solid ?? '#E6DFF0'}
        onClose={() => setColorPickerOpen(false)}
        onApply={(color) => {
          onSolidColorChange(color.toUpperCase());
          setColorPickerOpen(false);
        }}
        title="Color del fondo"
        showIconContrastHint={false}
      />
    </div>
  );
};

const WallpaperTile: React.FC<{ label: string; selected: boolean; onSelect: () => void; children: React.ReactNode }> = ({
  label,
  selected,
  onSelect,
  children,
}) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    onClick={onSelect}
    className={`group flex flex-col gap-1.5 rounded-2xl border-2 p-1.5 text-center transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] ${
      selected
        ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)]/40'
        : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container)] hover:border-[var(--color-md-outline)]'
    }`}
  >
    <span className="relative flex h-16 w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--color-md-outline-variant)]/60 bg-[var(--color-md-surface)]">
      {children}
      {selected && (
        <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] shadow-2xs">
          <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
        </span>
      )}
    </span>
    <span className="block truncate px-0.5 text-xs font-semibold text-[var(--color-md-on-surface)]">{label}</span>
  </button>
);

/** Miniatura del patrón, más pequeño que a tamaño real para que se aprecie su repetición. */
const PatternThumb: React.FC<{ id: PatternWallpaperId }> = ({ id }) => {
  const mask = useMemo(() => getPatternMask(id), [id]);
  const size = patternMaskSize(mask, 0.42);
  return (
    <span
      aria-hidden="true"
      className="h-full w-full"
      style={{
        backgroundColor: 'var(--color-md-primary)',
        WebkitMaskImage: mask.dataUri,
        maskImage: mask.dataUri,
        WebkitMaskRepeat: 'repeat',
        maskRepeat: 'repeat',
        WebkitMaskSize: size,
        maskSize: size,
        opacity: 0.6,
      }}
    />
  );
};

const swatchClass = (selected: boolean) =>
  `flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform duration-150 ease-out active:scale-95 ${
    selected
      ? 'ring-2 ring-[var(--color-md-primary)] ring-offset-2 ring-offset-[var(--md-card-surface)]'
      : 'ring-1 ring-[var(--color-md-outline-variant)] hover:scale-105'
  }`;

/** Miniatura del fondo liso: el color elegido o, sin él, el fondo del tema. */
const SolidThumb: React.FC<{ color?: string }> = ({ color }) => (
  <span
    aria-hidden="true"
    className="flex h-full w-full items-center justify-center text-11px font-bold"
    style={color ? { backgroundColor: color, color: navBarInkFor(color) } : undefined}
  >
    {!color && <span className="text-[var(--color-md-on-surface-variant)]">Del tema</span>}
  </span>
);
