import { Capacitor } from '@capacitor/core';
import type { ScheduleSlot } from '../../features/schedule/types';
import { DAY_NAMES, SHORT_DAY_NAMES } from '../../features/schedule/types';
import type { Subject } from '../../features/subjects/types';
import type { Professor } from '../../features/professors/types';
import type { Note } from '../../features/notes/types';
import type { AgendaEvent } from '../../features/agenda/types';
import type { AppSettings, CustomPaletteSettings, MaterialColorTheme, ThemeMode } from '../../features/settings/types';
import { getDisplayedDays } from '../../features/schedule/utils/visibleDays';
import { androidSubjectIconResource } from '../../features/subjects/utils/subjectIconResource';
import { PERSONAL_COLOR, PERSONAL_ICON } from '../../features/notes/utils/personalNotes';
import { formatClockTime, formatTimeRange } from '../utils/timeFormat';
import { MATERIAL_COLOR_PALETTES, isValidCustomPalette, paletteLightPrimary } from '../utils/theme';
import { WidgetBridge } from '../plugins/widgetBridge';
import { resolveAreaColors, type AreaToneSet } from '../utils/areaTones';
import { fromDateKey, toDateKey } from '../utils/calendarDates';

export interface WidgetThemeTokens {
  isDark: boolean;
  palette: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  surface: string;
  cardBg: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  /** Colores profundos de los apartados (perfil de colores, ADR 039): cabeceras de los widgets. */
  areaSchedule: string;
  areaAgenda: string;
  areaNotes: string;
  areaStudy: string;
}

/** Fila de las listas de los widgets (ver WidgetRowBinder.java). */
interface WidgetRow {
  id: string;
  title: string;
  timeOrDate: string;
  details: string;
  color: string;
  icon: string;
  badge: string;
  isToday: boolean;
}

/**
 * Evento del widget de Agenda. Las etiquetas relativas («Hoy», «Mañana», «Atrasada») las pone el
 * widget al dibujarse (AgendaEventsWidgetService.java), así no quedan viejas si la app no se abre.
 */
interface WidgetAgendaItem {
  id: string;
  type: AgendaEvent['type'];
  title: string;
  /** "YYYY-MM-DD" (hora local). */
  date: string;
  /** Último día de un período libre, "YYYY-MM-DD". */
  endDate?: string;
  /** Hora ya formateada según Ajustes (vacía si el evento no tiene hora). */
  time: string;
  details: string;
  /** Color de la materia; vacío = el color principal del tema. */
  color: string;
  icon: string;
}

/** Tareas atrasadas que aún se muestran y horizonte de lo que viene. */
const AGENDA_OVERDUE_DAYS = 30;
const AGENDA_AHEAD_DAYS = 60;
const AGENDA_MAX_ITEMS = 40;
/** Ícono de cada tipo de evento sin materia (dibujos de res/drawable). */
const AGENDA_TYPE_ICON: Record<AgendaEvent['type'], string> = {
  task: 'ic_widget_notes',
  exam: 'ic_subject_award',
  lesson: 'ic_subject_book',
  forum: 'ic_subject_languages',
  birthday: 'ic_subject_heart',
  reminder: 'ic_widget_calendar',
  holiday: 'ic_subject_sparkles',
};

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", iexcl: '¡', iquest: '¿',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', Uuml: 'Ü',
};

/** «&amp;», «&iacute;», «&#233;» o «&#xE9;» → su carácter; una entidad desconocida queda igual. */
function decodeEntity(entity: string, code: string): string {
  if (code.startsWith('#')) {
    const hex = code[1] === 'x' || code[1] === 'X';
    const value = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
    return Number.isInteger(value) && value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : ' ';
  }
  return NAMED_ENTITIES[code] ?? entity;
}

/**
 * Texto corto de un apunte para el widget. Primero se quitan las etiquetas y después se recorta:
 * recortar antes dejaba etiquetas partidas a la vista (`<img class="rounded…`, `<li data-checked…`).
 * Las imágenes pegadas pueden ser enormes (base64), así que se limita lo que se revisa.
 */
export function noteSnippet(html: string, max = 60): string {
  if (!html) return '';
  return html
    .slice(0, 200_000)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    // Una etiqueta que quedó abierta al final (contenido recortado)
    .replace(/<[^>]*$/, ' ')
    .replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, decodeEntity)
    .replace(/[#*`_~[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

/** Próximos eventos de la Agenda para su widget: tareas pendientes (también atrasadas), exámenes, recordatorios y días libres. */
function buildAgendaItems(events: AgendaEvent[], subjectMap: Map<string, Subject>, timeFormat: AppSettings['timeFormat'], today: Date): WidgetAgendaItem[] {
  const todayKey = toDateKey(today);
  const from = new Date(today);
  from.setDate(from.getDate() - AGENDA_OVERDUE_DAYS);
  const until = new Date(today);
  until.setDate(until.getDate() + AGENDA_AHEAD_DAYS);
  const fromKey = toDateKey(from);
  const untilKey = toDateKey(until);

  return events
    .filter((event) => {
      if (event.done) return false;
      if (event.type === 'task') return event.date >= fromKey && event.date <= untilKey;
      if (event.type === 'holiday') return (event.endDate ?? event.date) >= todayKey && event.date <= untilKey;
      return event.date >= todayKey && event.date <= untilKey;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''))
    .slice(0, AGENDA_MAX_ITEMS)
    .map((event) => {
      const subject = event.subjectId ? subjectMap.get(event.subjectId) : undefined;
      const parts: string[] = [];
      if (subject) parts.push(subject.name);
      if (event.type === 'exam' && event.place) parts.push(event.place);
      if (event.type === 'task' && event.checklist && event.checklist.length > 0) {
        const done = event.checklist.filter((step) => step.done).length;
        parts.push(`${done}/${event.checklist.length} pasos`);
      }
      if (event.type === 'holiday' && event.endDate && event.endDate !== event.date) {
        const end = fromDateKey(event.endDate).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
        parts.push(`Hasta el ${end}`);
      }
      return {
        id: event.id,
        type: event.type,
        title: event.title || 'Sin título',
        date: event.date,
        ...(event.endDate ? { endDate: event.endDate } : {}),
        time: event.time ? formatClockTime(event.time, timeFormat) : '',
        details: parts.join(' • '),
        color: subject?.color ?? '',
        icon: subject ? androidSubjectIconResource(subject.icon) : AGENDA_TYPE_ICON[event.type],
      };
    });
}

/** «204» → «Aula 204»; «Aula 204» o «Lab 3» se dejan tal cual (antes salía «Aula Aula 204»). */
function classroomLabel(room: string): string {
  const value = room.trim();
  return /^(aula|sal[oó]n|lab|laboratorio|auditorio|taller)/i.test(value) ? value : `Aula ${value}`;
}

export class WidgetSyncService {
  private static lastWidgetHash = '';

  /**
   * Sincroniza el horario diario y semanal, apuntes recientes y el tema visual Material You con el Widget de Android
   */
  public static async syncWidgetData(
    slots: ScheduleSlot[],
    subjects: Subject[],
    professors: Professor[],
    notes: Note[],
    themeSettings?: {
      theme: ThemeMode;
      colorPalette: MaterialColorTheme;
      customPalette?: CustomPaletteSettings;
      /** Días visibles del horario (el widget por día muestra solo esos y los que tienen clases). */
      visibleDays?: AppSettings['visibleDays'];
      /** Formato de hora de Ajustes → General. */
      timeFormat?: AppSettings['timeFormat'];
      /** Juego de tonos de los apartados (perfil de colores). */
      areaTones?: AreaToneSet;
    },
    /** Eventos de la Agenda (widget de Agenda). */
    events: AgendaEvent[] = []
  ): Promise<void> {
    if (!Capacitor.isNativePlatform()) return;

    // Obtener configuración de tema (de argumentos o de localStorage como respaldo)
    let themeMode: ThemeMode = themeSettings?.theme || 'system';
    let paletteName: MaterialColorTheme = themeSettings?.colorPalette || 'default';
    let customPalette: CustomPaletteSettings | undefined = themeSettings?.customPalette;

    if (!themeSettings && typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('agenda_universitaria_settings');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.theme) themeMode = parsed.theme;
          if (parsed.colorPalette) paletteName = parsed.colorPalette;
          if (parsed.customPalette) customPalette = parsed.customPalette;
        }
      } catch {
        // Fallback a valores por defecto
      }
    }

    const isDark =
      themeMode === 'dark' ||
      (themeMode === 'system' &&
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    // La paleta propia (si es válida) también colorea el widget; si no, la predefinida o la default
    const paletteDef =
      paletteName === 'custom' && isValidCustomPalette(customPalette)
        ? customPalette
        : (paletteName !== 'custom' && MATERIAL_COLOR_PALETTES[paletteName]) || MATERIAL_COLOR_PALETTES.default;
    const tokens = isDark ? paletteDef.dark : paletteDef.light;

    // Los del perfil, o todos el principal de la paleta («De la paleta», ADR 041)
    const areaColors = resolveAreaColors(themeSettings?.areaTones, paletteLightPrimary(paletteName, customPalette));

    const themePayload: WidgetThemeTokens = {
      isDark,
      palette: paletteName,
      primary: tokens.primary,
      onPrimary: tokens.onPrimary,
      primaryContainer: tokens.primaryContainer,
      onPrimaryContainer: tokens.onPrimaryContainer,
      secondaryContainer: tokens.secondaryContainer,
      onSecondaryContainer: tokens.onSecondaryContainer,
      surface: tokens.surface,
      cardBg: tokens.cardBg,
      surfaceContainer: tokens.surfaceContainer,
      surfaceContainerHigh: tokens.surfaceContainerHigh,
      onSurface: tokens.onSurface,
      onSurfaceVariant: tokens.onSurfaceVariant,
      outline: tokens.outline,
      areaSchedule: areaColors.schedule,
      areaAgenda: areaColors.agenda,
      areaNotes: areaColors.notes,
      areaStudy: areaColors.study,
    };

    // Guard de rendimiento: Si el contenido ni el tema han variado, evitar serialización JSON y bridge IPC
    const todayDay = (() => {
      const d = new Date().getDay();
      return (d === 0 ? 7 : d); // 1 = Lunes ... 7 = Domingo
    })();

    // Días del widget por día: el rango de Ajustes más los días con clases (igual que la app)
    const visibleDays = getDisplayedDays(themeSettings?.visibleDays ?? 'mon-fri', slots.map((s) => s.dayOfWeek));

    const timeFormat = themeSettings?.timeFormat ?? '24h';
    const now = new Date();
    const todayKey = toDateKey(now);
    const eventsHash = `${events.length}:${events.map((e) => `${e.id}_${e.updatedAt}_${e.done ? 1 : 0}`).join(',')}`;
    const currentHash = `${timeFormat}_${todayKey}_${eventsHash}_${isDark ? 'dark' : 'light'}_${paletteName}_${areaColors.schedule}${areaColors.agenda}_${visibleDays.join('')}_${slots.length}:${slots.map((s) => `${s.id}_${s.dayOfWeek}_${s.startTime}`).join(',')}|${subjects.length}:${subjects.map((s) => `${s.id}_${s.icon}_${s.color}`).join(',')}|${professors.length}|${notes.length}:${notes.slice(0, 10).map((n) => `${n.id}_${n.updatedAt}`).join(',')}`;
    if (currentHash === this.lastWidgetHash) {
      return;
    }
    this.lastWidgetHash = currentHash;

    try {
      const subjectMap = new Map<string, Subject>();
      subjects.forEach((s) => subjectMap.set(s.id, s));

      const professorMap = new Map<string, Professor>();
      professors.forEach((p) => professorMap.set(p.id, p));

      // Orden de los días de la semana empezando por HOY
      const dayOrder = [0, 1, 2, 3, 4, 5, 6].map((offset) => {
        let d = todayDay + offset;
        if (d > 7) d -= 7;
        return d;
      });

      // Ordenar todas las clases de la semana: primero las de hoy, luego las de días futuros
      const sortedSlots = [...slots].sort((a, b) => {
        const orderA = dayOrder.indexOf(a.dayOfWeek);
        const orderB = dayOrder.indexOf(b.dayOfWeek);
        if (orderA !== orderB) {
          return orderA - orderB;
        }
        return a.startTime.localeCompare(b.startTime);
      });

      const scheduleData: WidgetRow[] = sortedSlots.map((slot) => {
        const subject = subjectMap.get(slot.subjectId);
        const professorId = slot.professorId || subject?.professorId;
        const prof = professorId ? professorMap.get(professorId) : undefined;
        const isToday = slot.dayOfWeek === todayDay;

        const detailsParts: string[] = [];
        if (!isToday) {
          detailsParts.push(DAY_NAMES[slot.dayOfWeek]);
        }

        if (slot.classroom) {
          detailsParts.push(classroomLabel(slot.classroom));
        } else if (slot.building) {
          detailsParts.push(slot.building);
        } else if (subject?.classroomDefault) {
          detailsParts.push(classroomLabel(subject.classroomDefault));
        }

        if (prof) {
          detailsParts.push(prof.name);
        }

        const badge = isToday
          ? 'HOY'
          : (SHORT_DAY_NAMES[slot.dayOfWeek] || 'CLASE').toUpperCase();

        return {
          id: slot.id,
          title: subject ? subject.name : 'Clase Universitaria',
          timeOrDate: formatTimeRange(slot.startTime, slot.endTime, timeFormat, ' - '),
          details: detailsParts.length > 0 ? detailsParts.join(' • ') : (isToday ? 'Clase de hoy' : DAY_NAMES[slot.dayOfWeek]),
          color: subject ? subject.color : '#3b82f6',
          icon: androidSubjectIconResource(subject?.icon),
          badge,
          isToday,
        };
      });

      // Ordenar apuntes por última modificación (más recientes primero)
      const recentNotes = [...notes]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 20)
        .map((note): WidgetRow => {
          const subject = note.subjectId ? subjectMap.get(note.subjectId) : undefined;
          const dateObj = new Date(note.updatedAt);
          const dateStr = dateObj.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

          // Fragmento de texto plano, sin etiquetas (ver noteSnippet)
          const cleanSnippet = noteSnippet(note.content ?? '', 50);

          const badge = subject && subject.name.length > 0
            ? subject.name.slice(0, 4).toUpperCase()
            : 'NOTA';

          return {
            id: note.id,
            title: note.title || 'Sin título',
            timeOrDate: dateStr,
            details: subject
              ? `${subject.name}${cleanSnippet ? ' • ' + cleanSnippet : ''}`
              : (cleanSnippet || 'Apunte universitario'),
            color: subject ? subject.color : note.subjectId === '' ? PERSONAL_COLOR : '#10b981',
            icon: androidSubjectIconResource(subject ? subject.icon : note.subjectId === '' ? PERSONAL_ICON : undefined),
            badge,
            isToday: false,
          };
        });

      // Agrupar clases por cada día de la semana (1 = Lunes ... 7 = Domingo) para el Widget de Horario por Día
      const scheduleByDay: Record<number, WidgetRow[]> = {};
      for (let dayNum = 1; dayNum <= 7; dayNum++) {
        const daySlots = slots
          .filter((s) => s.dayOfWeek === dayNum)
          .sort((a, b) => a.startTime.localeCompare(b.startTime));

        scheduleByDay[dayNum] = daySlots.map((slot) => {
          const subject = subjectMap.get(slot.subjectId);
          const professorId = slot.professorId || subject?.professorId;
          const prof = professorId ? professorMap.get(professorId) : undefined;
          const isToday = dayNum === todayDay;

          const detailsParts: string[] = [];
          if (slot.classroom) {
            detailsParts.push(classroomLabel(slot.classroom));
          } else if (slot.building) {
            detailsParts.push(slot.building);
          } else if (subject?.classroomDefault) {
            detailsParts.push(classroomLabel(subject.classroomDefault));
          }

          if (prof) {
            detailsParts.push(prof.name);
          }

          const badge = isToday
            ? 'HOY'
            : (SHORT_DAY_NAMES[slot.dayOfWeek] || 'CLASE').toUpperCase();

          return {
            id: slot.id,
            title: subject ? subject.name : 'Clase Universitaria',
            timeOrDate: formatTimeRange(slot.startTime, slot.endTime, timeFormat, ' - '),
            details: detailsParts.length > 0 ? detailsParts.join(' • ') : (isToday ? 'Clase de hoy' : DAY_NAMES[slot.dayOfWeek]),
            color: subject ? subject.color : '#3b82f6',
            icon: androidSubjectIconResource(subject?.icon),
            badge,
            isToday,
          };
        });
      }

      const payload = {
        theme: themePayload,
        schedule: scheduleData,
        notes: recentNotes,
        scheduleByDay,
        visibleDays,
        agenda: buildAgendaItems(events, subjectMap, timeFormat, now),
      };

      await WidgetBridge.updateWidgetData({
        dataJson: JSON.stringify(payload),
      });
    } catch (err) {
      console.warn('Error al sincronizar con el Widget de Android:', err);
    }
  }
}
