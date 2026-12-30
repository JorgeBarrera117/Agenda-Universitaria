import React from 'react';
import type { AvatarAccessory } from './accessories';

const EDGE = { stroke: 'rgb(0 0 0 / 0.22)', strokeWidth: 0.8, strokeLinejoin: 'round' } as const;

/** Un adorno dibujado en su lienzo de 32 × 32. Decorativo: lo que dice algo es su nombre, al lado. */
export const AccessoryArt: React.FC<{ accessory: AvatarAccessory; className?: string; style?: React.CSSProperties }> = ({ accessory, className = '', style }) => (
  <svg viewBox="0 0 32 32" aria-hidden="true" className={`overflow-visible ${className}`} style={style}>
    {accessory.art.map((shape, index) => {
      const transform = shape.rotate ? `rotate(${shape.rotate.join(' ')})` : undefined;
      if (shape.kind === 'line') {
        return <path key={index} d={shape.d} transform={transform} fill="none" stroke={shape.color} strokeWidth={shape.width} strokeLinecap="round" strokeLinejoin="round" opacity={shape.opacity} />;
      }
      if (shape.kind === 'fill') return <path key={index} d={shape.d} transform={transform} fill={shape.color} opacity={shape.opacity} />;
      return (
        <g key={index}>
          <path d={shape.d} transform={`translate(0 0.7)${transform ? ` ${transform}` : ''}`} fill="rgb(0 0 0 / 0.14)" />
          <path d={shape.d} transform={transform} fill={shape.color} {...EDGE} />
        </g>
      );
    })}
  </svg>
);

/** Coloca el adorno sobre la foto: sus medidas son para una foto de 36 × 36 y aquí pasan a porcentaje. */
const place = ({ size, x, y, rotate = 0 }: AvatarAccessory): React.CSSProperties => ({
  position: 'absolute',
  width: `${(size / 36) * 100}%`,
  height: `${(size / 36) * 100}%`,
  left: `${50 + (x / 36) * 100}%`,
  top: `${50 + (y / 36) * 100}%`,
  transform: `translate(-50%, -50%) rotate(${rotate}deg)`,
});

interface AvatarWithAccessoriesProps {
  /** Encima de la foto (sombrero, orejas…) y detrás (alas, aura…). */
  top?: AvatarAccessory;
  back?: AvatarAccessory;
  className?: string;
  /** La foto; el recuadro toma su tamaño. */
  children: React.ReactNode;
}

/** La foto del estudiante con sus adornos (ADR 065). Sobresalen: quien la use debe dejarles aire. */
export const AvatarWithAccessories: React.FC<AvatarWithAccessoriesProps> = ({ top, back, className = '', children }) => (
  <span className={`relative isolate block shrink-0 ${className}`}>
    {back && <AccessoryArt accessory={back} className="pointer-events-none -z-10" style={place(back)} />}
    {children}
    {top && <AccessoryArt accessory={top} className="pointer-events-none" style={place(top)} />}
  </span>
);
