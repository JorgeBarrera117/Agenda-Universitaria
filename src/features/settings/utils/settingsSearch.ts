import { comparableName } from '../../../shared/utils/comparableName.ts';
import type { SettingsCategory } from './settingsMeta';

export interface SettingsSearchItem {
  /** Lo que se busca, con el mismo nombre que tiene en su página. */
  title: string;
  view: SettingsCategory;
  /** Otras palabras con las que se pide lo mismo («letra», «fondo», «huella»). */
  words: string;
  /** Solo existe en la app de Windows. */
  desktopOnly?: boolean;
}

/** Cada opción de Ajustes, para encontrarla sin saber en qué página está (ley de Hick). */
export const SETTINGS_SEARCH_ITEMS: readonly SettingsSearchItem[] = [
  { title: 'Foto, nombre y carrera', view: 'profile', words: 'perfil avatar cuenta usuario facultad' },
  { title: 'Meta del semestre', view: 'profile', words: 'perfil objetivo' },
  { title: 'Estado en la barra superior', view: 'profile', words: 'perfil frase conectividad en linea' },
  { title: 'Nombre del semestre', view: 'schedule', words: 'periodo ciclo lectivo' },
  { title: 'Vista del horario', view: 'schedule', words: 'semana semanal dia diaria' },
  { title: 'Días visibles', view: 'schedule', words: 'sabado domingo fin de semana horario' },
  { title: 'Cerrar el semestre', view: 'schedule', words: 'finalizar terminar archivar nuevo ciclo empezar' },
  { title: 'Avisos de clase', view: 'notifications', words: 'notificaciones recordatorio cuando minutos antes' },
  { title: 'Resumen del día', view: 'notifications', words: 'notificaciones avisos mañana hora' },
  { title: 'Sonido de los avisos', view: 'notifications', words: 'notificaciones tono tonos audio timbre silencio' },
  { title: 'Campus virtual', view: 'campus', words: 'moodle calendario ics enlace tareas importar' },
  { title: 'Clima y tu ciudad', view: 'weather', words: 'lluvia temperatura paraguas ubicacion pronostico' },
  { title: 'Modo claro u oscuro', view: 'appearance', words: 'tema noche dia luz automatico' },
  { title: 'Perfil de colores', view: 'appearance', words: 'tema elegante vivo tierra grafito' },
  { title: 'Modo Ultra Fluidez', view: 'appearance', words: 'lento rapido bateria rendimiento animaciones consumo' },
  { title: 'Paleta', view: 'colors', words: 'color colores tema crear propia' },
  { title: 'Colores de los apartados', view: 'colors', words: 'cabeceras secciones' },
  { title: 'Papel tapiz', view: 'wallpaper', words: 'fondo dibujo foto imagen color liso intensidad' },
  { title: 'Decoración de temporada', view: 'wallpaper', words: 'navidad nieve año nuevo fuegos artificiales' },
  { title: 'Acabado de tarjetas', view: 'cards', words: 'estilo cristal borde suave elevada transparente' },
  { title: 'Color y forma de los menús', view: 'menus', words: 'barra superior inferior capsula acoplado boton crear' },
  { title: 'Tamaño del texto', view: 'general', words: 'letra fuente grande pequeño accesibilidad' },
  { title: 'Formato de hora', view: 'general', words: '12 24 horas reloj am pm' },
  { title: 'Iniciar con Windows', view: 'general', words: 'arranque encender bandeja', desktopOnly: true },
  { title: 'Integración MCP (IA)', view: 'general', words: 'asistente inteligencia artificial claude antigravity token', desktopOnly: true },
  { title: 'Resolución de las fotos', view: 'media', words: 'calidad camara pizarra imagen espacio 720 1080' },
  { title: 'Guardar una copia', view: 'backup', words: 'respaldo exportar backup descargar seguridad' },
  { title: 'Restaurar una copia', view: 'backup', words: 'respaldo importar recuperar backup' },
  { title: 'Pasar datos al teléfono', view: 'backup', words: 'transferir qr wifi celular dispositivo', desktopOnly: true },
  { title: 'Bloqueo con PIN', view: 'security', words: 'huella contraseña clave privacidad seguridad' },
  { title: 'Código de recuperación', view: 'security', words: 'pin olvide perdi nuevo bloqueo' },
  { title: 'Permisos', view: 'permissions', words: 'camara microfono notificaciones' },
  { title: 'Buscar actualizaciones', view: 'about', words: 'version nueva actualizar descargar' },
  { title: 'Novedades de la versión', view: 'changelog', words: 'cambios historial nuevo' },
];

/** Las opciones que tienen todas las palabras escritas, sin importar tildes; primero las que lo dicen en el título. */
export function searchSettings(query: string, options: { desktop: boolean }): SettingsSearchItem[] {
  const words = comparableName(query).split(' ').filter(Boolean);
  if (words.length === 0) return [];
  const matches = (text: string) => words.every((word) => ` ${comparableName(text)}`.includes(` ${word}`));
  const available = SETTINGS_SEARCH_ITEMS.filter((item) => options.desktop || !item.desktopOnly);
  const byTitle = available.filter((item) => matches(item.title));
  return [...byTitle, ...available.filter((item) => !byTitle.includes(item) && matches(`${item.title} ${item.words}`))];
}
