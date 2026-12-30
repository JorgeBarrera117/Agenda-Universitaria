/**
 * Piezas para dibujar los adornos de la foto de perfil (ADR 065). Cada adorno es una lista de trazos en
 * un lienzo de 32 × 32, con colores fijos: es un adorno, no parte de la interfaz. Los datos son simples
 * a propósito: la app nativa genera sus dibujos desde aquí (`tools/sync-avatar.mjs`), así las dos
 * versiones enseñan exactamente lo mismo.
 */
export interface AccessoryShape {
  /** piece: relleno con contorno y sombra. fill: relleno solo. line: trazo. */
  kind: 'piece' | 'fill' | 'line';
  d: string;
  color: string;
  /** Grosor del trazo (line). */
  width?: number;
  opacity?: number;
  /** Giro en grados alrededor de [cx, cy]. */
  rotate?: readonly [deg: number, cx: number, cy: number];
}

export const piece = (d: string, color: string): AccessoryShape => ({ kind: 'piece', d, color });
export const fill = (d: string, color: string, opacity?: number): AccessoryShape => ({ kind: 'fill', d, color, opacity });
export const line = (d: string, color: string, width: number, opacity?: number): AccessoryShape => ({ kind: 'line', d, color, width, opacity });

const n = (value: number): number => Math.round(value * 100) / 100;

export const oval = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${n(cx - rx)} ${n(cy)}A${rx} ${ry} 0 1 0 ${n(cx + rx)} ${n(cy)}A${rx} ${ry} 0 1 0 ${n(cx - rx)} ${n(cy)}Z`;

export const circle = (cx: number, cy: number, r: number): string => oval(cx, cy, r, r);

export const rect = (x: number, y: number, w: number, h: number, r: number): string =>
  `M${n(x + r)} ${n(y)}L${n(x + w - r)} ${n(y)}A${r} ${r} 0 0 1 ${n(x + w)} ${n(y + r)}L${n(x + w)} ${n(y + h - r)}A${r} ${r} 0 0 1 ${n(x + w - r)} ${n(y + h)}` +
  `L${n(x + r)} ${n(y + h)}A${r} ${r} 0 0 1 ${n(x)} ${n(y + h - r)}L${n(x)} ${n(y + r)}A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}Z`;

/** Estrella de [points] puntas: radio de las puntas y de los huecos. */
export function star(cx: number, cy: number, outer: number, inner: number, points = 5, rotation = 0): string {
  const at = (i: number) => {
    const angle = ((rotation - 90 + (i * 180) / points) * Math.PI) / 180;
    const r = i % 2 === 0 ? outer : inner;
    return `${n(cx + r * Math.cos(angle))} ${n(cy + r * Math.sin(angle))}`;
  };
  return `M${Array.from({ length: points * 2 }, (_, i) => at(i)).join('L')}Z`;
}

/** Corona de llamas: puntas curvas alrededor de un círculo, inclinadas [skew] grados. */
export function flames(cx: number, cy: number, outer: number, inner: number, points: number, skew = 0): string {
  const at = (deg: number, r: number) => {
    const angle = ((deg - 90) * Math.PI) / 180;
    return `${n(cx + r * Math.cos(angle))} ${n(cy + r * Math.sin(angle))}`;
  };
  const step = 360 / points;
  let d = `M${at(-step / 2, inner)}`;
  for (let i = 0; i < points; i += 1) {
    const mid = i * step;
    // Una punta larga y otra corta: así parece fuego y no un engranaje
    const reach = i % 2 === 0 ? outer : inner + (outer - inner) * 0.62;
    d += `Q${at(mid - step * 0.12, inner + (reach - inner) * 0.35)} ${at(mid + skew, reach)}`;
    d += `Q${at(mid + step * 0.34, inner + (reach - inner) * 0.45)} ${at(mid + step / 2, inner)}`;
  }
  return `${d}Z`;
}

/** Transforma un trazo hecho solo con coordenadas absolutas (M, L, C, Q, Z). */
function mapPoints(d: string, map: (x: number, y: number) => readonly [number, number]): string {
  return d.replace(/([MLCQ])([^MLCQZ]*)/g, (_, command: string, body: string) => {
    const values = (body.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const out: string[] = [];
    for (let i = 0; i < values.length; i += 2) {
      const [x, y] = map(values[i], values[i + 1]);
      out.push(`${n(x)} ${n(y)}`);
    }
    return command + out.join(' ');
  });
}

/** El mismo trazo al otro lado. */
export const mirror = (d: string): string => mapPoints(d, (x, y) => [32 - x, y]);
export const scaled = (d: string, k: number, dx: number, dy: number): string => mapPoints(d, (x, y) => [x * k + dx, y * k + dy]);

const PETAL = 'M0 0C-3.6 -3.8 -3.8 -9 -1.2 -11.2L0 -9.6L1.2 -11.2C3.8 -9 3.6 -3.8 0 0Z';
/** Flor de cinco pétalos con muesca. */
export function flower(cx: number, cy: number, r: number, petal: string, heart: string): AccessoryShape[] {
  const d = scaled(PETAL, r / 11.2, cx, cy);
  return [
    ...[0, 72, 144, 216, 288].map((deg): AccessoryShape => ({ ...piece(d, petal), rotate: [deg, cx, cy] })),
    fill(circle(cx, cy, n(r * 0.24)), heart),
  ];
}

const HEART = 'M0 9C-5 5 -6.5 1.5 -4 -0.5C-2.4 -1.7 -0.7 -0.8 0 0.6C0.7 -0.8 2.4 -1.7 4 -0.5C6.5 1.5 5 5 0 9Z';
export const heart = (cx: number, cy: number, k: number): string => scaled(HEART, k, cx, cy - 4 * k);

/** El mismo dibujo repetido girando alrededor del centro del lienzo. */
export const around = (shapes: readonly AccessoryShape[], degrees: readonly number[], cx = 16, cy = 16): AccessoryShape[] =>
  degrees.flatMap((deg) => shapes.map((shape): AccessoryShape => ({ ...shape, rotate: [deg, cx, cy] })));
