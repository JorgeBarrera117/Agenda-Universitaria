import { ArrowRight, Circle, RectangleHorizontal, Triangle } from 'lucide-react';

/** Formas del apunte: se guardan como imágenes PNG para verse igual en la web, en Android y al exportar. */

export const SHAPES = [
  { id: 'rectangle', label: 'Rectángulo', icon: RectangleHorizontal },
  { id: 'circle', label: 'Círculo', icon: Circle },
  { id: 'triangle', label: 'Triángulo', icon: Triangle },
  { id: 'arrow', label: 'Flecha', icon: ArrowRight },
] as const;

/** Colores del contenido: la forma conserva el suyo cuando cambia el tema o se exporta. */
export const SHAPE_COLORS = [
  { label: 'Tinta', value: '#334155' },
  { label: 'Azul', value: '#3569a6' },
  { label: 'Verde', value: '#3c7656' },
  { label: 'Ocre', value: '#a46b25' },
  { label: 'Terracota', value: '#9c5046' },
  { label: 'Violeta', value: '#765b9c' },
] as const;

export type ShapeKind = (typeof SHAPES)[number]['id'];
export type ShapeColor = (typeof SHAPE_COLORS)[number]['value'];

export interface Shape {
  kind: ShapeKind;
  color: ShapeColor;
}

/** Atributos de la imagen que dibuja la forma. */
export interface ShapeImage {
  src: string;
  alt: string;
  shape: string;
}

/** Lee «flecha:#3569a6» de una imagen del apunte; null si no es una forma conocida. */
export function parseShape(value: unknown): Shape | null {
  if (typeof value !== 'string') return null;
  const [kind, color] = value.split(':');
  const match = SHAPES.find((shape) => shape.id === kind);
  const paint = SHAPE_COLORS.find((item) => item.value === color);
  return match && paint ? { kind: match.id, color: paint.value } : null;
}

export function drawShape({ kind, color }: Shape): ShapeImage | null {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = kind === 'rectangle' || kind === 'arrow' ? 224 : 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = color;
  ctx.scale(canvas.width, canvas.height);
  ctx.beginPath();
  switch (kind) {
    case 'rectangle':
      ctx.rect(0, 0, 1, 1);
      break;
    case 'circle':
      ctx.arc(0.5, 0.5, 0.5, 0, Math.PI * 2);
      break;
    case 'triangle':
      ctx.moveTo(0.5, 0);
      ctx.lineTo(1, 1);
      ctx.lineTo(0, 1);
      break;
    case 'arrow':
      ctx.moveTo(0, 0.3);
      ctx.lineTo(0.57, 0.3);
      ctx.lineTo(0.57, 0);
      ctx.lineTo(1, 0.5);
      ctx.lineTo(0.57, 1);
      ctx.lineTo(0.57, 0.7);
      ctx.lineTo(0, 0.7);
      break;
  }
  ctx.closePath();
  ctx.fill();
  return { src: canvas.toDataURL('image/png'), alt: SHAPES.find((item) => item.id === kind)?.label ?? 'Forma', shape: `${kind}:${color}` };
}
