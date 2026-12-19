/**
 * Secciones y pestañas de la app.
 *
 * - Sección: cada vista que existe (Horario, Agenda, Campus, Materias, Profesores, Apuntes, Archivos). El resto del
 *   código (fichas, accesos directos, gestos) sigue hablando de secciones, así que no cambia.
 * - Pestaña: lo que se ve en la barra. Agenda agrupa la Agenda y la bandeja del Campus (solo si el
 *   estudiante lo conectó); Materias agrupa Materias y Profesores; Biblioteca agrupa Apuntes y Archivos; Estudio es el modo estudio (Pomodoro). Dentro de una pestaña con dos secciones se cambia con el selector de arriba
 *   (SectionSwitcher). Menos pestañas = botones más grandes en el teléfono (Material 3 pide 3 a 5).
 */
export type SectionId = 'schedule' | 'agenda' | 'campus' | 'subjects' | 'professors' | 'notes' | 'documents' | 'study';

export type NavTabId = 'schedule' | 'agenda' | 'courses' | 'library' | 'study';

/** Orden de las secciones: el deslizamiento lateral las recorre en este orden. */
export const SECTION_ORDER: readonly SectionId[] = ['schedule', 'agenda', 'campus', 'subjects', 'professors', 'notes', 'documents', 'study'];

export const NAV_TAB_OF: Record<SectionId, NavTabId> = {
  schedule: 'schedule',
  agenda: 'agenda',
  campus: 'agenda',
  subjects: 'courses',
  professors: 'courses',
  notes: 'library',
  documents: 'library',
  study: 'study',
};

/** Secciones de cada pestaña; la primera es la que se abre la primera vez. */
export const NAV_TAB_SECTIONS: Record<NavTabId, readonly SectionId[]> = {
  schedule: ['schedule'],
  agenda: ['agenda', 'campus'],
  courses: ['subjects', 'professors'],
  library: ['notes', 'documents'],
  study: ['study'],
};

/** Secciones de una pestaña que se pueden ver: la del Campus, solo si el estudiante lo conectó. */
export const visibleSections = (tab: NavTabId, hasCampus: boolean): readonly SectionId[] =>
  NAV_TAB_SECTIONS[tab].filter((section) => section !== 'campus' || hasCampus);

export type LastSections = Record<NavTabId, SectionId>;

const LAST_SECTIONS_KEY = 'agenda_last_sections_v1';

const DEFAULT_LAST_SECTIONS: LastSections = { schedule: 'schedule', agenda: 'agenda', courses: 'subjects', library: 'notes', study: 'study' };

/** Sección que se vio por última vez en cada pestaña (al volver a la pestaña se abre esa). */
export function loadLastSections(): LastSections {
  try {
    const raw = localStorage.getItem(LAST_SECTIONS_KEY);
    if (!raw) return DEFAULT_LAST_SECTIONS;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_LAST_SECTIONS;
    const result: LastSections = { ...DEFAULT_LAST_SECTIONS };
    for (const tab of Object.keys(NAV_TAB_SECTIONS) as NavTabId[]) {
      const value = (parsed as Record<string, unknown>)[tab];
      if (typeof value === 'string' && (NAV_TAB_SECTIONS[tab] as readonly string[]).includes(value)) {
        result[tab] = value as SectionId;
      }
    }
    return result;
  } catch {
    return DEFAULT_LAST_SECTIONS;
  }
}

export function saveLastSections(sections: LastSections): void {
  try {
    localStorage.setItem(LAST_SECTIONS_KEY, JSON.stringify(sections));
  } catch {
    // Sin almacenamiento (modo privado): solo se pierde el recuerdo entre sesiones
  }
}

/**
 * Nombre que anuncia el lector de pantalla para una pestaña de la barra. El globo y el punto
 * son visuales (aria-hidden): sin esto se leería «3Agenda».
 */
export function navTabAccessibleName(label: string, dueCount: number, studyActive: boolean): string {
  if (dueCount > 0) return `${label}, ${dueCount} ${dueCount === 1 ? 'pendiente' : 'pendientes'}`;
  if (studyActive) return `${label}, sesión de estudio en marcha`;
  return label;
}
