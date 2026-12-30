import type { ThemeTokenSet } from '../../shared/utils/theme';
import type { GeneratedPaletteId } from '../../shared/utils/generatedPalettes';
import type { AreaToneSet } from '../../shared/utils/areaTones';

export type ThemeMode = 'light' | 'dark' | 'system';

/** Paletas incluidas en la app: las 12 hechas a mano y las generadas con Material You. */
export type PresetPalette =
  | 'default'
  | 'blue'
  | 'purple'
  | 'green'
  | 'amber'
  | 'pink'
  | 'rose'
  | 'teal'
  | 'oled'
  | 'matcha'
  | 'sunset'
  | 'slate'
  | 'paper'
  | GeneratedPaletteId;

/** 'custom' = la paleta creada por el estudiante a partir de su color (ver customPalette). */
export type MaterialColorTheme = PresetPalette | 'custom';

/** Receta de color de Material You con la que se calcula la paleta propia. */
export type PaletteStyle = 'balanced' | 'vibrant' | 'expressive' | 'fidelity' | 'monochrome';
/** Cuánto color lleva el fondo (superficies, tarjetas, barras). */
export type BackgroundTint = 'neutral' | 'soft' | 'strong';
/** De qué color toma su tono el fondo. */
export type BackgroundSource = 'primary' | 'accent' | 'custom';

/** Lo que el estudiante eligió: se guarda para poder volver a editar la paleta tal como la dejó. */
export interface PaletteRecipe {
  /** Color principal (#RRGGBB). */
  seed: string;
  style: PaletteStyle;
  /** Color de acento; null = automático (lo decide el estilo). */
  accent: string | null;
  backgroundTint: BackgroundTint;
  backgroundSource: BackgroundSource;
  /** Solo cuando backgroundSource es 'custom'. */
  backgroundColor: string | null;
  /**
   * Usar el principal y el acento tal cual se eligieron (desde 1.7.10.86). Sin esto, Material You
   * los lleva a sus tonos estándar. Ausente en recetas anteriores = desactivado, para que no
   * cambien al abrirlas.
   */
  exactColors?: boolean;
  /** Color del texto principal; null o ausente = automático (del fondo). */
  textColor?: string | null;
}

/** Paleta propia: la receta y los tokens ya calculados (la app no recalcula al arrancar). */
export interface CustomPaletteSettings {
  seed: string;
  /** Ausente en las paletas creadas en 1.7.10.54 (solo tenían el color principal). */
  recipe?: PaletteRecipe;
  light: ThemeTokenSet;
  dark: ThemeTokenSet;
}

/**
 * Acabado de las tarjetas: sólido (actual), cristal translúcido, plano con bordes marcados o
 * suave (opaca, muy redondeada, sombra difusa y barra inferior flotante; ver ADR 021).
 */
export type CardSurfaceStyle = 'solid' | 'glass' | 'bordered' | 'soft';

/** Papeles tapiz: los patrones viven en src/shared/wallpapers/wallpaperPatterns.ts. */
export type WallpaperStyle =
  // Estudio
  | 'campus'
  | 'notebook'
  | 'math'
  | 'chemistry'
  | 'biology'
  // Geométricos
  | 'dots'
  | 'grid'
  | 'blueprint'
  | 'hexagons'
  | 'triangles'
  | 'diagonal'
  | 'crosses'
  // Naturaleza y espacio
  | 'topographic'
  | 'waves'
  | 'leaves'
  | 'clouds'
  | 'space'
  // Tecnología
  | 'constellation'
  | 'code'
  | 'circuit'
  // Personal
  | 'custom'
  | 'none';

/** Tono de los recordatorios: archivo en public/sounds y res/raw, o el tono del sistema. */
export type NotificationSoundTone =
  | 'chime_school_jp'
  | 'chime_big_ben'
  | 'chime_lycee_fr'
  | 'bell_retro_school'
  | 'carillon_oxford'
  | 'bell_campus'
  | 'bell_harvard_chapel'
  | 'carillon_sorbonne'
  | 'bell_berkeley_campanile'
  | 'chime_shinjuku_station'
  | 'bowl_tibetan_zen'
  | 'tone_water_tuning_fork'
  | 'kalimba_study_arpeggio'
  | 'windchime_furin'
  | 'harp_glissando_short'
  | 'marimba_gentle'
  | 'synth_warm_chord'
  | 'pop_glass_organic'
  | 'sonar_study_ping'
  | 'zen_drop'
  // Generados por síntesis para el Estudio (scripts/generate-study-sounds.mjs)
  | 'study_zen_bowl'
  | 'study_crystal_chime'
  | 'study_digital_pulse'
  | 'study_warm_marimba'
  | 'study_soft_alarm'
  | 'default';

export type StudentStatusMode = 'network' | 'custom';

export interface AppSettings {
  theme: ThemeMode;
  colorPalette: MaterialColorTheme;
  cardSurfaceStyle: CardSurfaceStyle;
  /** Modo Ultra Fluidez: sin desenfoques de fondo ni sombras (ver index.css). */
  performanceMode: boolean;
  /**
   * El estudiante tocó el interruptor del Modo Ultra Fluidez. Mientras no lo toque, el modo se
   * activa solo en equipos con pocos recursos (ver shared/utils/deviceProfile.ts).
   */
  performanceModeChosen?: boolean;
  /** Tokens de la paleta propia; se usan cuando colorPalette es 'custom'. */
  customPalette?: CustomPaletteSettings;
  semesterName: string;
  // Perfil / credencial estudiantil (opcional, solo se guarda en este dispositivo)
  studentName?: string;
  careerName?: string;
  semesterGoal?: string;
  /** Foto de perfil recortada a 256×256 en JPEG (DataURL). */
  studentAvatarUrl?: string;
  /** Adorno encima de la foto: "auto" (el de la temporada), "none" o un id de shared/avatar (ADR 065). */
  avatarAccessory?: string;
  /** Adorno detrás de la foto (alas, aura…): "none" o un id de shared/avatar. */
  avatarBackdrop?: string;
  /** Qué muestra la barra superior junto a la fecha: conectividad o una frase del estudiante. */
  studentStatusMode?: StudentStatusMode;
  /** Frase de estado personalizada (máx. 35 caracteres). */
  studentCustomStatus?: string;
  /** Vista al abrir el Horario. 'auto': Día en el celular (< 768 px) y Semana en la PC. */
  defaultScheduleView: 'auto' | 'weekly' | 'daily';
  /**
   * Ya se pasó al modo automático. Antes 'weekly' era el valor de fábrica: se convierte una sola
   * vez a 'auto' (ver useAppSettings). Quien eligió 'daily' a mano lo conserva.
   */
  scheduleViewMigrated?: boolean;
  imageQuality: 'balanced' | 'high';
  visibleDays: 'mon-fri' | 'mon-sat' | 'all';
  // Papel Tapiz y Personalización de Fondo
  wallpaperStyle: WallpaperStyle;
  wallpaperOpacity: number;
  wallpaperScale: number;
  wallpaperBlur: number;
  wallpaperTintWithTheme: boolean;
  /** Color del fondo liso ('#RRGGBB'), cuando wallpaperStyle es 'none'. Sin valor, el del tema. */
  wallpaperSolidColor?: string;
  // Notificaciones y Recordatorios de Cátedras
  notificationsEnabled: boolean;
  notifyAtClassStart: boolean;
  notify15MinBefore: boolean;
  notificationSound: boolean;
  /** Tono de los avisos de clase (Horario). */
  notificationTone: NotificationSoundTone;
  /** Tono de los avisos de la Agenda (distinto al del Horario). */
  agendaTone?: NotificationSoundTone;
  /** Modo estudio: al empezar a concentrarse. */
  studyStartTone?: NotificationSoundTone;
  /** Modo estudio: al empezar la pausa. */
  studyBreakTone?: NotificationSoundTone;
  /** Modo estudio: al terminar el descanso corto (volver a estudiar). */
  studyResumeTone?: NotificationSoundTone;
  /** Modo estudio: al terminar el descanso largo (cierre de ciclo). */
  studyLongResumeTone?: NotificationSoundTone;
  /** Minutos de anticipación del aviso «antes de la clase» (notify15MinBefore lo activa). */
  reminderLeadMinutes?: ReminderLeadMinutes;
  /** Resumen del día: un aviso a esta hora con las clases de hoy. */
  dailySummaryEnabled?: boolean;
  /** Hora del resumen (HH:MM, 24 h). */
  dailySummaryTime?: string;
  /** Cómo se muestran las horas: 15:00 o 3:00 p. m. */
  timeFormat?: TimeFormat;
  /** Copia de seguridad automática semanal (Android: Descargas; Windows: Documentos). */
  autoBackupEnabled?: boolean;
  /** Avisar si hace tiempo que no se hace una copia de seguridad. */
  backupReminderEnabled?: boolean;
  /**
   * Qué guarda la copia de seguridad. 'full' (o sin valor): todo, también el perfil, los colores, el
   * papel tapiz y los Archivos de las materias. 'data': solo materias, horario, apuntes y agenda.
   */
  backupScope?: BackupScope;
  /** Tamaño del texto de toda la app (accesibilidad). */
  textScale?: TextScale;
  /** Decoración de temporada (Navidad 1–30 dic, Año Nuevo 31 dic–31 ene). Activa salvo que se apague. */
  seasonalDecorations?: boolean;
  /**
   * Color propio de la barra de abajo ('#RRGGBB'), el mismo en claro y en oscuro. Sin valor, la barra
   * toma un tono hondo de la paleta que resalta sobre el fondo (ADR 021, decisión 64).
   */
  navBarColor?: string;
  /** Color propio de la barra superior ('#RRGGBB'). Sin valor, el mismo tono automático que la de abajo. */
  topBarColor?: string;
  /** Tonos de los apartados (cabeceras, botones de crear). Sin valor, los profundos del perfil Elegante. */
  areaTones?: AreaToneSet;
  /**
   * Forma de la barra de abajo: 'capsule' (o sin valor) flota con aire alrededor; 'docked' va pegada
   * al borde de abajo, a todo el ancho, con solo las esquinas de arriba redondeadas.
   */
  navBarShape?: NavBarShape;
  /** El botón de crear de cada apartado va dentro de la barra de abajo en vez de flotar (teléfono). */
  navActionInBar?: boolean;
}

export type NavBarShape = 'capsule' | 'docked';

export type TimeFormat = '24h' | '12h';

export type BackupScope = 'full' | 'data';

export type TextScale = 'small' | 'normal' | 'large' | 'xlarge';

/** Multiplicador de la escala tipográfica para cada tamaño de texto. */
export const TEXT_SCALE_FACTORS: Record<TextScale, number> = {
  small: 0.9,
  normal: 1,
  large: 1.15,
  xlarge: 1.3,
};

export const REMINDER_LEAD_OPTIONS = [5, 10, 15, 30, 60] as const;
export type ReminderLeadMinutes = (typeof REMINDER_LEAD_OPTIONS)[number];

/**
 * Ajustes de fábrica. También completan los ajustes guardados por versiones anteriores. El acabado
 * de tarjetas por defecto es Suave en PC y teléfono (ADR 021, decisión 49): lo ve quien no ha elegido
 * otro; quien eligió uno en Ajustes → Apariencia lo conserva. La paleta sigue siendo la de siempre
 * para quien ya usaba la agenda; las instalaciones nuevas empiezan con NEW_INSTALL_APPEARANCE.
 */
export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  colorPalette: 'default',
  cardSurfaceStyle: 'soft',
  performanceMode: false,
  semesterName: 'Semestre 2026-I',
  studentAvatarUrl: undefined,
  studentStatusMode: 'network',
  studentCustomStatus: undefined,
  defaultScheduleView: 'auto',
  scheduleViewMigrated: true,
  imageQuality: 'balanced',
  visibleDays: 'mon-fri',
  wallpaperStyle: 'campus',
  wallpaperOpacity: 16,
  wallpaperScale: 100,
  wallpaperBlur: 0,
  wallpaperTintWithTheme: true,
  notificationsEnabled: true,
  notifyAtClassStart: true,
  notify15MinBefore: true,
  notificationSound: true,
  notificationTone: 'chime_school_jp',
  reminderLeadMinutes: 15,
  dailySummaryEnabled: false,
  dailySummaryTime: '07:00',
  timeFormat: '24h',
  autoBackupEnabled: false,
  backupReminderEnabled: true,
  textScale: 'normal',
  seasonalDecorations: true,
};

/** Apariencia de la primera instalación: el estilo «Papel y tinta» con tarjetas Suave (ADR 021, decisión 46). */
export const NEW_INSTALL_APPEARANCE: Pick<AppSettings, 'colorPalette' | 'cardSurfaceStyle'> = {
  colorPalette: 'paper',
  cardSurfaceStyle: 'soft',
};
