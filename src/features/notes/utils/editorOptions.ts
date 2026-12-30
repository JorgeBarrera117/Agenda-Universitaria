import type { EditorCommand, ToolbarAction, ToolbarGroup, ToolbarSection } from '../types/editorToolbar';
import { optionHelp } from './optionHelp.ts';

/** Panel de opciones del editor: todo lo que hace la barra, por su nombre y con buscador. */

export interface EditorOption {
  /** Única en el panel (el mismo `id` puede salir en dos apartados: copiar texto y copiar foto). */
  key: string;
  id: string;
  name: string;
  /** Lo que va entre paréntesis o tras los dos puntos: el atajo, el valor actual o una aclaración. */
  detail: string;
  section: ToolbarSection;
  sectionLabel: string;
  group: string;
  icon: ToolbarAction['icon'];
  run: () => void;
  isActive?: boolean;
  disabled?: boolean;
  offReason?: string;
  /** Para qué sirve, en una frase. */
  help?: string;
  danger?: boolean;
  menuTrigger?: boolean;
  /** Franja de color bajo el ícono, cuando la opción está entre las favoritas de la barra. */
  indicatorColor?: ToolbarAction['indicatorColor'];
  indicatorHex?: string;
}

/** Otras palabras con las que un estudiante buscaría cada opción. */
const SYNONYMS: Record<string, string> = {
  bold: 'negrilla grueso resaltar',
  italic: 'inclinada letra',
  underline: 'raya debajo',
  strike: 'rayar tachar',
  highlight: 'marcador resaltador color fondo pintar subrayar',
  color: 'pintar letra',
  bullet: 'puntos lista',
  ordered: 'numeros enumerar lista 123',
  tasks: 'casillas checklist pendientes marcar',
  indent: 'tabulacion mover derecha',
  outdent: 'tabulacion mover izquierda',
  'align-left': 'alineacion texto',
  'align-center': 'alineacion medio texto',
  'align-right': 'alineacion texto',
  'align-justify': 'alineacion parejo texto',
  spacing: 'espacio renglones lineas separacion',
  subscript: 'abajo quimica formula pequeño',
  superscript: 'arriba potencia exponente elevado pequeño',
  case: 'mayus minus aa',
  code: 'programacion',
  font: 'letra tipografia',
  size: 'letra grande pequeño agrandar achicar ancho',
  clear: 'limpiar quitar formato normal',
  painter: 'brocha pincel',
  find: 'encontrar palabra texto lupa',
  replace: 'cambiar palabra texto',
  'block-paragraph': 'parrafo',
  'block-h1': 'encabezado titulo grande tema',
  'block-h2': 'encabezado subtitulo tema',
  'block-h3': 'encabezado subtitulo tema',
  'block-quote': 'comillas frase',
  'block-code': 'programacion',
  'ins-camera': 'imagen tomar fotografia',
  'ins-gallery': 'foto fotografia insertar subir',
  'ins-shape': 'figura circulo cuadrado rectangulo flecha triangulo dibujo',
  'ins-diagram': 'esquema mapa conceptual mental ideas flujo flecha linea unir relacionar conectar objetos cuadro organigrama proceso',
  'ins-voice': 'audio grabar grabacion microfono',
  'paste-image': 'foto portapapeles',
  table: 'cuadro cuadricula filas columnas celdas',
  formula: 'ecuacion matematica integral raiz fraccion latex',
  link: 'enlace vinculo pagina web url internet',
  symbol: 'simbolos griego pi flecha matematica especial',
  date: 'dia hoy calendario',
  divider: 'separador raya horizontal',
  'page-break': 'hoja nueva separar',
  'blank-page': 'hoja vacia',
  margins: 'bordes hoja espacio',
  pagesize: 'hoja papel carta a4 oficio',
  'page-numbers': 'numerar hojas pie',
  paragraph: 'sangria espacio antes despues',
  toc: 'indice contenido',
  'apa-format': 'normas trabajo',
  'apa-cover': 'caratula primera pagina',
  cover: 'caratula primera pagina',
  'apa-new-ref': 'bibliografia cita libro fuente',
  'apa-references': 'bibliografia fuentes',
  'apa-hanging': 'bibliografia',
  'apa-sort': 'alfabetico bibliografia',
  sheet: 'pagina word hoja',
  focus: 'pantalla completa concentrar',
  share: 'enviar whatsapp',
  print: 'pdf papel impresora',
  docx: 'word descargar guardar',
  md: 'markdown descargar guardar',
  export: 'word pdf descargar guardar compartir enviar imprimir',
  shade: 'color fondo celda pintar',
  'table-size': 'ancho alto medida agrandar achicar redimensionar estirar columna fila grande pequeña',
  'equal-cols': 'mismo ancho distribuir repartir tamaño medida',
  'equal-rows': 'mismo alto distribuir repartir tamaño medida',
  'clear-sizes': 'tamaño ancho alto normal restablecer',
  'table-left': 'mover tabla posicion lugar alinear',
  'table-center': 'mover tabla posicion lugar alinear centrar',
  'table-right': 'mover tabla posicion lugar alinear',
  'table-beside': 'rodear ajuste texto junto tabla',
  'table-up': 'mover tabla posicion lugar arriba',
  'table-down': 'mover tabla posicion lugar abajo',
  merge: 'unir juntar',
  'merge-left': 'combinar juntar celdas izquierda',
  'merge-up': 'combinar juntar celdas arriba',
  'merge-right': 'combinar juntar celdas',
  'merge-down': 'combinar juntar celdas abajo',
  'row-del': 'eliminar borrar',
  'col-del': 'eliminar borrar',
  'row-add': 'insertar nueva mas',
  'row-before': 'insertar nueva mas',
  'col-add': 'insertar nueva mas',
  'col-before': 'insertar nueva mas',
  'table-del': 'borrar quitar',
  split: 'separar partir',
  beside: 'rodear ajuste texto',
  edit: 'recortar girar dibujar cambiar',
  zoom: 'ver grande',
};

/** «Negrita (Ctrl+B)» → nombre y aclaración por separado; «Fuente: Con serifa» igual. */
export function splitLabel(label: string): { name: string; detail: string } {
  const match = /^(.+?)(?:: (.+)| \((.+)\))$/.exec(label);
  return match ? { name: match[1], detail: match[2] ?? match[3] } : { name: label, detail: '' };
}

/** Nombre de una opción de archivo fuera de su apartado: «Word» solo no dice que exporta. */
export function fileCommandLabel(command: Pick<EditorCommand, 'id' | 'label'>): string {
  return command.id === 'docx' || command.id === 'md' ? `Exportar a ${command.label}` : command.label;
}

/** Las opciones de un apartado, en el orden de la barra. */
export function sectionOptions(section: { id: ToolbarSection; label: string }, groups: ToolbarGroup[]): EditorOption[] {
  /** Lo que está en un menú sale suelto, bajo el nombre de ese menú. */
  const spread = (action: ToolbarAction, group: string): { action: ToolbarAction; group: string }[] => {
    if (!action.menuActions) return [{ action, group }];
    const menu = splitLabel(action.shortLabel ?? action.label).name;
    return [...(action.menuOnly ? [] : [action]), ...action.menuActions].map((item) => ({ action: item, group: menu }));
  };
  return groups.flatMap((group) =>
    [...group.actions, ...(group.rows ?? []).flat()].flatMap((action) => spread(action, group.label)).map(({ action, group: groupName }) => {
      const { name, detail } = splitLabel(action.label);
      return {
        key: `${section.id}/${action.id}`,
        id: action.id,
        // En «Formato de imagen» el nombre corto es el valor (45 %), no el nombre
        name: section.id === 'formato' ? name : splitLabel(action.shortLabel ?? action.label).name,
        detail: detail || (action.shortLabel && section.id !== 'formato' && action.shortLabel !== name ? name : ''),
        section: section.id,
        sectionLabel: section.label,
        group: groupName,
        icon: action.icon,
        run: action.run,
        isActive: action.isActive,
        disabled: action.disabled,
        offReason: action.offReason,
        help: optionHelp(section.id, action.id),
        danger: action.danger,
        menuTrigger: action.menuTrigger,
        indicatorColor: action.indicatorColor,
        indicatorHex: action.indicatorHex,
      };
    })
  );
}

const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const words = (text: string): string[] => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Palabras que no ayudan a encontrar nada: «poner una foto en el apunte» busca «foto». */
const FILLER = new Set(['a', 'al', 'como', 'con', 'de', 'del', 'el', 'en', 'hacer', 'la', 'las', 'lo', 'los', 'mi', 'para', 'poner', 'quiero', 'un', 'una', 'apunte']);

/** Busca por nombre y por sinónimos, sin tildes. Primero lo que empieza por lo escrito. */
export function searchOptions(options: readonly EditorOption[], query: string): EditorOption[] {
  const typed = words(query);
  const wanted = typed.filter((word, index) => !FILLER.has(word) || (index === typed.length - 1 && typed.length === 1));
  if (wanted.length === 0) return [];
  const phrase = fold(query).trim();
  const scored = options.flatMap((option, order) => {
    const nameWords = words(option.name);
    const otherWords = words(`${option.detail} ${option.help ?? ''} ${SYNONYMS[option.id] ?? ''} ${option.sectionLabel} ${option.group}`);
    let score = fold(option.name).startsWith(phrase) ? 4 : 0;
    for (const word of wanted) {
      if (nameWords.some((item) => item.startsWith(word))) score += 3;
      else if (otherWords.some((item) => item.startsWith(word))) score += 1;
      else return [];
    }
    return [{ option, score, order }];
  });
  return scored.sort((a, b) => b.score - a.score || a.order - b.order).map((item) => item.option);
}
