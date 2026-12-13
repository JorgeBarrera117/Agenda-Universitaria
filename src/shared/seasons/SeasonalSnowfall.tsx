import React, { useMemo } from 'react';
import { Snowflake } from 'lucide-react';
import { seededRandom } from './seededRandom';

const FLAKE_COUNT = 30;

/**
 * Nieve suave para Navidad: copos con su forma de copo (el ícono Snowflake), no puntos, que giran
 * despacio al caer. Va en la capa del fondo (detrás de las tarjetas), así que nunca tapa el texto.
 * Solo anima `transform`, que la GPU mueve sin recalcular la página.
 */
export const SeasonalSnowfall: React.FC = () => {
  const flakes = useMemo(() => {
    const random = seededRandom(2512);
    return Array.from({ length: FLAKE_COUNT }, (_, i) => {
      const size = 3 + random() * 4.5;
      const duration = 11 + random() * 13;
      return {
        id: i,
        left: `${random() * 100}%`,
        size,
        duration,
        // Retraso negativo: al abrir la app ya está nevando, sin esperar a que caigan desde arriba
        delay: -random() * duration,
        drift: `${Math.round((random() - 0.5) * 80)}px`,
        opacity: 0.35 + random() * 0.4,
        // De 9 a 16 px: con menos, el dibujo del copo no se distingue de un punto. Gira media o una
        // vuelta entera en la caída, hacia un lado u otro según el vaivén
        iconSize: Math.round(9 + (size - 3) * 1.55),
        spin: `${(i % 2 === 0 ? 1 : -1) * (180 + (i % 3) * 90)}deg`,
      };
    });
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden" style={{ contain: 'strict' }}>
      {flakes.map((flake) => (
        <span
          key={flake.id}
          className="season-snowflake text-[var(--color-md-primary)] dark:text-white"
          style={
            {
              left: flake.left,
              width: flake.iconSize,
              height: flake.iconSize,
              opacity: Math.min(0.85, flake.opacity + 0.1),
              animationDuration: `${flake.duration}s`,
              animationDelay: `${flake.delay}s`,
              '--snow-drift': flake.drift,
              '--snow-spin': flake.spin,
            } as React.CSSProperties
          }
        >
          <Snowflake className="h-full w-full" strokeWidth={2.25} />
        </span>
      ))}
    </div>
  );
};
