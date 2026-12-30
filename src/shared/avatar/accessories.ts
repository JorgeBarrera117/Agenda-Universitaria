import { around, circle, fill, flames, flower, heart, line, mirror, oval, piece, rect, scaled, star, type AccessoryShape } from './accessoryArt.ts';

/** Temas del selector, en el orden en que se enseñan. */
export const ACCESSORY_GROUPS = [
  { id: 'classic', label: 'Clásicos' },
  { id: 'ninja', label: 'Ninjas y samuráis' },
  { id: 'adventure', label: 'Piratas y aventura' },
  { id: 'magic', label: 'Magia' },
  { id: 'spirit', label: 'Espíritus' },
  { id: 'power', label: 'Poder y batalla' },
  { id: 'school', label: 'Vida escolar' },
  { id: 'manga', label: 'Gestos de manga' },
] as const;

export type AccessoryGroup = (typeof ACCESSORY_GROUPS)[number]['id'];

export interface AvatarAccessory {
  id: string;
  label: string;
  group: AccessoryGroup;
  /** Detrás de la foto (alas, aura…); si no, encima. */
  back?: boolean;
  /** Medidas sobre una foto de 36 × 36: lado del dibujo, centro respecto al centro de la foto y giro. */
  size: number;
  x: number;
  y: number;
  rotate?: number;
  art: readonly AccessoryShape[];
}

const RED = '#E53935';
const GOLD = '#FFC107';
const WHITE = '#FAFAFA';
const INK = '#263238';
const both = (d: string, color: string): AccessoryShape[] => [piece(d, color), piece(mirror(d), color)];
const bothFill = (d: string, color: string): AccessoryShape[] => [fill(d, color), fill(mirror(d), color)];

const HEADBAND = 'M5 17C5 2.5 27 2.5 27 17';
const headphones = (cups: string, pads: string): AccessoryShape[] => [
  line(HEADBAND, '#000000', 3.6, 0.16),
  line(HEADBAND, '#37474F', 2.6),
  line('M7.2 10.6C9 7.4 12.2 6.2 16 6.2', '#FFFFFF', 0.8, 0.4),
  piece(rect(1.4, 14, 6.2, 10.5, 2.8), cups),
  piece(rect(24.4, 14, 6.2, 10.5, 2.8), cups),
  fill(rect(5.6, 15.4, 2, 7.7, 1), pads),
  fill(rect(24.4, 15.4, 2, 7.7, 1), pads),
];

/**
 * Adornos de la foto de perfil (ADR 065). Son dibujos propios: guiños a sombreros, objetos y gestos
 * típicos del anime y el manga, sin logos, símbolos, nombres ni personajes de ninguna serie.
 */
export const AVATAR_ACCESSORIES: readonly AvatarAccessory[] = [
  // ---------------------------------------------------------------- Clásicos
  {
    id: 'party', label: 'Gorro de fiesta', group: 'classic', size: 24, x: -14, y: -20, rotate: -18,
    art: [
      piece('M16 3L26 27L6 27Z', '#FFB300'),
      line('M13.2 9.8L19.4 11.2M10.6 16L22 18.4M8.2 21.8L24.4 25', RED, 2),
      line('M5 27.5C10 29 22 29 27 27.5', '#FFFFFF', 2.4),
      piece(circle(16, 3.2, 2.8), '#FFFFFF'),
    ],
  },
  {
    id: 'santa', label: 'Gorro navideño', group: 'classic', size: 28, x: -13, y: -19, rotate: -16,
    art: [
      piece('M5 24C6 15 11 6 19 5C25 4.5 29 8 28.5 15L26 24Z', '#D32F2F'),
      line('M10 20C12 13 16 9 21 8', '#FFFFFF', 1.4, 0.25),
      piece(circle(28.5, 15.5, 3.4), '#FFFFFF'),
      piece(rect(2, 22, 27, 7, 3.5), '#FFFFFF'),
    ],
  },
  {
    id: 'holly', label: 'Acebo', group: 'classic', size: 24, x: -14, y: -14, rotate: -12,
    art: [
      piece(circle(16, 16, 15), '#FFFDF7'),
      piece(scaled('M11.5 13.5C9.6 13.6 8.6 12.4 7.2 12.6C7.6 11.4 6.6 10.5 5.2 10.4C5.9 9.4 5.3 8.2 3.8 7.8C5.4 6.9 7.3 7.6 8.2 6.7C8.4 8.1 9.7 8.4 10.2 9.6C9.5 10.5 11 11.8 11.5 13.5Z', 1.12, 2.56, 2.2), '#2E7D32'),
      piece(scaled('M12.5 13.5C14.4 13.6 15.4 12.4 16.8 12.6C16.4 11.4 17.4 10.5 18.8 10.4C18.1 9.4 18.7 8.2 20.2 7.8C18.6 6.9 16.7 7.6 15.8 6.7C15.6 8.1 14.3 8.4 13.8 9.6C14.5 10.5 13 11.8 12.5 13.5Z', 1.12, 2.56, 2.2), '#388E3C'),
      piece(circle(14.1, 19.2, 2.3), '#C62828'),
      piece(circle(17.9, 19.2, 2.3), '#C62828'),
      piece(circle(16, 22.3, 2.3), '#D32F2F'),
    ],
  },
  {
    id: 'crown', label: 'Corona', group: 'classic', size: 24, x: 0, y: -22,
    art: [
      piece('M4 25L5 10L11 17L16 6L21 17L27 10L28 25Z', GOLD),
      fill(rect(4, 22, 24, 4, 1), '#FFA000'),
      fill(circle(16, 19, 1.8), RED),
      fill(circle(10, 20, 1.4), '#1E88E5'),
      fill(circle(22, 20, 1.4), '#43A047'),
      fill(circle(5, 10, 1.5), '#FFE082'), fill(circle(16, 6, 1.5), '#FFE082'), fill(circle(27, 10, 1.5), '#FFE082'),
    ],
  },
  {
    id: 'bow', label: 'Lazo', group: 'classic', size: 20, x: -15, y: -15, rotate: -20,
    art: [
      ...both('M16 16C11 8 3 9 4 16C3 23 11 24 16 16Z', '#EC407A'),
      line('M8 13C10 14 12 15 14 16M24 13C22 14 20 15 18 16', '#AD1457', 1, 0.5),
      piece(circle(16, 16, 3.2), '#D81B60'),
    ],
  },
  {
    id: 'cat', label: 'Orejas de gato', group: 'classic', size: 34, x: 0, y: -16,
    art: [...both('M3 24L6 5L15 17Z', '#424242'), ...bothFill('M6.5 20L8 10L12.5 16.5Z', '#F48FB1')],
  },
  {
    id: 'flower-crown', label: 'Corona de flores', group: 'classic', size: 38, x: 0, y: -13,
    art: [
      line('M4 21C8 13.5 24 13.5 28 21', '#558B2F', 2),
      ...bothFill('M7.5 18C5 17.5 4 15.5 4.4 13.4C6.8 13.8 8.2 15.6 7.5 18Z', '#7CB342'),
      ...flower(5.2, 20.4, 3.6, '#FFCC80', '#EF6C00'),
      ...flower(26.8, 20.4, 3.6, '#FFCC80', '#EF6C00'),
      ...flower(10.2, 16.4, 4, '#CE93D8', '#FFF176'),
      ...flower(21.8, 16.4, 4, '#CE93D8', '#FFF176'),
      ...flower(16, 14.8, 4.8, '#F48FB1', '#FFF176'),
    ],
  },
  {
    id: 'laurel', label: 'Laurel', group: 'classic', back: true, size: 54, x: 0, y: 0,
    art: [
      line('M14 30C6 28.5 2.5 22 3 14', '#8D6E00', 0.8), line('M18 30C26 28.5 29.5 22 29 14', '#8D6E00', 0.8),
      ...[[-10, 2.8, 12], [-24, 3, 17], [-44, 4.6, 21.8], [-66, 7.6, 26], [-86, 12, 29]].flatMap(([deg, x, y]) => {
        const leaf = (cx: number, turn: number): AccessoryShape => ({ ...piece(scaled('M0 0C-2.4 -2 -2.4 -5.4 0 -7.6C2.4 -5.4 2.4 -2 0 0Z', 0.92, cx, y), '#FFCA28'), rotate: [turn, cx, y] });
        return [leaf(x, deg - 14), leaf(32 - x, -deg + 14)];
      }),
    ],
  },
  {
    id: 'rainbow', label: 'Arcoíris', group: 'classic', back: true, size: 56, x: 0, y: 0,
    art: [
      line('M1.8 20C1.8 -0.5 30.2 -0.5 30.2 20', '#EF5350', 1.7),
      line('M3.5 20C3.5 1.7 28.5 1.7 28.5 20', '#FFB300', 1.7),
      line('M5.2 20C5.2 4 26.8 4 26.8 20', '#66BB6A', 1.7),
      line('M6.9 20C6.9 6.2 25.1 6.2 25.1 20', '#42A5F5', 1.7),
      ...both('M1.5 24.5C-0.6 24.5 -0.6 20.8 1.8 20.9C2 17.8 6.4 17.4 7 20.2C9.8 19.6 10.6 24.5 7.6 24.5Z', '#FFFFFF'),
    ],
  },

  // ------------------------------------------------------- Ninjas y samuráis
  {
    id: 'ninja-band', label: 'Bandana ninja', group: 'ninja', size: 38, x: 0, y: -11,
    art: [
      piece('M27 15L31.5 24.5L29.5 25.5L26 18Z', '#1E3A5F'),
      piece('M28 16L28.8 27L26.8 27L26 18Z', '#26476F'),
      piece('M1.5 14.5C11 13 21 13 30.5 14.5L30.5 20.5C21 19 11 19 1.5 20.5Z', '#1E3A5F'),
      piece(rect(7.5, 12.5, 17, 9, 1.5), '#B0BEC5'),
      fill(rect(9, 13.5, 14, 1.4, 0.7), '#FFFFFF', 0.35),
      ...[[9.4, 14.4], [22.6, 14.4], [9.4, 19.6], [22.6, 19.6]].map(([x, y]) => fill(circle(x, y, 0.7), '#607D8B')),
      line('M12 16.2C13.5 15.2 14.5 17.2 16 16.2C17.5 15.2 18.5 17.2 20 16.2M12 18.6C13.5 17.6 14.5 19.6 16 18.6C17.5 17.6 18.5 19.6 20 18.6', '#455A64', 0.8),
    ],
  },
  {
    id: 'kabuto', label: 'Casco samurái', group: 'ninja', size: 40, x: 0, y: -19,
    art: [
      piece('M6 22C6 13 10 8.5 16 8.5C22 8.5 26 13 26 22Z', '#37474F'),
      line('M11.5 10C10 13 9.6 17 9.8 20.3M20.5 10C22 13 22.4 17 22.2 20.3', '#90A4AE', 0.7, 0.7),
      piece('M3 22.5C8 19.5 24 19.5 29 22.5L30.5 26C24 23 8 23 1.5 26Z', '#8E1B1B'),
      line('M4 23.6C9 21 23 21 28 23.6', GOLD, 0.8),
      piece('M15 16.5C8 14 4.5 9 5 2.5C7.5 8 11.5 11.5 16 12C20.5 11.5 24.5 8 27 2.5C27.5 9 24 14 17 16.5Z', GOLD),
      piece(circle(16, 14.6, 1.8), '#D32F2F'),
    ],
  },
  {
    id: 'kasa', label: 'Sombrero de ronin', group: 'ninja', size: 40, x: 0, y: -19,
    art: [
      piece('M1 23L16 8.5L31 23C26 25.6 6 25.6 1 23Z', '#D7B56D'),
      line('M16 8.5L6 24.2M16 8.5L11 24.8M16 8.5L16 25M16 8.5L21 24.8M16 8.5L26 24.2M4.5 20C11 21.6 21 21.6 27.5 20', '#9E7B32', 0.6, 0.55),
    ],
  },
  {
    id: 'shuriken', label: 'Estrella ninja', group: 'ninja', size: 19, x: 14, y: -14, rotate: 16,
    art: [
      piece(star(16, 16, 15, 4.8, 4), '#78909C'),
      fill('M16 1L16 16L12.6 12.6ZM31 16L16 16L19.4 12.6ZM16 31L16 16L19.4 19.4ZM1 16L16 16L12.6 19.4Z', '#CFD8DC'),
      piece(circle(16, 16, 2.6), '#37474F'),
    ],
  },
  {
    id: 'fox-mask', label: 'Máscara de zorro', group: 'ninja', size: 22, x: -16, y: -15, rotate: -18,
    art: [
      ...both('M7 8L5.5 1.5L12 4.5Z', '#FFFFFF'),
      piece('M6 6C10 3.2 22 3.2 26 6C29 12 26 22 16 28.5C6 22 3 12 6 6Z', WHITE),
      ...bothFill('M7 6L6.3 3L9.6 4.6Z', RED),
      line('M9 13L13 14.6M23 13L19 14.6', '#D32F2F', 1.5),
      fill('M16 6.5C14.8 8.5 15.2 10 16 11.2C16.8 10 17.2 8.5 16 6.5Z', RED),
      line('M7.5 18L11 18.6M7.8 20.5L11 20.4M24.5 18L21 18.6M24.2 20.5L21 20.4', RED, 0.8),
      fill(circle(16, 21.5, 0.9), '#212121'),
      line('M14.3 24C15.3 24.8 16.7 24.8 17.7 24', '#D32F2F', 0.9),
    ],
  },
  {
    id: 'katanas', label: 'Katanas cruzadas', group: 'ninja', back: true, size: 58, x: 0, y: 0,
    art: around(
      [
        piece('M15 21L15 -1L16.4 -4.4L17.2 -1L17.2 21Z', '#CFD8DC'),
        line('M15.8 20L15.8 -1', '#FFFFFF', 0.4, 0.9),
        piece(rect(13, 21, 6.2, 1.6, 0.8), GOLD),
        piece(rect(14.8, 22.6, 2.6, 11.4, 1), '#8E1B1B'),
        line('M14.9 24.6L17.3 26.4M14.9 27.6L17.3 29.4M14.9 30.6L17.3 32.4', GOLD, 0.6),
      ],
      [-45, 45],
    ),
  },

  // ------------------------------------------------------ Piratas y aventura
  {
    id: 'straw-hat', label: 'Sombrero de paja', group: 'adventure', size: 38, x: 0, y: -18, rotate: -6,
    art: [
      piece('M1 22C1 19 31 19 31 22C31 25.5 1 25.5 1 22Z', '#F2C94C'),
      piece('M7.5 21C7.5 12.5 11 8 16 8C21 8 24.5 12.5 24.5 21Z', '#F6D676'),
      piece('M7.6 17.2C12 16.3 20 16.3 24.4 17.2L24.5 21L7.5 21Z', '#2E7D32'),
      line('M10.5 12.5C14 11.4 18 11.4 21.5 12.5M4 22.4C11 23.6 21 23.6 28 22.4', '#B8901E', 0.7, 0.6),
    ],
  },
  {
    id: 'pirate-hat', label: 'Sombrero pirata', group: 'adventure', size: 38, x: 0, y: -17, rotate: -4,
    art: [
      piece('M1.5 24C3 13.5 8.5 9 12 10.8C13.5 4.5 18.5 4.5 20 10.8C23.5 9 29 13.5 30.5 24C22 20.2 10 20.2 1.5 24Z', INK),
      line('M2.4 22.6C10 18.8 22 18.8 29.6 22.6', GOLD, 1.3),
      line('M11.8 16.6L20.2 11.4M20.2 16.6L11.8 11.4', WHITE, 1.2),
      fill(circle(16, 12.8, 2.9), WHITE),
      fill(rect(14.5, 14.4, 3, 2.4, 0.7), WHITE),
      fill(circle(14.9, 13, 0.8), INK), fill(circle(17.1, 13, 0.8), INK),
    ],
  },
  {
    id: 'trainer-cap', label: 'Gorra de entrenador', group: 'adventure', size: 32, x: 0, y: -19, rotate: -8,
    art: [
      piece('M2 21.2C2 18.8 6.5 18.2 12 19.4L17 21.2L4.5 23.6C3 23.6 2 22.6 2 21.2Z', '#00695C'),
      piece('M6 21C6 12 10.5 6.5 17 6.5C23.5 6.5 28.5 12 28.5 21Z', WHITE),
      piece('M6 21C6 12 10.5 6.5 17 6.5C15 9 14.4 14 14.6 21Z', '#00897B'),
      fill(circle(17, 6.8, 1.3), '#00695C'),
    ],
  },
  {
    id: 'goggles', label: 'Gafas de aventura', group: 'adventure', size: 34, x: 0, y: -14,
    art: [
      piece('M1 13.5C11 12.6 21 12.6 31 13.5L31 18.5C21 17.6 11 17.6 1 18.5Z', '#5D4037'),
      ...[10, 22].flatMap((x) => [piece(circle(x, 16, 6.4), '#B8860B'), fill(circle(x, 16, 4.6), '#4FC3F7'), fill(circle(x - 1.7, 14.3, 1.3), '#FFFFFF', 0.6)]),
      fill(rect(15.2, 14.8, 1.6, 2.4, 0.6), '#8D6E63'),
    ],
  },
  {
    id: 'compass', label: 'Brújula', group: 'adventure', size: 19, x: -14, y: -14,
    art: [
      piece(circle(16, 16, 14.5), '#B8860B'),
      fill(circle(16, 16, 11.4), '#FFF8E1'),
      line('M16 6L16 8M16 24L16 26M6 16L8 16M24 16L26 16', '#8D6E63', 1.2),
      { ...fill('M16 7.4L18.6 16L13.4 16Z', RED), rotate: [32, 16, 16] },
      { ...fill('M16 24.6L13.4 16L18.6 16Z', '#546E7A'), rotate: [32, 16, 16] },
      fill(circle(16, 16, 1.5), INK),
    ],
  },
  {
    id: 'waves', label: 'Gran ola', group: 'adventure', back: true, size: 56, x: 0, y: 0,
    art: [
      piece(circle(16, 16, 12.2), '#1E88E5'),
      ...around(
        [
          piece('M9.6 6.4C10.6 1.4 16.6 -1.6 21.6 1.2C18.8 1.2 17.6 2.8 18.2 4.4C18.8 5.8 20.6 6 22 5.4L20 9L10.6 9Z', '#1E88E5'),
          line('M11.4 5.6C12.6 2.2 16 0.4 19.4 0.9', '#E3F2FD', 1),
        ],
        [0, 45, 90, 135, 180, 225, 270, 315],
      ),
      line(circle(16, 16, 11.2), '#90CAF9', 0.8),
      ...[[4, 1.6, 0.9], [30.6, 5.4, 0.8], [0.2, 27.2, 0.8], [27.6, 30.6, 0.9]].map(([x, y, r]) => piece(circle(x, y, r), '#E3F2FD')),
    ],
  },

  // ------------------------------------------------------------------- Magia
  {
    id: 'magic-tiara', label: 'Tiara mágica', group: 'magic', size: 28, x: 0, y: -20,
    art: [
      piece('M3.5 24C9 19 23 19 28.5 24L27.5 26.4C22 22.3 10 22.3 4.5 26.4Z', GOLD),
      ...both('M11.5 16.5C8.5 13.5 5.2 14.2 5.4 17.4C7.6 16.8 9.6 17.6 11.6 19.2Z', '#FFFFFF'),
      piece(heart(16, 16.4, 1), '#EC407A'),
      fill(circle(13.6, 14.6, 1), '#FFFFFF', 0.7),
      fill(circle(8, 21.6, 1.3), '#F48FB1'), fill(circle(24, 21.6, 1.3), '#F48FB1'),
    ],
  },
  {
    id: 'witch-hat', label: 'Sombrero de bruja', group: 'magic', size: 32, x: -13, y: -21, rotate: -14,
    art: [
      piece('M1 25C1 22.5 29 22.5 29 25C29 27.5 1 27.5 1 25Z', '#4527A0'),
      piece('M7 24C9 17 12 10 15 6C17 3 21 2 25 4C21.5 5 19.5 8 19.3 12C19.4 16 21 20 23 24Z', '#5E35B1'),
      piece('M8.2 20.6C13 20 18 20 21.8 20.6L22.6 23.6C17.5 23 12.5 23 7.4 23.6Z', GOLD),
      fill(star(15, 14, 2.8, 1.3), '#FFE082'),
    ],
  },
  {
    id: 'star-wand', label: 'Varita de estrella', group: 'magic', size: 24, x: 15, y: -14,
    art: [
      line('M5 29L16 15.5', '#000000', 3.4, 0.16),
      line('M5 29L16 15.5', '#F48FB1', 2.6),
      piece(star(20, 11, 10, 4.6, 5, 14), '#FFD54F'),
      piece(heart(20, 11.2, 0.62), '#EC407A'),
    ],
  },
  {
    id: 'moon', label: 'Luna y estrella', group: 'magic', size: 22, x: -14, y: -14, rotate: -10,
    art: [
      piece('M21 3.5C12 2.5 4.5 9 4.5 17C4.5 24.5 11 30 18.5 29C12.6 26.4 10 21.6 10.4 16C10.9 10.4 15 5.8 21 3.5Z', '#FFD54F'),
      line('M8 12C6.8 15 6.9 19 8.4 21.8', '#FFFFFF', 1, 0.6),
      piece(star(22, 15.5, 6, 2.7), '#FFF176'),
    ],
  },
  {
    id: 'grimoire', label: 'Libro de hechizos', group: 'magic', size: 20, x: 15, y: -13, rotate: 12,
    art: [
      piece(rect(5, 4, 22, 24, 2), '#4527A0'),
      fill(rect(7.5, 23.6, 18.5, 2.8, 1), '#FFF8E1'),
      fill(rect(5, 4, 4, 24, 1.6), '#311B92'),
      line('M11.5 7L24.5 7L24.5 20.6L11.5 20.6Z', GOLD, 0.8, 0.8),
      fill(star(18, 14, 5, 2.2, 6), GOLD),
      fill(circle(18, 14, 1.5), '#80DEEA'),
    ],
  },
  {
    id: 'magic-circle', label: 'Círculo mágico', group: 'magic', back: true, size: 56, x: 0, y: 0,
    art: [
      fill(circle(16, 16, 15.6), '#B39DDB', 0.35),
      line(circle(16, 16, 15.4), '#7E57C2', 0.9),
      line(circle(16, 16, 11.8), '#7E57C2', 0.7),
      ...around([line('M16 1.4L16 3.6', '#7E57C2', 0.7)], [15, 30, 60, 75, 105, 120, 150, 165, 195, 210, 240, 255, 285, 300, 330, 345]),
      ...around([piece(star(16, 2.6, 2.4, 1.1, 4), '#FFD54F')], [0, 90, 180, 270]),
      ...around([piece(circle(16, 2.6, 1.3), '#CE93D8')], [45, 135, 225, 315]),
    ],
  },
  {
    id: 'stars-orbit', label: 'Órbita estelar', group: 'magic', back: true, size: 58, x: 0, y: 0,
    art: [
      { ...line(oval(16, 16, 15.6, 6.4), '#5C6BC0', 1.5), rotate: [-24, 16, 16] },
      { ...line(oval(16, 16, 15.6, 6.4), '#9FA8DA', 0.5), rotate: [-24, 16, 16] },
      piece(circle(29.4, 8.6, 2.4), '#FF8A65'),
      piece(circle(2.6, 23.2, 1.7), '#4DB6AC'),
      piece(star(6.4, 5, 3.4, 1.5), '#FFD54F'),
      piece(star(17, 1.4, 2.2, 1), '#FFF176'),
      piece(star(26.6, 26.4, 2.8, 1.25), '#FFD54F'),
    ],
  },

  // --------------------------------------------------------------- Espíritus
  {
    id: 'fox-ears', label: 'Orejas de zorro', group: 'spirit', size: 34, x: 0, y: -17,
    art: [...both('M3 24L5 3L15 16Z', '#EF7C1A'), ...bothFill('M5 3L4.3 9.5L9 7.6Z', '#4E342E'), ...bothFill('M6.4 20L6.9 10L12.4 16.4Z', '#FFE0B2')],
  },
  {
    id: 'bunny-ears', label: 'Orejas de conejo', group: 'spirit', size: 34, x: 0, y: -23,
    art: [
      piece('M8 27C5 19 5 7 9 2.5C12.5 6.5 12.5 19 12.2 27Z', WHITE),
      piece('M19.8 27C19 19 20 9 24.2 4.6C28.2 7.6 26.6 18 24.2 27Z', WHITE),
      fill('M8.6 23.5C7.3 17.5 7.4 9.5 9.2 6C10.7 9.5 10.9 17.5 10.6 23.5Z', '#F8BBD0'),
      fill('M21.3 23.5C21 17.5 21.8 10.5 24 7.6C25.6 10.5 24.8 17.5 23 23.5Z', '#F8BBD0'),
    ],
  },
  {
    id: 'oni-horns', label: 'Cuernos de oni', group: 'spirit', size: 30, x: 0, y: -18,
    art: [
      ...both('M5 23C4.5 15.5 5.5 9 8.5 3.5C9.6 9.5 10.8 15 11.8 22Z', RED),
      line('M5.2 19.5L11.5 18.6M5.6 16L11 15.2M26.8 19.5L20.5 18.6M26.4 16L21 15.2', '#B71C1C', 0.9),
      line('M7.6 7C7.2 9 7 11 7 12.5M24.4 7C24.8 9 25 11 25 12.5', '#FFFFFF', 0.9, 0.5),
    ],
  },
  {
    id: 'dragon-horns', label: 'Cuernos de dragón', group: 'spirit', size: 40, x: 0, y: -15,
    art: [
      ...both('M7 12L1.2 10.6L5.4 7.4Z', '#00897B'),
      ...both('M12 25C5 21.5 2.6 13.5 6.4 3.5C7.4 10.5 10 15 15 18.5Z', '#26A69A'),
      line('M7 17.4L10 14.4M9.4 21L12.4 17.6M25 17.4L22 14.4M22.6 21L19.6 17.6', '#004D40', 0.9, 0.7),
      line('M6.4 7.5C5.6 10.5 5.6 13 6.2 15.4', '#FFFFFF', 0.8, 0.5),
    ],
  },
  {
    id: 'halo', label: 'Aureola', group: 'spirit', size: 30, x: 0, y: -22,
    art: [
      line(oval(16, 13, 13, 5.5), '#FFF59D', 4.4, 0.45),
      line(oval(16, 13.7, 12, 4.5), '#000000', 2.4, 0.14),
      line(oval(16, 13, 12, 4.5), GOLD, 2.4),
      line('M7.4 10.6C10 9.3 14 8.8 17.6 9', '#FFFFFF', 0.8, 0.7),
    ],
  },
  {
    id: 'spirit-flame', label: 'Fuego fatuo', group: 'spirit', size: 20, x: 15, y: -14, rotate: 8,
    art: [
      piece('M16 1.5C18 8 26.5 11 26.5 19.5C26.5 25.6 21.8 30 16 30C10.2 30 5.5 25.6 5.5 19.5C5.5 15 8.6 13 10.2 9.4C11.4 12 12.4 12.5 13.5 12C15 10 14.6 5 16 1.5Z', '#29B6F6'),
      fill('M16 12.5C17 16.8 21.6 18 21.6 22.5C21.6 25.9 19 28 16 28C13 28 10.4 25.9 10.4 22.5C10.4 19 15 17 16 12.5Z', '#E1F5FE'),
      fill(circle(13.8, 22.4, 1.2), '#01579B'), fill(circle(18.2, 22.4, 1.2), '#01579B'),
      line('M14.8 25C15.5 25.7 16.5 25.7 17.2 25', '#01579B', 0.8),
    ],
  },
  {
    id: 'fox-tails', label: 'Colas de zorro', group: 'spirit', back: true, size: 60, x: 0, y: 0,
    art: around(
      [
        piece('M16 17C10.8 12 10.6 3.6 16 -2.4C21.4 3.6 21.2 12 16 17Z', '#EF7C1A'),
        fill('M16 -2.4C14.6 -0.9 13.6 0.4 12.9 2C14 1.3 15 2.6 16 1.7C17 2.6 18 1.3 19.1 2C18.4 0.4 17.4 -0.9 16 -2.4Z', '#FFE0B2'),
      ],
      [-105, 105, -70, 70, -35, 35, 0],
    ),
  },
  {
    id: 'angel-wings', label: 'Alas de ángel', group: 'spirit', back: true, size: 64, x: 0, y: -3,
    art: [
      ...both('M10 25C4.5 24.8 1.6 21.6 0.4 16.4C1.8 17.4 2.8 17.7 4 17.6C1.6 14.6 0.4 10.6 0.8 5.6C2.2 7.6 3.4 8.6 4.8 9.2C3.8 6.6 3.8 4 4.6 1.6C7.6 6.6 12.6 8.6 14 14Z', '#FFFFFF'),
      line('M4.6 17.6C6.4 17.8 7.8 17.4 9 16.4M5 9.4C6.6 11 8 11.8 9.6 12.2M27.4 17.6C25.6 17.8 24.2 17.4 23 16.4M27 9.4C25.4 11 24 11.8 22.4 12.2', '#90CAF9', 0.7),
    ],
  },
  {
    id: 'demon-wings', label: 'Alas de demonio', group: 'spirit', back: true, size: 64, x: 0, y: -3,
    art: [
      ...both('M11 23C8.4 21.8 5.6 22.6 4 25C4 22.4 2.8 20.6 0.4 20C2.6 18 2.8 15 1 12.4C3.6 12.8 5.2 11.4 5.4 8.4C5.6 6 4.8 3.8 3.2 1.8C9 3.8 13 9 14 14Z', '#512DA8'),
      line('M3.6 2.4C8 7 10 12 10.6 18M1.4 12.6C5 13.4 8 15.4 10.4 18.4M0.8 20C4 19.2 7.4 19.2 10.4 20.2M28.4 2.4C24 7 22 12 21.4 18M30.6 12.6C27 13.4 24 15.4 21.6 18.4M31.2 20C28 19.2 24.6 19.2 21.6 20.2', '#B39DDB', 0.6, 0.8),
    ],
  },

  // -------------------------------------------------------- Poder y batalla
  {
    id: 'spiky-hair', label: 'Pelo en punta', group: 'power', size: 44, x: 0, y: -14,
    art: [
      piece('M4 26.5L0.8 16.5L6 18.6L3.6 7.6L10.6 13.4L13.6 1.8L18.6 11.6L25.6 4L25 14.4L31 12.4L28 26.5C24 19.6 8 19.6 4 26.5Z', '#7E57C2'),
      line('M7 19.6L6.4 13.4M13 15.4L14.2 7M19.6 15.2L23.4 9M25.4 19L27.6 15.6', '#D1C4E9', 0.9, 0.9),
    ],
  },
  {
    id: 'mecha-fin', label: 'Antena de robot', group: 'power', size: 34, x: 0, y: -18,
    art: [
      piece('M7 25.5C7.5 20 10.5 17 16 17C21.5 17 24.5 20 25 25.5Z', '#ECEFF1'),
      ...both('M15 20L1.6 5.4L12.4 15.4Z', GOLD),
      piece('M12.6 14.4L19.4 14.4L18.2 21.4L13.8 21.4Z', '#00ACC1'),
      fill(rect(14.8, 16, 2.4, 3, 0.6), '#E0F7FA'),
    ],
  },
  {
    id: 'lightning', label: 'Rayo', group: 'power', size: 20, x: 15, y: -14, rotate: 8,
    art: [piece('M19 1.5L6.5 17.5L14.4 17.5L11 30.5L25.5 13.2L17.2 13.2Z', GOLD), line('M17 6L10.6 14.6', '#FFFFFF', 1.2, 0.7)],
  },
  {
    id: 'aura', label: 'Aura de energía', group: 'power', back: true, size: 60, x: 0, y: -1,
    art: [fill(flames(16, 16, 16.6, 11.4, 14), '#FFF176', 0.55), piece(flames(16, 16, 15, 10.8, 14), '#FFCA28'), fill(flames(16, 16, 12.8, 10.2, 14), '#FFF59D')],
  },
  {
    id: 'fire', label: 'Llamas', group: 'power', back: true, size: 60, x: 0, y: -1,
    art: [piece(flames(16, 16, 16.4, 10.8, 14, 9), RED), fill(flames(16, 16, 14.2, 10.4, 14, 7), '#FF9800'), fill(flames(16, 16, 12.2, 10, 14, 5), '#FFEB3B')],
  },
  {
    id: 'ice', label: 'Cristales de hielo', group: 'power', back: true, size: 58, x: 0, y: 0,
    art: [
      ...around([piece('M16 0.8L18.6 5.6L17 11L15 11L13.4 5.6Z', '#4FC3F7'), fill('M16 0.8L16 11L15 11L13.4 5.6Z', '#E1F5FE')], [0, 60, 120, 180, 240, 300]),
      ...around([piece('M16 3.4L17.8 6.8L16.8 11L15.2 11L14.2 6.8Z', '#81D4FA'), fill('M16 3.4L16 11L15.2 11L14.2 6.8Z', '#FFFFFF')], [30, 90, 150, 210, 270, 330]),
    ],
  },
  {
    id: 'action-lines', label: 'Líneas de acción', group: 'power', back: true, size: 60, x: 0, y: 0,
    art: [
      ...around([fill('M15 11L16 0.4L17 11Z', '#FF7043')], [0, 36, 72, 108, 144, 180, 216, 252, 288, 324]),
      ...around([fill('M15.4 11L16 3L16.6 11Z', '#FFB74D')], [18, 54, 90, 126, 162, 198, 234, 270, 306, 342]),
    ],
  },

  // ------------------------------------------------------------ Vida escolar
  {
    id: 'grad', label: 'Birrete', group: 'school', size: 28, x: 0, y: -21, rotate: -8,
    art: [
      piece('M9 15L9 21C9 24 23 24 23 21L23 15L16 18Z', '#37474F'),
      piece('M16 7L30 13L16 19L2 13Z', INK),
      line('M16 13L26 15.5L26 23', '#FFB300', 1.2),
      fill(circle(16, 13, 1.1), '#FFB300'),
      fill(rect(24.8, 22.5, 2.4, 4, 1), '#FFB300'),
    ],
  },
  {
    id: 'hachimaki', label: 'Cinta de examen', group: 'school', size: 38, x: 0, y: -11, rotate: -4,
    art: [
      piece('M27 15L31.5 23.5L29.6 24.6L26.2 17.5Z', WHITE),
      piece('M28 16L28.6 26.6L26.6 26.6L26 18Z', '#F2F2F2'),
      piece('M1.5 14C11 12.6 21 12.6 30.5 14L30.5 19.6C21 18.2 11 18.2 1.5 19.6Z', WHITE),
      fill(circle(16, 16.2, 2.9), RED),
    ],
  },
  { id: 'headphones', label: 'Audífonos', group: 'school', size: 46, x: 0, y: -4, art: headphones('#26A69A', '#00695C') },
  {
    id: 'cat-headphones', label: 'Audífonos de gato', group: 'school', size: 46, x: 0, y: -4,
    art: [...both('M6 10.6L5.4 1.4L13.4 5.6Z', '#EC407A'), ...bothFill('M7.6 8.2L7.2 4.2L10.8 6Z', '#F8BBD0'), ...headphones('#EC407A', '#AD1457')],
  },
  {
    id: 'beret', label: 'Boina de artista', group: 'school', size: 34, x: -4, y: -17, rotate: -12,
    art: [
      line('M17 8.4C16.6 6.4 17 5 18.4 4', '#6A1B1B', 1.6),
      piece('M2.6 18.6C2.6 11 9.6 7 17.6 7.6C25.6 8.4 30.4 13.4 29.6 18.6C28 23.4 8 24.6 4 22.4C3 21.6 2.6 20.2 2.6 18.6Z', '#C62828'),
      line('M7 14.4C9.6 11.6 13.4 10.6 17 10.8', '#FFFFFF', 1.1, 0.35),
      line('M5 21.4C11 23.4 24 22.8 28.6 20', '#7F1D1D', 1.4, 0.8),
    ],
  },
  {
    id: 'volleyball', label: 'Balón de vóley', group: 'school', size: 18, x: 14, y: -14,
    art: [
      piece(circle(16, 16, 14), WHITE),
      fill('M16 2C13.6 7 13.8 12 16 16C11.6 14 6.6 14.2 2.2 17C1.4 9 8 2 16 2Z', '#FFD54F'),
      fill('M16 16C20.4 13.8 25.6 14 29.9 16.8C29.4 24 23.4 30 16 30C13.4 30 11 29.3 9 28C9.4 23 12 18.6 16 16Z', '#42A5F5'),
      line('M9.6 3.6C8 7 7.8 10.4 8.4 14.2M22 29C22.6 24.6 21.6 19.6 19.6 15M21.4 3C18.8 6.6 18.2 10.4 19 14.8M4.6 24C6.8 20.6 9.6 18.4 12.6 17.4', INK, 0.8, 0.45),
    ],
  },
  {
    id: 'onigiri', label: 'Onigiri', group: 'school', size: 19, x: -14, y: -14, rotate: -10,
    art: [
      piece('M16 3C18.2 3 19.4 4 20.6 6.2L28.6 20.6C30.8 24.8 28.6 28.6 24.2 28.6L7.8 28.6C3.4 28.6 1.2 24.8 3.4 20.6L11.4 6.2C12.6 4 13.8 3 16 3Z', WHITE),
      fill('M10.4 20.4L21.6 20.4L21.6 28.4L10.4 28.4Z', INK),
      fill(circle(12.4, 14.4, 1.3), INK), fill(circle(19.6, 14.4, 1.3), INK),
      line('M14.6 16C15.4 17 16.6 17 17.4 16', INK, 1),
      fill(circle(9.6, 16.8, 1.5), '#F48FB1', 0.8), fill(circle(22.4, 16.8, 1.5), '#F48FB1', 0.8),
    ],
  },
  {
    id: 'ramen', label: 'Tazón de ramen', group: 'school', size: 21, x: 14, y: -14,
    art: [
      line('M15 12L27 1.6M18.4 12L29.4 3.6', '#8D6E63', 1.5),
      piece('M3 13C6 8.6 26 8.6 29 13L29 15L3 15Z', '#FFE082'),
      line('M7 13C9 11.6 10.6 13.6 12.6 12.4', '#F9A825', 1),
      fill(circle(20.6, 12.2, 2.6), '#FFFFFF'), fill(circle(20.6, 12.2, 1.3), '#FFA000'),
      piece('M2 14.4L30 14.4C30 21.6 25.6 26 21 27.2L21 29.4L11 29.4L11 27.2C6.4 26 2 21.6 2 14.4Z', '#D84315'),
      line('M5 18.4C7 17 8.4 19.8 10.4 18.4C12.4 17 13.8 19.8 15.8 18.4C17.8 17 19.2 19.8 21.2 18.4C23.2 17 24.6 19.8 26.8 18.4', '#FFE0B2', 1.1),
    ],
  },
  {
    id: 'buns', label: 'Chongos', group: 'school', size: 42, x: 0, y: -11,
    art: [
      ...both('M6.5 23.5C2 23.5 0.5 19 2.2 15.6C3.8 12.4 8.2 11.6 10.8 14C13.2 16.4 12 21 9 22.8Z', '#3E2723'),
      line('M3.5 17C5 15 8 14.6 9.6 16.2M28.5 17C27 15 24 14.6 22.4 16.2', '#FFFFFF', 0.8, 0.22),
      ...both('M7 24.2L4.6 26.6L6.2 27.8L8.4 25.2Z', RED),
      fill(circle(7.6, 23.8, 1.4), RED), fill(circle(24.4, 23.8, 1.4), RED),
    ],
  },
  { id: 'sakura', label: 'Flor de cerezo', group: 'school', size: 20, x: -15, y: -15, art: flower(16, 17, 13.4, '#F8BBD0', '#F06292') },
  {
    id: 'sakura-ring', label: 'Lluvia de cerezos', group: 'school', back: true, size: 58, x: 0, y: 0,
    art: [
      ...flower(4.4, 6.6, 4.4, '#F8BBD0', '#F06292'), ...flower(27.4, 5.4, 3.8, '#F48FB1', '#C2185B'), ...flower(28.6, 24.6, 4.4, '#F8BBD0', '#F06292'),
      ...flower(5.4, 27, 3.8, '#F48FB1', '#C2185B'), ...flower(16.6, 1.8, 3, '#FCE4EC', '#F06292'), ...flower(1.8, 17, 3, '#FCE4EC', '#F06292'),
      ...[[30.4, 14.6, 40], [16, 30.6, -30], [10.6, 2.6, 60], [22.4, 30, 20]].map(([x, y, deg]): AccessoryShape => ({ ...piece(scaled('M0 1.8C-1.8 0.4 -1.6 -1.6 0 -2.4C1.6 -1.6 1.8 0.4 0 1.8Z', 0.9, x, y), '#F48FB1'), rotate: [deg, x, y] })),
    ],
  },

  // --------------------------------------------------------- Gestos de manga
  {
    id: 'ahoge', label: 'Mechón rebelde', group: 'manga', size: 24, x: 0, y: -23,
    art: [
      piece('M14 27C13 19 13 11 18 6C21 3.5 25.5 5 23.5 9.5C22.5 6.5 20 6.3 18.8 8.3C16.8 12 16.6 19 17.2 27Z', '#3E2723'),
      line('M15.4 22C15.2 16 15.8 11.5 18.2 8.2', '#FFFFFF', 0.8, 0.25),
    ],
  },
  {
    id: 'sweat-drop', label: 'Gotita de sudor', group: 'manga', size: 16, x: 15, y: -13, rotate: 15,
    art: [
      piece('M16 3C12 10.5 8.5 15 8.5 19.5C8.5 23.6 11.9 27 16 27C20.1 27 23.5 23.6 23.5 19.5C23.5 15 20 10.5 16 3Z', '#81D4FA'),
      line('M12.2 18.5C12.2 16.6 13 14.8 14.2 13.2', '#FFFFFF', 1.6, 0.85),
    ],
  },
  {
    id: 'anger', label: 'Vena de enojo', group: 'manga', size: 18, x: 15, y: -14,
    art: (() => {
      const d = 'M13 5.5C13 10.5 11 12.5 5.5 13M19 5.5C19 10.5 21 12.5 26.5 13M13 26.5C13 21.5 11 19.5 5.5 19M19 26.5C19 21.5 21 19.5 26.5 19';
      return [line(d, '#FFFFFF', 4.6), line(d, RED, 2.8)];
    })(),
  },
  {
    id: 'hearts', label: 'Corazones', group: 'manga', size: 22, x: 15, y: -14, rotate: 10,
    art: [piece(heart(13, 19, 1.75), '#EC407A'), piece(heart(25, 8, 1), '#F48FB1'), line('M7 15.4C7.4 14 8.6 13.4 9.8 13.6', '#FFFFFF', 1.3, 0.8)],
  },
  {
    id: 'sparkles', label: 'Destellos', group: 'manga', size: 23, x: 15, y: -14,
    art: [piece(star(13, 18, 12, 3.4, 4), '#FFD54F'), piece(star(26, 7, 6, 1.8, 4), '#FFF176'), piece(star(27, 26, 4, 1.3, 4), '#FFF176')],
  },
  {
    id: 'idea', label: '¡Idea!', group: 'manga', size: 20, x: 15, y: -15, rotate: 10,
    art: [
      piece('M16 2.5C9.8 2.5 6 7 6 12.4C6 17.2 10 18.6 11 22.4L21 22.4C22 18.6 26 17.2 26 12.4C26 7 22.2 2.5 16 2.5Z', '#FFD54F'),
      line('M13 22L13 14.6C13 12.6 15.4 12.6 16 14.4C16.6 12.6 19 12.6 19 14.6L19 22', '#F57F17', 1.1),
      line('M9.6 10.6C10 8.4 11.4 6.8 13.4 6.2', '#FFFFFF', 1.4, 0.85),
      piece(rect(11, 22.8, 10, 6, 2), '#90A4AE'),
    ],
  },
  {
    id: 'surprise', label: '¡Sorpresa!', group: 'manga', size: 20, x: 15, y: -14, rotate: 12,
    art: [
      piece('M7.4 3L14 3L12.6 19.4L8.8 19.4Z', '#FF7043'), piece(circle(10.7, 25.4, 3.2), '#FF7043'),
      piece('M19 3L25.6 3L24.2 19.4L20.4 19.4Z', '#FF7043'), piece(circle(22.3, 25.4, 3.2), '#FF7043'),
    ],
  },
  {
    id: 'zzz', label: 'Con sueño', group: 'manga', size: 23, x: 15, y: -15,
    art: (() => {
      const d = 'M4 17L13 17L4 28L13 28M15.4 9.6L22.4 9.6L15.4 18L22.4 18M24.6 2.6L30 2.6L24.6 9L30 9';
      return [line(d, '#FFFFFF', 5), line(d, '#5C6BC0', 2.8)];
    })(),
  },
];

/** Los que se pueden guardar en cada sitio (también al restaurar una copia de seguridad). */
export const TOP_ACCESSORY_IDS: readonly string[] = ['auto', 'none', ...AVATAR_ACCESSORIES.filter((item) => !item.back).map((item) => item.id)];
export const BACK_ACCESSORY_IDS: readonly string[] = ['none', ...AVATAR_ACCESSORIES.filter((item) => item.back).map((item) => item.id)];

const BY_ID = new Map(AVATAR_ACCESSORIES.map((item) => [item.id, item]));
/** «Automático» pone el de la temporada. */
const SEASON_ACCESSORY: Readonly<Record<string, string>> = { christmas: 'holly', newyear: 'party' };

/** El adorno de encima que toca: el elegido, ninguno o el de la temporada activa. */
export function topAccessory(setting: string | undefined, season: string | null | undefined): AvatarAccessory | undefined {
  const id = !setting || setting === 'auto' ? SEASON_ACCESSORY[season ?? ''] : setting;
  const item = id ? BY_ID.get(id) : undefined;
  return item?.back ? undefined : item;
}

/** El adorno de detrás elegido, si hay. */
export function backAccessory(setting: string | undefined): AvatarAccessory | undefined {
  const item = setting ? BY_ID.get(setting) : undefined;
  return item?.back ? item : undefined;
}
