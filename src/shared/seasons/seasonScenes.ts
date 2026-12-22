import { seededRandom } from './seededRandom.ts';

/**
 * Los dibujos de cada temporada, separados de React y del reloj: reciben el tiempo y pintan ese
 * instante. Como la posición sale solo del tiempo, pausar es dejar de sumar tiempo y al seguir nada
 * salta de sitio.
 */
export interface SceneFrame {
  /** Segundos de animación (no avanza en pausa). */
  time: number;
  /** Tamaño del lienzo en px de pantalla. */
  width: number;
  height: number;
  /** Color del tema, ya resuelto ('rgb(…)'). */
  color: string;
}

export type SeasonScene = (ctx: CanvasRenderingContext2D, frame: SceneFrame) => void;

const TURN = Math.PI * 2;

// ─── Nieve de Navidad ────────────────────────────────────────────────────────

const FLAKE_COUNT = 30;

/** El ícono Snowflake de Lucide (cuadro de 24 × 24), para que el copo no parezca un punto. */
const FLAKE_ICON_SIZE = 24;
const FLAKE_PATHS = [
  'm10 20-1.25-2.5L6 18',
  'M10 4 8.75 6.5 6 6',
  'm14 20 1.25-2.5L18 18',
  'm14 4 1.25 2.5L18 6',
  'm17 21-3-6h-4',
  'm17 3-3 6 1.5 3',
  'M2 12h6.5L10 9',
  'm20 10-1.5 2 1.5 2',
  'M22 12h-6.5L14 15',
  'm4 10 1.5 2L4 14',
  'm7 21 3-6-1.5-3',
  'm7 3 3 6h4',
];

export interface Flake {
  /** De 0 a 1 sobre el ancho. */
  x: number;
  size: number;
  duration: number;
  /** Parte de la caída que ya lleva al empezar: al abrir la app ya está nevando. */
  offset: number;
  drift: number;
  spin: number;
  opacity: number;
}

export function createFlakes(): Flake[] {
  const random = seededRandom(2512);
  return Array.from({ length: FLAKE_COUNT }, (_, i) => {
    const scale = random();
    return {
      x: random(),
      // De 9 a 16 px: con menos, el dibujo del copo no se distingue de un punto
      size: 9 + scale * 7,
      duration: 11 + random() * 13,
      offset: random(),
      drift: (random() - 0.5) * 80,
      // Gira media o una vuelta en la caída, hacia un lado u otro
      spin: ((i % 2 === 0 ? 1 : -1) * (180 + (i % 3) * 90) * Math.PI) / 180,
      opacity: Math.min(0.85, 0.45 + random() * 0.4),
    };
  });
}

/** Dónde está un copo en ese instante: cae de un poco más arriba a un poco más abajo de la ventana. */
export function flakeAt(flake: Flake, { time, width, height }: Pick<SceneFrame, 'time' | 'width' | 'height'>) {
  const progress = (time / flake.duration + flake.offset) % 1;
  return {
    x: flake.x * width + flake.drift * progress,
    y: (-0.12 + 1.24 * progress) * height,
    angle: flake.spin * progress,
  };
}

export function createSnowScene(): SeasonScene {
  const flakes = createFlakes();
  const shape = new Path2D();
  FLAKE_PATHS.forEach((path) => shape.addPath(new Path2D(path)));

  return (ctx, frame) => {
    ctx.strokeStyle = frame.color;
    ctx.lineWidth = 2.25;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const flake of flakes) {
      const { x, y, angle } = flakeAt(flake, frame);
      const scale = flake.size / FLAKE_ICON_SIZE;
      ctx.save();
      ctx.globalAlpha = flake.opacity;
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.translate(-FLAKE_ICON_SIZE / 2, -FLAKE_ICON_SIZE / 2);
      ctx.stroke(shape);
      ctx.restore();
    }
  };
}

// ─── Año Nuevo ───────────────────────────────────────────────────────────────

/**
 * Colores festivos fijos (dorado, naranja, rosa y celeste); el quinto es el primario del tema.
 * Son adorno, no interfaz, y van detrás de las tarjetas.
 */
const FESTIVE_COLORS = ['#FFB300', '#FF7043', '#EC407A', '#26C6DA'];
const BURSTS = 5;
const RAYS = 12;
const EMBERS = 18;

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const between = (from: number, to: number, t: number) => from + (to - from) * t;

/** Un rayo del estallido según lo avanzado del ciclo (0 a 1), o null si en ese momento no se ve. */
export function sparkAt(progress: number): { distance: number; stretch: number; opacity: number } | null {
  if (progress < 0 || progress >= 0.2) return null;
  if (progress < 0.13) {
    const t = progress / 0.13;
    return { distance: easeOut(t), stretch: between(0.4, 1, easeOut(t)), opacity: Math.min(0.9, progress * 47) };
  }
  const t = (progress - 0.13) / 0.07;
  return { distance: between(1, 1.12, t), stretch: between(1, 0.6, t), opacity: 0.85 * (1 - t) };
}

/** Punto de luz difuminado: se dibuja una vez por color y luego solo se copia. */
function createGlow(color: string): HTMLCanvasElement {
  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  const ctx = glow.getContext('2d');
  if (!ctx) return glow;
  // El borde se desvanece con una máscara: así sirve cualquier formato de color del tema
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 64, 64);
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgb(0 0 0 / 1)');
  fade.addColorStop(0.35, 'rgb(0 0 0 / 0.55)');
  fade.addColorStop(1, 'rgb(0 0 0 / 0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return glow;
}

/**
 * Fuegos artificiales y chispas de fogata para el fin de año (la quema del año viejo).
 * - Cada estallido ocupa el primer tramo de su ciclo y luego espera. Como los ciclos duran distinto,
 *   las explosiones nunca coinciden igual.
 * - Las chispas suben desde abajo, como de una fogata.
 */
export function createFireworksScene(): SeasonScene {
  const random = seededRandom(3112);
  const bursts = Array.from({ length: BURSTS }, (_, i) => ({
    x: 0.08 + random() * 0.84,
    y: 0.08 + random() * 0.52,
    radius: 46 + random() * 44,
    cycle: 6.5 + random() * 5,
    delay: random() * 6,
    color: FESTIVE_COLORS[i] ?? null,
  }));
  const embers = Array.from({ length: EMBERS }, () => ({
    x: random(),
    size: 2.5 + random() * 3,
    duration: 6 + random() * 7,
    offset: random(),
    drift: (random() - 0.5) * 120,
    color: random() > 0.5 ? '#FFB300' : '#FF7043',
  }));

  const glows = new Map<string, HTMLCanvasElement>();
  const glowOf = (color: string) => {
    let glow = glows.get(color);
    if (!glow) glows.set(color, (glow = createGlow(color)));
    return glow;
  };
  const drawGlow = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, size: number, opacity: number) => {
    ctx.globalAlpha = opacity;
    ctx.drawImage(glowOf(color), x - size / 2, y - size / 2, size, size);
  };

  return (ctx, { time, width, height, color: themeColor }) => {
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    for (const burst of bursts) {
      if (time < burst.delay) continue;
      const progress = ((time - burst.delay) / burst.cycle) % 1;
      const spark = sparkAt(progress);
      if (!spark) continue;
      const color = burst.color ?? themeColor;
      const x = burst.x * width;
      const y = burst.y * height;
      if (progress < 0.12) {
        const t = progress / 0.12;
        drawGlow(ctx, color, x, y, between(28, 76, easeOut(t)), 0.6 * (1 - t));
      }
      const reach = burst.radius * spark.distance;
      const length = 7 * spark.stretch;
      ctx.globalAlpha = spark.opacity;
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let ray = 0; ray < RAYS; ray++) {
        const angle = (ray / RAYS) * TURN;
        ctx.moveTo(x + Math.sin(angle) * (reach - length / 2), y - Math.cos(angle) * (reach - length / 2));
        ctx.lineTo(x + Math.sin(angle) * (reach + length / 2), y - Math.cos(angle) * (reach + length / 2));
      }
      ctx.stroke();
    }
    for (const ember of embers) {
      const progress = easeOut((time / ember.duration + ember.offset) % 1);
      const x = ember.x * width + ember.drift * progress;
      const y = height + 8 - 0.62 * height * progress;
      const size = ember.size * between(1, 0.3, progress);
      const opacity = progress < 0.1 ? progress * 8.5 : 0.85 * (1 - (progress - 0.1) / 0.9);
      drawGlow(ctx, ember.color, x, y, size + 10, opacity * 0.7);
      ctx.globalAlpha = opacity;
      ctx.fillStyle = ember.color;
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, TURN);
      ctx.fill();
    }
  };
}
