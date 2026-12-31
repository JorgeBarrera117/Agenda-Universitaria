/**
 * Tonos de los apartados (Horario, Agenda, Materias…): el color de su cabecera, su botón de crear y
 * sus piezas. Viven como variables CSS (--area-*) para que un perfil de colores los cambie todos sin
 * tocar los componentes; AREA_COLOR (floatingStyles.ts) apunta a estas variables.
 *
 * Cada juego reparte los siete tonos por el círculo de color y todos llevan tinta clara (#F6F2EA)
 * con 4,5:1 o más, porque la cabecera escribe siempre en claro sobre ellos.
 */
export const AREA_KEYS = ['schedule', 'agenda', 'subjects', 'professors', 'notes', 'documents', 'study'] as const;
export type AreaKey = (typeof AREA_KEYS)[number];

import { argbFromHex, hexFromArgb, Hct } from '@material/material-color-utilities';
import { contrastRatio } from './paletteGenerator';

/** Juegos fijos: cada apartado con su color propio (los usan los perfiles de colores). */
export type PresetAreaToneSet = 'deep' | 'vivid' | 'earth' | 'graphite';
/** «palette» = De la paleta (ADR 041): todos los apartados con el color principal de la paleta. */
export type AreaToneSet = PresetAreaToneSet | 'palette';

export const PALETTE_AREA_TONES = 'palette' as const;

export interface AreaToneDefinition {
  name: string;
  colors: Record<AreaKey, string>;
}

export const AREA_TONE_SETS: Record<PresetAreaToneSet, AreaToneDefinition> = {
  // Profundos y sobrios: burdeos, bosque, índigo, petróleo, coñac, marino y ciruela
  deep: {
    name: 'Profundos',
    colors: {
      schedule: '#7D2E46',
      agenda: '#2F5E48',
      subjects: '#3E3A84',
      professors: '#22585C',
      notes: '#8A4A2B',
      documents: '#2B4F78',
      study: '#553C6B',
    },
  },
  // Los de antes: más saturados y alegres
  vivid: {
    name: 'Vivos',
    colors: {
      schedule: '#AD1457',
      agenda: '#2E7D32',
      subjects: '#5B4BC4',
      professors: '#00796B',
      notes: '#C2410C',
      documents: '#1565C0',
      study: '#6F5A8E',
    },
  },
  // Tierra: terracota, oliva, pizarra, musgo, ocre, café y malva vieja
  earth: {
    name: 'Tierra',
    colors: {
      schedule: '#8C3B2F',
      agenda: '#55602A',
      subjects: '#3F4F6B',
      professors: '#2F5D50',
      notes: '#8A5A1F',
      documents: '#5A4632',
      study: '#6A3F55',
    },
  },
  // Grafito: casi grises, cada uno con un matiz apenas visible
  graphite: {
    name: 'Grafito',
    colors: {
      schedule: '#4D3A42',
      agenda: '#3A4A41',
      subjects: '#3C3F55',
      professors: '#33494B',
      notes: '#514138',
      documents: '#354356',
      study: '#473E51',
    },
  },
};

export const DEFAULT_AREA_TONES: PresetAreaToneSet = 'deep';

/** Todos los juegos válidos, para validar copias y ajustes. */
export const AREA_TONE_IDS: AreaToneSet[] = [...(Object.keys(AREA_TONE_SETS) as PresetAreaToneSet[]), PALETTE_AREA_TONES];

/** Cuánto negro lleva el fondo de los filtros dentro de la cabecera de PC (headerTools.ts, ADR 066). */
export const HEADER_WELL_DEPTH = 0.2;

/** Tinta clara de las cabeceras profundas. */
const HEADER_INK = '#F6F2EA';

/** Mezcla dos #RRGGBB (amount = cuánto de b). */
function mixHex(a: string, b: string, amount: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - amount) + ((pb >> shift) & 255) * amount);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0').toUpperCase()}`;
}

/**
 * El color principal de la paleta, hondo: mismo matiz y croma, con el tono justo para que la tinta
 * clara de la cabecera se lea con 4,5:1 o más, también en oscuro (donde se aclara un 6 %, --area-lift).
 * El mismo cálculo que paletteDeepTone de la nativa.
 */
export function paletteDeepTone(primary: string): string {
  const hct = Hct.fromInt(argbFromHex(primary));
  let tone = Math.min(hct.tone, 40);
  const at = (t: number) => hexFromArgb(Hct.from(hct.hue, hct.chroma, t).toInt()).toUpperCase();
  while (tone > 6) {
    const color = at(tone);
    if (contrastRatio(HEADER_INK, color) >= 4.6 && contrastRatio(HEADER_INK, mixHex(color, '#FFFFFF', 0.06)) >= 4.6) return color;
    tone -= 2;
  }
  return at(tone);
}

/** Los colores de cada apartado: los del juego elegido, o todos el de la paleta (primary = su principal claro). */
export function resolveAreaColors(set: AreaToneSet | undefined, primary: string): Record<AreaKey, string> {
  if (set === PALETTE_AREA_TONES) {
    const deep = paletteDeepTone(primary);
    return Object.fromEntries(AREA_KEYS.map((key) => [key, deep])) as Record<AreaKey, string>;
  }
  return ((set && AREA_TONE_SETS[set]) || AREA_TONE_SETS[DEFAULT_AREA_TONES]).colors;
}

/** Nombre del juego elegido, para los resúmenes de Ajustes. */
export function areaTonesName(set: AreaToneSet | undefined): string {
  if (set === PALETTE_AREA_TONES) return 'De la paleta';
  return ((set && AREA_TONE_SETS[set]) || AREA_TONE_SETS[DEFAULT_AREA_TONES]).name;
}

/**
 * Fija las variables --area-* en :root con el juego elegido (sin valor o desconocido, el profundo).
 * Con «De la paleta» marca data-area-tones="palette": el Estudio cambia entonces sus morados (index.css).
 */
export function applyAreaTones(set: AreaToneSet | undefined, primary: string): void {
  if (typeof document === 'undefined') return;
  const colors = resolveAreaColors(set, primary);
  const root = document.documentElement;
  AREA_KEYS.forEach((key) => root.style.setProperty(`--area-${key}`, colors[key]));
  if (set === PALETTE_AREA_TONES) root.setAttribute('data-area-tones', PALETTE_AREA_TONES);
  else root.removeAttribute('data-area-tones');
}
