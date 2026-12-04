import React from 'react';
import type { WallpaperEcho } from '../wallpapers/useWallpaperEcho';

/**
 * Dibujo del papel tapiz dentro de una tarjeta destacada (ADR 021), en el color del texto y muy
 * tenue. Va como primer hijo de un contenedor con `relative isolate overflow-hidden`.
 */
export const WallpaperEchoLayer: React.FC<{ echo: WallpaperEcho | null }> = ({ echo }) =>
  echo?.kind === 'pattern' ? (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 bg-current opacity-[0.14]"
      style={{
        WebkitMaskImage: echo.mask,
        maskImage: echo.mask,
        WebkitMaskSize: echo.size,
        maskSize: echo.size,
      }}
    />
  ) : null;
