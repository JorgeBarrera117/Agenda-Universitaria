import type { ToolbarSection } from '../types/editorToolbar';

/**
 * Para qué sirve cada opción, en una frase corta: sale en la ayuda de los botones (PC) y en el buscador
 * de opciones. Las que ya lo dicen todo con su nombre no llevan frase.
 */
const HELP: Record<string, string> = {
  paste: 'Pega solo el texto, con la letra de tu apunte. Con Ctrl+V conserva el formato de origen.',
  cut: 'Quita lo elegido y lo guarda para pegarlo en otro sitio.',
  copy: 'Guarda lo elegido para pegarlo en otro sitio.',
  painter: 'Copia el aspecto de un texto y se lo pone al siguiente que elijas.',
  font: 'Cambia el tipo de letra.',
  size: 'Cambia el tamaño de letra de lo elegido.',
  grow: 'Pasa al tamaño de letra siguiente.',
  shrink: 'Pasa al tamaño de letra anterior.',
  clear: 'Deja el texto elegido como texto normal.',
  strike: 'Una raya sobre el texto, para lo que ya no vale.',
  subscript: 'Letra pequeña abajo, como en H₂O.',
  superscript: 'Letra pequeña arriba, como en x².',
  case: 'Pasa lo elegido a mayúsculas, minúsculas o tipo título.',
  code: 'Letra de ancho fijo, para una orden o una variable.',
  highlight: 'Pinta el fondo del texto, como un marcador.',
  color: 'Cambia el color de la letra.',
  bullet: 'Empieza cada renglón con un punto.',
  ordered: 'Numera los renglones: 1, 2, 3…',
  tasks: 'Casillas para marcar lo que ya hiciste.',
  outdent: 'Mueve el párrafo hacia la izquierda. En una lista, sube de nivel.',
  indent: 'Mueve el párrafo hacia la derecha. En una lista, baja de nivel.',
  marks: 'Muestra dónde termina cada párrafo. No se imprime.',
  'align-justify': 'Empareja los dos bordes del texto.',
  spacing: 'El espacio entre un renglón y otro.',
  find: 'Busca una palabra en este apunte.',
  replace: 'Cambia una palabra por otra en todo el apunte.',
  'select-all': 'Elige todo el apunte.',
  'block-h1': 'Para el tema. Sale en la tabla de contenido.',
  'block-h2': 'Para una parte del tema. Sale en la tabla de contenido.',
  'block-h3': 'Para una parte más pequeña.',
  'block-quote': 'Separa una frase o una definición del resto.',
  'block-code': 'Varias líneas de programación, tal como se escriben.',
  cover: 'Agrega al principio una portada con el nombre del apunte y la materia.',
  'blank-page': 'Agrega una hoja vacía donde está el cursor.',
  'page-break': 'Lo que sigue empieza en una hoja nueva.',
  table: 'Elige cuántas filas y columnas.',
  'ins-gallery': 'Pone fotos que ya tienes guardadas.',
  'ins-camera': 'Toma una foto y la pone en el apunte.',
  'ins-shape': 'Círculos, flechas, cuadros y otras figuras.',
  'ins-diagram': 'Une cuadros y figuras con flechas o líneas.',
  'ins-voice': 'Graba un audio y lo deja en el apunte.',
  'paste-image': 'Pone la foto que copiaste.',
  link: 'Convierte el texto en un enlace a una página.',
  date: 'Escribe una fecha elegida en el calendario.',
  divider: 'Una raya de lado a lado para separar partes.',
  'page-numbers': 'Numera las hojas al imprimir y en la vista de hoja.',
  formula: 'Fracciones, raíces, integrales y más.',
  symbol: 'Letras griegas, flechas y signos de matemáticas.',
  margins: 'El espacio en blanco en los bordes de la hoja.',
  pagesize: 'Carta o A4.',
  paragraph: 'Sangrías y espacio antes y después del párrafo.',
  toc: 'Hace un índice con los títulos del apunte.',
  'apa-format': 'Pone la letra, los márgenes y el interlineado de las normas APA.',
  'apa-cover': 'Agrega una portada con normas APA.',
  'apa-new-ref': 'Llena los datos de un libro o una página y la cita se escribe sola.',
  'apa-references': 'Te lleva a la lista de referencias. Si no existe, la crea.',
  'apa-sort': 'Ordena tus referencias por el apellido del autor.',
  'apa-hanging': 'Mete hacia adentro todo menos el primer renglón, como piden las referencias.',
  'table-cells': 'Agrega o quita filas y columnas.',
  'row-before': 'Agrega una fila encima de la del cursor.',
  'row-add': 'Agrega una fila debajo de la del cursor.',
  'col-before': 'Agrega una columna a la izquierda de la del cursor.',
  'col-add': 'Agrega una columna a la derecha de la del cursor.',
  'row-del': 'Borra la fila del cursor, con lo que tiene escrito.',
  'col-del': 'Borra la columna del cursor, con lo que tiene escrito.',
  'table-size': 'El ancho y el alto de la celda y de la tabla.',
  'equal-cols': 'Deja todas las columnas con el mismo ancho.',
  'equal-rows': 'Deja todas las filas con el mismo alto.',
  'clear-sizes': 'Vuelve a los anchos y altos de siempre.',
  'table-place': 'A qué lado va la tabla, con texto al lado, más arriba o más abajo.',
  'table-beside': 'El texto pasa junto a la tabla en vez de seguir debajo.',
  shade: 'Pinta el fondo de una celda, una fila o una columna.',
  'header-row': 'Resalta la primera fila, la de los títulos.',
  merge: 'Junta varias celdas en una sola.',
  'merge-left': 'Junta esta celda con la de al lado.',
  'merge-up': 'Junta esta celda con la de encima.',
  'merge-right': 'Junta esta celda con la de al lado.',
  'merge-down': 'Junta esta celda con la de debajo.',
  split: 'Separa una celda que antes uniste.',
  'table-del': 'Borra la tabla completa, con lo que tiene escrito.',
  sheet: 'Se ve en hojas, como saldrá impreso.',
  focus: 'Solo el título y el texto, sin distracciones.',
  'nav-panel': 'Lista de títulos al lado, para saltar de uno a otro.',
  ruler: 'La regla de centímetros encima de la hoja.',
  paper: 'Escribe sobre blanco, aunque la app esté en modo oscuro.',
  'zoom-100': 'La hoja a su tamaño real.',
  'zoom-page': 'Aleja hasta que se ve la hoja completa.',
  'zoom-width': 'Acerca hasta que la hoja llena la ventana.',
  share: 'Envía el apunte a otra persona que use la app.',
  docx: 'Guarda el apunte como documento de Word.',
  md: 'Guarda el apunte como texto simple con marcas.',
  print: 'Imprime el apunte o lo guarda como PDF.',
  // «Formato de imagen»: mismos nombres que en el texto, pero otra cosa
  'formato/size': 'Qué parte del ancho del texto ocupa.',
  'formato/copy': 'Copia la foto para pegarla aquí o en otra app.',
  'formato/cut': 'Quita la foto y la guarda para pegarla en otro sitio.',
  'formato/beside': 'El texto pasa junto a la foto en vez de seguir debajo.',
  'formato/move': 'Tócalo y luego toca en el texto el sitio nuevo.',
  'formato/edit': 'Recorta, gira, dibuja o escribe encima.',
  'formato/zoom': 'La abre en grande, sin cambiar su tamaño en el apunte.',
};

export function optionHelp(section: ToolbarSection, id: string): string | undefined {
  // Las alineaciones, «copiar», «tamaño»… de la foto no son las del texto
  return HELP[`${section}/${id}`] ?? (section === 'formato' ? undefined : HELP[id]);
}

const SHORTCUT = /^(?:(?:Ctrl|Alt|Mayús)\s?\+\s?)+\S+$/;

/** Lo que dice la ayuda de un botón: «Negrita (Ctrl+B)» → nombre y atajo por separado. */
export function tipParts(label: string, help?: string): { name: string; keys?: string } {
  const match = /^(.+) \((.+)\)$/.exec(label);
  if (!match) return { name: label };
  if (SHORTCUT.test(match[2])) return { name: match[1], keys: match[2] };
  // La aclaración entre paréntesis sobra cuando hay una frase que lo explica mejor
  return { name: help ? match[1] : label };
}

/** Atributos que lee la ayuda de la barra (ToolbarTip): así vale para cualquier botón, sin envolverlo. */
export function tipProps(label: string, help?: string, offReason?: string): Record<`data-tip${string}`, string | undefined> {
  const { name, keys } = tipParts(label, help);
  return { 'data-tip': name, 'data-tip-keys': keys, 'data-tip-help': help, 'data-tip-off': offReason };
}

/** Un botón apagado siempre dice por qué. */
export function offWhen(off: boolean, reason: string): { disabled: boolean; offReason?: string } {
  return off ? { disabled: true, offReason: reason } : { disabled: false };
}
