import { DEFAULT_SETTINGS, REMINDER_LEAD_OPTIONS, TEXT_SCALE_FACTORS, type AppSettings, type CustomPaletteSettings, type PaletteRecipe } from '../types';
import { NOTIFICATION_TONES } from '../notificationTones';
import { MATERIAL_COLOR_PALETTES, type ThemeTokenSet } from '../../../shared/utils/theme';
import { GENERATED_PALETTES } from '../../../shared/utils/generatedPalettes';
import { WALLPAPER_PATTERNS } from '../../../shared/wallpapers/wallpaperPatterns';
import { SAFE_IMAGE_DATA_URL } from '../../../shared/utils/dataUrl';
import { getCustomWallpaperDataUrl, saveCustomWallpaperDataUrl } from '../../../shared/wallpapers/customWallpaper';
import { readStoredSettings, writeStoredSettings } from '../hooks/useAppSettings';
import { AREA_TONE_IDS } from '../../../shared/utils/areaTones';
import { BACK_ACCESSORY_IDS, TOP_ACCESSORY_IDS } from '../../../shared/avatar/accessories';

/**
 * Perfil y personalización en la copia de seguridad completa: nombre, carrera, foto, estado,
 * tema y colores (también la paleta propia), papel tapiz (también la foto propia), tamaño del
 * texto y preferencias de avisos y tonos.
 *
 * No viajan los ajustes propios del equipo (Modo Ultra Fluidez, que depende de su memoria) ni el
 * bloqueo con PIN o huella. Un respaldo puede venir de otra persona: al restaurar, cada valor se
 * valida y lo que no sea válido se ignora (se conserva el actual).
 */
export interface SettingsBackup {
  settings: Partial<AppSettings>;
  /** Foto propia del papel tapiz (JPEG en DataURL), si hay. */
  wallpaperImage: string | null;
}

const MAX_IMAGE_CHARS = 8_000_000; // ~6 MB de imagen: de sobra para la foto (256 px) y el fondo (1280 px)

type Rule =
  | { kind: 'bool' }
  | { kind: 'enum'; values: readonly (string | number)[] }
  | { kind: 'text'; max: number }
  | { kind: 'number'; min: number; max: number }
  | { kind: 'time' }
  | { kind: 'hex' }
  | { kind: 'image' };

const TONES = NOTIFICATION_TONES.map((tone) => tone.id);
const BOOL: Rule = { kind: 'bool' };

const RULES: Partial<Record<keyof AppSettings, Rule>> = {
  theme: { kind: 'enum', values: ['light', 'dark', 'system'] },
  colorPalette: { kind: 'enum', values: [...Object.keys(MATERIAL_COLOR_PALETTES), ...Object.keys(GENERATED_PALETTES), 'custom'] },
  cardSurfaceStyle: { kind: 'enum', values: ['solid', 'glass', 'bordered', 'soft'] },
  semesterName: { kind: 'text', max: 60 },
  studentName: { kind: 'text', max: 60 },
  careerName: { kind: 'text', max: 80 },
  semesterGoal: { kind: 'text', max: 140 },
  studentAvatarUrl: { kind: 'image' },
  avatarAccessory: { kind: 'enum', values: TOP_ACCESSORY_IDS },
  avatarBackdrop: { kind: 'enum', values: BACK_ACCESSORY_IDS },
  studentStatusMode: { kind: 'enum', values: ['network', 'custom'] },
  studentCustomStatus: { kind: 'text', max: 35 },
  defaultScheduleView: { kind: 'enum', values: ['auto', 'weekly', 'daily'] },
  imageQuality: { kind: 'enum', values: ['balanced', 'high'] },
  visibleDays: { kind: 'enum', values: ['mon-fri', 'mon-sat', 'all'] },
  wallpaperStyle: { kind: 'enum', values: [...Object.keys(WALLPAPER_PATTERNS), 'custom', 'none'] },
  wallpaperOpacity: { kind: 'number', min: 0, max: 100 },
  wallpaperScale: { kind: 'number', min: 50, max: 200 },
  wallpaperBlur: { kind: 'number', min: 0, max: 16 },
  wallpaperTintWithTheme: BOOL,
  wallpaperSolidColor: { kind: 'hex' },
  notificationsEnabled: BOOL,
  notifyAtClassStart: BOOL,
  notify15MinBefore: BOOL,
  notificationSound: BOOL,
  notificationTone: { kind: 'enum', values: TONES },
  agendaTone: { kind: 'enum', values: TONES },
  studyStartTone: { kind: 'enum', values: TONES },
  studyBreakTone: { kind: 'enum', values: TONES },
  studyResumeTone: { kind: 'enum', values: TONES },
  studyLongResumeTone: { kind: 'enum', values: TONES },
  reminderLeadMinutes: { kind: 'enum', values: REMINDER_LEAD_OPTIONS },
  dailySummaryEnabled: BOOL,
  dailySummaryTime: { kind: 'time' },
  timeFormat: { kind: 'enum', values: ['24h', '12h'] },
  autoBackupEnabled: BOOL,
  backupReminderEnabled: BOOL,
  backupScope: { kind: 'enum', values: ['full', 'data'] },
  textScale: { kind: 'enum', values: Object.keys(TEXT_SCALE_FACTORS) },
  seasonalDecorations: BOOL,
  navBarColor: { kind: 'hex' },
  topBarColor: { kind: 'hex' },
  areaTones: { kind: 'enum', values: AREA_TONE_IDS },
  navBarShape: { kind: 'enum', values: ['capsule', 'docked'] },
  navActionInBar: BOOL,
};

const BACKED_UP_KEYS = [...(Object.keys(RULES) as (keyof AppSettings)[]), 'customPalette'] as const;

type UnknownRecord = Record<string, unknown>;
const isRecord = (value: unknown): value is UnknownRecord => typeof value === 'object' && value !== null && !Array.isArray(value);

function isValid(rule: Rule, value: unknown): boolean {
  switch (rule.kind) {
    case 'bool':
      return typeof value === 'boolean';
    case 'enum':
      return (typeof value === 'string' || typeof value === 'number') && rule.values.includes(value);
    case 'text':
      return typeof value === 'string' && value.length <= rule.max;
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) && value >= rule.min && value <= rule.max;
    case 'time':
      return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
    case 'hex':
      return typeof value === 'string' && HEX.test(value);
    case 'image':
      return typeof value === 'string' && value.length <= MAX_IMAGE_CHARS && SAFE_IMAGE_DATA_URL.test(value);
  }
}

/* ------------------------------- Paleta propia ------------------------------- */

const TOKEN_KEYS: readonly (keyof ThemeTokenSet)[] = [
  'primary',
  'primaryHover',
  'onPrimary',
  'primaryContainer',
  'onPrimaryContainer',
  'accent',
  'onAccent',
  'accentContainer',
  'onAccentContainer',
  'secondaryContainer',
  'onSecondaryContainer',
  'surface',
  'cardBg',
  'surfaceContainer',
  'surfaceContainerHigh',
  'onSurface',
  'onSurfaceVariant',
  'outline',
  'outlineVariant',
];
const HEX = /^#[0-9a-f]{6}$/i;
const CSS_COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\))$/i;

function parseTokens(value: unknown): ThemeTokenSet | null {
  if (!isRecord(value)) return null;
  const tokens: Partial<ThemeTokenSet> = {};
  for (const key of TOKEN_KEYS) {
    const color = value[key];
    if (typeof color !== 'string' || !CSS_COLOR.test(color.trim())) return null;
    tokens[key] = color.trim();
  }
  return tokens as ThemeTokenSet;
}

const hexOrNull = (value: unknown): string | null | undefined => (value === null ? null : typeof value === 'string' && HEX.test(value) ? value : undefined);

function parseRecipe(value: unknown): PaletteRecipe | undefined {
  if (!isRecord(value) || typeof value.seed !== 'string' || !HEX.test(value.seed)) return undefined;
  const styles = ['balanced', 'vibrant', 'expressive', 'fidelity', 'monochrome'];
  const tints = ['neutral', 'soft', 'strong'];
  const sources = ['primary', 'accent', 'custom'];
  const accent = hexOrNull(value.accent);
  const backgroundColor = hexOrNull(value.backgroundColor);
  if (
    typeof value.style !== 'string' ||
    !styles.includes(value.style) ||
    typeof value.backgroundTint !== 'string' ||
    !tints.includes(value.backgroundTint) ||
    typeof value.backgroundSource !== 'string' ||
    !sources.includes(value.backgroundSource) ||
    accent === undefined ||
    backgroundColor === undefined
  ) {
    return undefined;
  }
  const textColor = value.textColor === undefined ? undefined : hexOrNull(value.textColor);
  return {
    seed: value.seed,
    style: value.style as PaletteRecipe['style'],
    accent,
    backgroundTint: value.backgroundTint as PaletteRecipe['backgroundTint'],
    backgroundSource: value.backgroundSource as PaletteRecipe['backgroundSource'],
    backgroundColor,
    ...(typeof value.exactColors === 'boolean' ? { exactColors: value.exactColors } : {}),
    ...(textColor !== undefined ? { textColor } : {}),
  };
}

function parseCustomPalette(value: unknown): CustomPaletteSettings | null {
  if (!isRecord(value) || typeof value.seed !== 'string' || !HEX.test(value.seed)) return null;
  const light = parseTokens(value.light);
  const dark = parseTokens(value.dark);
  if (!light || !dark) return null;
  const recipe = parseRecipe(value.recipe);
  return { seed: value.seed, light, dark, ...(recipe ? { recipe } : {}) };
}

/* ------------------------------- Exportar y restaurar ------------------------------- */

/** Lo que guarda la copia completa: ajustes del estudiante y la foto del papel tapiz. */
export function collectSettingsForBackup(): SettingsBackup {
  const stored = readStoredSettings();
  const settings: Partial<AppSettings> = {};
  for (const key of BACKED_UP_KEYS) {
    const value = stored[key];
    if (value !== undefined) (settings as UnknownRecord)[key] = value;
  }
  return { settings, wallpaperImage: getCustomWallpaperDataUrl() };
}

/**
 * Valida la sección de un respaldo. Devuelve null si el respaldo no la trae (respaldo de solo
 * datos o de una versión anterior): entonces no se toca el perfil ni la personalización.
 */
export function parseSettingsBackup(rawSettings: unknown, rawWallpaper: unknown): SettingsBackup | null {
  if (!isRecord(rawSettings)) return null;
  const settings: Partial<AppSettings> = {};
  for (const [key, rule] of Object.entries(RULES) as [keyof AppSettings, Rule][]) {
    const value = rawSettings[key];
    if (value !== undefined && isValid(rule, value)) (settings as UnknownRecord)[key] = typeof value === 'string' && rule.kind === 'text' ? value.trim() : value;
  }
  const palette = rawSettings.customPalette === undefined ? undefined : parseCustomPalette(rawSettings.customPalette);
  if (palette) settings.customPalette = palette;
  // Sin una paleta propia válida, la elección «custom» no tiene colores: queda la de fábrica
  if (settings.colorPalette === 'custom' && !palette) settings.colorPalette = DEFAULT_SETTINGS.colorPalette;

  const wallpaperImage = isValid({ kind: 'image' }, rawWallpaper) ? (rawWallpaper as string) : null;
  // Papel tapiz «foto propia» sin la foto: vuelve al de fábrica
  if (settings.wallpaperStyle === 'custom' && !wallpaperImage) {
    settings.wallpaperStyle = DEFAULT_SETTINGS.wallpaperStyle;
    settings.wallpaperOpacity = DEFAULT_SETTINGS.wallpaperOpacity;
  }
  return { settings, wallpaperImage };
}

/** Aplica al momento la personalización restaurada (toda la app se actualiza sin reiniciar). */
export function applySettingsBackup(backup: SettingsBackup): void {
  if (backup.wallpaperImage) saveCustomWallpaperDataUrl(backup.wallpaperImage);
  writeStoredSettings({ ...readStoredSettings(), ...backup.settings });
}

/* ------------------------------- Asistentes de IA (MCP) ------------------------------- */

/** Ajustes que un asistente no cambia: la foto de perfil y la paleta propia (son imágenes y colores calculados). */
const NOT_FROM_ASSISTANT: readonly (keyof AppSettings)[] = ['studentAvatarUrl'];

/**
 * Valida un cambio parcial de ajustes pedido por un asistente (MCP, actualizar_ajustes) con las mismas
 * reglas que la copia completa. Devuelve lo válido y el motivo de cada clave rechazada.
 */
export function validateSettingsPatch(raw: unknown): { settings: Partial<AppSettings>; rejected: string[] } {
  if (!isRecord(raw)) return { settings: {}, rejected: ['«patch» debe ser un objeto con los ajustes que cambian.'] };
  const settings: Partial<AppSettings> = {};
  const rejected: string[] = [];
  for (const [key, value] of Object.entries(raw)) {
    const rule = RULES[key as keyof AppSettings];
    if (!rule || NOT_FROM_ASSISTANT.includes(key as keyof AppSettings)) {
      rejected.push(`«${key}» no se puede cambiar desde un asistente`);
    } else if (!isValid(rule, value)) {
      rejected.push(rule.kind === 'enum' ? `«${key}» debe ser uno de: ${rule.values.join(', ')}` : `«${key}» tiene un valor no válido`);
    } else {
      (settings as UnknownRecord)[key] = typeof value === 'string' && rule.kind === 'text' ? value.trim() : value;
    }
  }
  if (settings.colorPalette === 'custom' && !readStoredSettings().customPalette) {
    delete settings.colorPalette;
    rejected.push('«colorPalette»: no hay una paleta propia creada');
  }
  if (settings.wallpaperStyle === 'custom' && !getCustomWallpaperDataUrl()) {
    delete settings.wallpaperStyle;
    rejected.push('«wallpaperStyle»: no hay una foto de fondo propia');
  }
  return { settings, rejected };
}

/** Ajustes para leer_ajustes: los mismos de la copia completa, sin la foto ni los colores calculados. */
export function readableSettings(): Record<string, unknown> {
  const { settings, wallpaperImage } = collectSettingsForBackup();
  const { studentAvatarUrl, customPalette, ...rest } = settings;
  return {
    ...rest,
    tieneFotoDePerfil: Boolean(studentAvatarUrl),
    tienePaletaPropia: Boolean(customPalette),
    tieneFondoPropio: Boolean(wallpaperImage),
  };
}

/** Aplica un cambio parcial ya validado; devuelve los valores anteriores para deshacerlo. */
export function applySettingsPatch(patch: Partial<AppSettings>): Partial<AppSettings> {
  const current = readStoredSettings();
  const previous: Partial<AppSettings> = {};
  for (const key of Object.keys(patch) as (keyof AppSettings)[]) (previous as UnknownRecord)[key] = current[key];
  writeStoredSettings({ ...current, ...patch });
  return previous;
}
