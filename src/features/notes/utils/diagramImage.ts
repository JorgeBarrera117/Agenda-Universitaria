import { PAPER, diagramBounds, diagramPieces, type Measure } from './diagramGeometry';
import { describeDiagram, serializeDiagram, type Diagram } from './diagramModel';

/** Letra del dibujo: la del sistema, para que la imagen y la pantalla usen la misma sin descargar nada. */
export const DIAGRAM_FONT = "Roboto, 'Segoe UI', system-ui, Arial, sans-serif";
/** Lado mayor de la imagen (px): se lee ampliada y al imprimir sin pesar demasiado. */
const MAX_SIDE = 2000;
/** Ancho del texto de una hoja (px): un diagrama más pequeño no se estira hasta ocuparlo entero. */
const SHEET_WIDTH = 640;

let ruler: CanvasRenderingContext2D | null = null;
export const measureText: Measure = (text, px) => {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (!ruler) return text.length * px * 0.55;
  const font = `${px}px ${DIAGRAM_FONT}`;
  if (ruler.font !== font) ruler.font = font;
  return ruler.measureText(text).width;
};

/** Atributos de la imagen del apunte que muestra el diagrama. */
export interface DiagramImage {
  src: string;
  alt: string;
  diagram: string;
  /** % del ancho del texto con el que entra en el apunte. */
  width: number;
}

export function drawDiagram(diagram: Diagram): DiagramImage | null {
  const bounds = diagramBounds(diagram, measureText);
  const scale = Math.min(2, MAX_SIDE / Math.max(bounds.w, bounds.h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bounds.w * scale);
  canvas.height = Math.round(bounds.h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // Papel blanco: en el modo oscuro la tinta del diagrama no se vería sobre el fondo del apunte
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.translate(-bounds.x, -bounds.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const piece of diagramPieces(diagram, measureText)) {
    if (piece.type === 'text') {
      ctx.fillStyle = piece.color;
      ctx.font = `${piece.px}px ${DIAGRAM_FONT}`;
      ctx.fillText(piece.text, piece.x, piece.y);
      continue;
    }
    const path = new Path2D(piece.d);
    if (piece.fill) {
      ctx.fillStyle = piece.fill;
      ctx.fill(path);
    }
    if (piece.stroke) {
      ctx.strokeStyle = piece.stroke;
      ctx.lineWidth = piece.width ?? 1;
      ctx.setLineDash(piece.dash ? [...piece.dash] : []);
      ctx.stroke(path);
    }
  }
  return {
    src: canvas.toDataURL('image/png'),
    alt: describeDiagram(diagram),
    diagram: serializeDiagram(diagram),
    width: Math.min(100, Math.max(35, Math.round((bounds.w / SHEET_WIDTH) * 100))),
  };
}
