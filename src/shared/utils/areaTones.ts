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

export type AreaToneSet = 'deep' | 'vivid' | 'earth' | 'graphite';

export interface AreaToneDefinition {
  name: string;
  colors: Record<AreaKey, string>;
}

export const AREA_TONE_SETS: Record<AreaToneSet, AreaToneDefinition> = {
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

export const DEFAULT_AREA_TONES: AreaToneSet = 'deep';

/** Fija las variables --area-* en :root con el juego elegido (sin valor o desconocido, el profundo). */
export function applyAreaTones(set?: AreaToneSet): void {
  if (typeof document === 'undefined') return;
  const tones = (set && AREA_TONE_SETS[set]) || AREA_TONE_SETS[DEFAULT_AREA_TONES];
  const style = document.documentElement.style;
  AREA_KEYS.forEach((key) => style.setProperty(`--area-${key}`, tones.colors[key]));
}
