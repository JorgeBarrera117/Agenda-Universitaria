import React, { useRef, useState } from 'react';
import { ChevronDown, Palette, RotateCcw, Sliders, Snowflake, Sparkles } from 'lucide-react';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { IMAGE_ACCEPT, SUPPORTED_IMAGE_FORMATS_LABEL, toBrowserReadableImage } from '../../../shared/utils/imageFormats';
import { PALETTE_AREA_TONES } from '../../../shared/utils/areaTones';
import { applyTheme, isValidCustomPalette } from '../../../shared/utils/theme';
import { getCustomWallpaperDataUrl, saveCustomWallpaperDataUrl } from '../../../shared/wallpapers/customWallpaper';
import { getPatternMask, isPatternWallpaper, patternMaskSize } from '../../../shared/wallpapers/wallpaperPatterns';
import type { ShowToast } from '../../../shared/components/ContextualToast';
import type { AppSettings } from '../types';
import { M3Switch, SettingsPaperBlock, SettingsStack, SettingsSwitchRow } from './SettingsPrimitives';
import { WallpaperPicker } from './WallpaperPicker';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';

interface WallpaperSettingsSectionProps {
  settings: AppSettings;
  updateSettings: (next: Partial<AppSettings>) => void;
  onShowToast: ShowToast;
}

/** El papel tapiz de fábrica: el dibujo del campus, tenue. */
const DEFAULT_WALLPAPER = {
  wallpaperStyle: 'campus',
  wallpaperOpacity: 16,
  wallpaperScale: 100,
  wallpaperBlur: 0,
  wallpaperTintWithTheme: true,
} satisfies Partial<AppSettings>;

/**
 * Sub-página «Papel tapiz» de Ajustes: galería, foto propia, colores de la foto,
 * decoración de temporada y controles finos (intensidad, tamaño, desenfoque y vista previa).
 */
export const WallpaperSettingsSection: React.FC<WallpaperSettingsSectionProps> = ({
  settings,
  updateSettings,
  onShowToast,
}) => {
  // Controles finos del papel tapiz (opacidad, escala, desenfoque): plegados al entrar
  const [wallpaperTuneOpen, setWallpaperTuneOpen] = useState(false);
  const [customWallpaperPreview, setCustomWallpaperPreview] = useState<string | null>(() =>
    getCustomWallpaperDataUrl()
  );
  // «Restablecer» solo aparece si hay algo que devolver a su sitio
  const isDefault = (Object.keys(DEFAULT_WALLPAPER) as (keyof typeof DEFAULT_WALLPAPER)[]).every(
    (key) => (settings[key] ?? DEFAULT_WALLPAPER[key]) === DEFAULT_WALLPAPER[key]
  );
  const wallpaperInputRef = useRef<HTMLInputElement>(null);

  // Procesar y comprimir foto de papel tapiz seleccionada por el usuario
  const handleCustomWallpaperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const original = e.target.files?.[0];
    e.target.value = '';
    if (!original) return;

    // Las fotos HEIC (iPhone, Samsung) se pasan antes a JPEG: el navegador no las abre
    let file: File;
    try {
      file = await toBrowserReadableImage(original);
    } catch {
      onShowToast(`No se pudo abrir esa foto. Prueba con otra (${SUPPORTED_IMAGE_FORMATS_LABEL}).`);
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const srcData = ev.target?.result as string;
      if (!srcData) return;

      const img = new Image();
      img.onload = () => {
        const maxDim = 1280;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          saveCustomWallpaperDataUrl(compressedDataUrl);
          setCustomWallpaperPreview(compressedDataUrl);
          updateSettings({
            ...settings,
            wallpaperStyle: 'custom',
            wallpaperOpacity: Math.max(25, settings.wallpaperOpacity ?? 35),
          });
          onShowToast('Tu foto ya es el papel tapiz.');
        }
        canvas.width = 0;
        canvas.height = 0;
      };
      img.src = srcData;
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveCustomWallpaper = () => {
    const photo = customWallpaperPreview;
    const { wallpaperStyle, wallpaperOpacity } = settings;
    saveCustomWallpaperDataUrl(null);
    setCustomWallpaperPreview(null);
    updateSettings({ wallpaperStyle: 'campus', wallpaperOpacity: 16 });
    onShowToast('Foto quitada: volvió el dibujo del campus.', {
      label: 'Deshacer',
      onClick: () => {
        saveCustomWallpaperDataUrl(photo);
        setCustomWallpaperPreview(photo);
        updateSettings({ wallpaperStyle, wallpaperOpacity });
      },
    });
  };

  // Colores de la foto de fondo (ADR 021): Material You toma el color principal de la foto y con él
  // se crea la paleta propia. Si ya había una paleta propia, antes se pregunta (solo hay una).
  const [photoPaletteBusy, setPhotoPaletteBusy] = useState(false);
  const [confirmPhotoPalette, setConfirmPhotoPalette] = useState(false);
  const applyPhotoPalette = async () => {
    setConfirmPhotoPalette(false);
    if (!customWallpaperPreview || photoPaletteBusy) return;
    setPhotoPaletteBusy(true);
    try {
      const { seedColorFromImage, generatePaletteTokens, DEFAULT_RECIPE } = await import('../../../shared/utils/paletteGenerator');
      const seed = await seedColorFromImage(customWallpaperPreview);
      if (!seed) {
        onShowToast('Tu foto casi no tiene color. Elige una paleta o créala a tu gusto.');
        return;
      }
      const recipe = { ...DEFAULT_RECIPE, seed };
      const tokens = generatePaletteTokens(recipe);
      applyTheme(settings.theme, 'custom', { seed, recipe, light: tokens.light, dark: tokens.dark });
      updateSettings({ colorPalette: 'custom', customPalette: { seed, recipe, light: tokens.light, dark: tokens.dark }, areaTones: PALETTE_AREA_TONES });
      onShowToast('Listo: la agenda usa ahora los colores de tu foto.');
    } catch {
      onShowToast('No se pudo leer el color de la foto. Prueba con otra.');
    } finally {
      setPhotoPaletteBusy(false);
    }
  };
  const handlePhotoPaletteClick = () => {
    if (isValidCustomPalette(settings.customPalette)) setConfirmPhotoPalette(true);
    else void applyPhotoPalette();
  };

  return (
    <>
      <SettingsStack>
        <SettingsPaperBlock
          icon={<Sparkles />}
          title="Dibujo o foto"
          subtitle="El dibujo o la foto que va detrás de toda tu agenda."
          aside={
            isDefault ? undefined : <button
              type="button"
              onClick={() => {
                const { wallpaperStyle, wallpaperOpacity, wallpaperScale, wallpaperBlur, wallpaperTintWithTheme } = settings;
                updateSettings(DEFAULT_WALLPAPER);
                onShowToast('Papel tapiz como al principio.', {
                  label: 'Deshacer',
                  onClick: () => updateSettings({ wallpaperStyle, wallpaperOpacity, wallpaperScale, wallpaperBlur, wallpaperTintWithTheme }),
                });
              }}
              className="hit-44 inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] transition-colors hover:bg-[var(--color-md-primary)]/10"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Restablecer</span>
            </button>
          }
        >

          {/* Input oculto para subir foto */}
          <input
            ref={wallpaperInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            onChange={(e) => void handleCustomWallpaperUpload(e)}
            className="hidden"
          />

          {/* Galería por categorías (ver WallpaperPicker y wallpaperPatterns.ts) */}
          <WallpaperPicker
            value={settings.wallpaperStyle || 'campus'}
            onChange={(wallpaperStyle) => updateSettings({ ...settings, wallpaperStyle })}
            customPreview={customWallpaperPreview}
            onRequestUpload={() => wallpaperInputRef.current?.click()}
            onRemovePhoto={handleRemoveCustomWallpaper}
            onUsePhotoColors={handlePhotoPaletteClick}
            photoColorsBusy={photoPaletteBusy}
            solidColor={settings.wallpaperSolidColor}
            onSolidColorChange={(wallpaperSolidColor) =>
              updateSettings({ ...settings, wallpaperStyle: 'none', wallpaperSolidColor })
            }
          />

          {/* Decoración de temporada: Navidad (1–30 dic) y Año Nuevo (31 dic–31 ene), ver shared/seasons */}
          <SettingsSwitchRow
            icon={<Snowflake />}
            title="Decoración de temporada"
            description="Nieve en Navidad y fuegos artificiales en Año Nuevo."
            checked={settings.seasonalDecorations !== false}
            onChange={(seasonalDecorations) => updateSettings({ ...settings, seasonalDecorations })}
          />

          {/* Controles de Opacidad, Tamaño y Desenfoque */}
          {(settings.wallpaperStyle || 'campus') !== 'none' && (
            <div className="rounded-xl sm:rounded-2xl bg-[var(--color-md-surface-container)] border border-[var(--color-md-outline-variant)] soft:rounded-3xl soft:border-transparent soft:bg-[var(--color-md-on-surface)]/[0.05]">
            <button
              type="button"
              onClick={() => setWallpaperTuneOpen((open) => !open)}
              aria-expanded={wallpaperTuneOpen}
              aria-controls="wallpaper-tune-panel"
              className="flex min-h-[44px] w-full items-center gap-2 px-3 text-left cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-xs font-bold text-[var(--color-md-on-surface)]">Ajustar fondo</span>
              <span className="text-11px font-semibold text-[var(--color-md-on-surface-variant)]">
                Intensidad {settings.wallpaperOpacity ?? 16}%
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)] transition-transform duration-200 ${wallpaperTuneOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {wallpaperTuneOpen && (
            <div
              id="wallpaper-tune-panel"
              data-no-swipe="true"
              className="space-y-3 border-t border-[var(--color-md-outline-variant)] soft:border-transparent p-3"
            >

              {/* 1. Intensidad del fondo: de casi invisible (4 %) a máxima (100 %). Para nada
                  de dibujo está "Fondo liso" en la galería. */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="wallpaper-intensity" className="font-semibold text-[var(--color-md-on-surface-variant)] text-xs">
                    Intensidad del fondo
                  </label>
                  <span className="font-mono font-extrabold text-[var(--color-md-primary)] text-xs">
                    {settings.wallpaperOpacity ?? 16}%
                  </span>
                </div>
                <input
                  id="wallpaper-intensity"
                  type="range"
                  min={4}
                  max={100}
                  step={2}
                  value={settings.wallpaperOpacity ?? 16}
                  onChange={(e) =>
                    updateSettings({
                      ...settings,
                      wallpaperOpacity: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--color-md-primary)] cursor-pointer h-1.5 rounded-lg"
                />
                <div className="flex justify-between text-11px text-[var(--color-md-on-surface-variant)]" aria-hidden="true">
                  <span>4%</span>
                  <span>100%</span>
                </div>
                {/* Atajos (chips M3): se marcan cuando coinciden con el valor actual */}
                <div role="group" aria-label="Atajos de intensidad" className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Sutil', value: 14 },
                    { label: 'Medio', value: 32 },
                    { label: 'Intenso', value: 60 },
                    { label: 'Máximo', value: 100 },
                  ].map((preset) => {
                    const selected = (settings.wallpaperOpacity ?? 16) === preset.value;
                    return (
                      <ChoiceChip
                        key={preset.value}
                        on="card"
                        selected={selected}
                        onClick={() => updateSettings({ ...settings, wallpaperOpacity: preset.value })}
                      >
                        {preset.label} · {preset.value} %
                      </ChoiceChip>
                    );
                  })}
                </div>
              </div>

              {/* 2. Control de Tamaño / Escala */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="wallpaper-scale" className="font-semibold text-[var(--color-md-on-surface-variant)] text-xs">
                    Tamaño del dibujo
                  </label>
                  <span className="font-mono font-extrabold text-[var(--color-md-primary)] text-xs">
                    {settings.wallpaperScale ?? 100}%
                  </span>
                </div>
                <input
                  id="wallpaper-scale"
                  type="range"
                  min={50}
                  max={200}
                  step={5}
                  value={settings.wallpaperScale ?? 100}
                  onChange={(e) =>
                    updateSettings({
                      ...settings,
                      wallpaperScale: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--color-md-primary)] cursor-pointer h-1.5 rounded-lg"
                />
              </div>

              {/* 3. Control de Desenfoque (Blur) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="wallpaper-blur" className="font-semibold text-[var(--color-md-on-surface-variant)] text-xs">
                    Desenfoque
                  </label>
                  <span className="font-mono font-extrabold text-[var(--color-md-primary)] text-xs">
                    {settings.wallpaperBlur ?? 0} px
                  </span>
                </div>
                <input
                  id="wallpaper-blur"
                  type="range"
                  min={0}
                  max={16}
                  step={1}
                  value={settings.wallpaperBlur ?? 0}
                  onChange={(e) =>
                    updateSettings({
                      ...settings,
                      wallpaperBlur: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--color-md-primary)] cursor-pointer h-1.5 rounded-lg"
                />
              </div>

              {/* 4. Tinte Adaptativo */}
              {settings.wallpaperStyle === 'custom' && (
                <div className="flex items-center justify-between pt-1.5 border-t border-[var(--color-md-outline-variant)]/60 soft:border-transparent">
                  <div>
                    <span className="text-xs font-bold text-[var(--color-md-on-surface)] block">
                      Teñir la foto con tu tema
                    </span>
                    <span className="text-11px text-[var(--color-md-on-surface-variant)]">
                      Le da un matiz de los colores de la app.
                    </span>
                  </div>
                  <M3Switch
                    checked={settings.wallpaperTintWithTheme ?? true}
                    onChange={(checked) => updateSettings({ ...settings, wallpaperTintWithTheme: checked })}
                    label="Teñir la foto con tu tema"
                  />
                </div>
              )}

              {/* 5. Ventana de Previsualización en Vivo */}
              <div className="pt-1">
                <span className="text-xs font-semibold text-[var(--color-md-on-surface-variant)] block mb-1">
                  Así se verá
                </span>
                <div className="relative h-20 sm:h-22 rounded-xl bg-[var(--color-md-surface)] border border-[var(--color-md-outline-variant)] overflow-hidden flex items-center justify-center p-2.5 shadow-inner">
                  {/* Fondo simulado en vivo */}
                  {settings.wallpaperStyle === 'custom' && customWallpaperPreview ? (
                    <div
                      style={{
                        backgroundImage: `url("${customWallpaperPreview}")`,
                        backgroundSize:
                          (settings.wallpaperScale ?? 100) <= 102
                            ? 'cover'
                            : `${settings.wallpaperScale ?? 100}%`,
                        backgroundPosition: 'center',
                        opacity: (settings.wallpaperOpacity ?? 16) / 100,
                        filter:
                          (settings.wallpaperBlur ?? 0) > 0
                            ? `blur(${settings.wallpaperBlur}px)`
                            : undefined,
                      }}
                      className="absolute inset-0"
                    />
                  ) : (
                    settings.wallpaperStyle !== 'custom' &&
                    (() => {
                      const style = settings.wallpaperStyle || 'campus';
                      if (!isPatternWallpaper(style)) return null;
                      const p = getPatternMask(style);
                      const sz = patternMaskSize(p, ((settings.wallpaperScale ?? 100) / 100) * 0.55);
                      return (
                        <div
                          style={{
                            backgroundColor: 'var(--color-md-primary)',
                            WebkitMaskImage: p.dataUri,
                            maskImage: p.dataUri,
                            WebkitMaskRepeat: 'repeat',
                            maskRepeat: 'repeat',
                            WebkitMaskSize: sz,
                            maskSize: sz,
                            opacity: (settings.wallpaperOpacity ?? 16) / 100,
                            filter:
                              (settings.wallpaperBlur ?? 0) > 0
                                ? `blur(${settings.wallpaperBlur}px)`
                                : undefined,
                          }}
                          className="absolute inset-0"
                        />
                      );
                    })()
                  )}

                  {/* Mini-tarjeta de ejemplo */}
                  <div className="relative z-10 bg-[var(--color-md-card-bg)]/92 backdrop-blur-xs border border-[var(--color-md-outline-variant)] rounded-lg px-2.5 py-1.5 shadow-xs flex items-center gap-2 max-w-xs w-full">
                    <div className="w-6 h-6 rounded-md bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)] flex items-center justify-center font-black text-11px shrink-0">
                      AU
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-extrabold text-[var(--color-md-on-surface)] block truncate">
                        Ingeniería de Software
                      </span>
                      <span className="text-11px text-[var(--color-md-on-surface-variant)] block truncate">
                        Tarjeta sobre el tapiz
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            )}
            </div>
          )}
        </SettingsPaperBlock>
      </SettingsStack>

      {/* Colores de la foto: solo hay una paleta propia, así que reemplaza la que ya existe */}
      <ConfirmDialog
        isOpen={confirmPhotoPalette}
        title="¿Reemplazar tu paleta?"
        tone="primary"
        confirmLabel="Reemplazar"
        confirmIcon={<Palette className="h-4 w-4" aria-hidden="true" />}
        onConfirm={() => void applyPhotoPalette()}
        onCancel={() => setConfirmPhotoPalette(false)}
      >
        Ya tienes una paleta propia. Con los colores de tu foto se creará una nueva en su lugar. Las paletas
        incluidas siguen disponibles.
      </ConfirmDialog>
    </>
  );
};
