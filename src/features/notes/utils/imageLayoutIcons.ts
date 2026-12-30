import { createLucideIcon, type IconNode } from 'lucide-react';

/**
 * Íconos de la posición de una foto: el recuadro es la foto y las líneas, el texto (como «Ajustar
 * texto» de Word). Se declaran una vez y se usan en la barra (React) y sobre la foto (DOM del editor).
 */
const line = (key: string, d: string): IconNode[number] => ['path', { d, key }];
const photo = (x: number, y: number, width = 9): IconNode[number] => ['rect', { x: String(x), y: String(y), width: String(width), height: '8', rx: '1.5', key: 'foto' }];

export const IMAGE_LAYOUT_ICONS = {
  left: [photo(3, 4), line('a', 'M16 5h5'), line('b', 'M16 11h5'), line('c', 'M3 17h18'), line('d', 'M3 21h12')],
  right: [photo(12, 4), line('a', 'M3 5h5'), line('b', 'M3 11h5'), line('c', 'M3 17h18'), line('d', 'M3 21h12')],
  center: [line('a', 'M3 3h18'), photo(7, 8, 10), line('b', 'M3 21h18')],
  beside: [photo(3, 8), line('a', 'M16 8h5'), line('b', 'M16 12h5'), line('c', 'M16 16h5')],
  edit: [line('a', 'M21.17 6.83a2.82 2.82 0 0 0-4-4L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62L7 20.66a2 2 0 0 0 .83-.5z'), line('b', 'm15 5 4 4')],
  move: [line('a', 'M12 2v20'), line('b', 'M2 12h20'), line('c', 'm9 5 3-3 3 3'), line('d', 'm9 19 3 3 3-3'), line('e', 'm5 9-3 3 3 3'), line('f', 'm19 9 3 3-3 3')],
} satisfies Record<string, IconNode>;

export const ImageLeftIcon = createLucideIcon('image-left', IMAGE_LAYOUT_ICONS.left);
export const ImageCenterIcon = createLucideIcon('image-center', IMAGE_LAYOUT_ICONS.center);
export const ImageRightIcon = createLucideIcon('image-right', IMAGE_LAYOUT_ICONS.right);
export const TextBesideIcon = createLucideIcon('text-beside', IMAGE_LAYOUT_ICONS.beside);

/** El mismo ícono como SVG en texto, para las vistas del editor que no usan React. */
export function iconMarkup(icon: IconNode): string {
  const shapes = icon
    .map(([tag, attrs]) => {
      const props = Object.entries(attrs).filter(([name]) => name !== 'key').map(([name, value]) => `${name}="${value}"`).join(' ');
      return `<${tag} ${props}/>`;
    })
    .join('');
  return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`;
}
