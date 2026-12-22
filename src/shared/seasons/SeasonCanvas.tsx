import React, { useEffect, useRef } from 'react';
import type { SeasonScene } from './seasonScenes';

/**
 * Veinte dibujos por segundo bastan para algo que cae despacio (unos 3 px por paso). Cada dibujo
 * obliga a recomponer la ventana entera, así que el gasto crece con esta cifra.
 */
const FRAME_MS = 50;
/** En pausa solo se mira cada tanto si ya se puede seguir. */
const PAUSED_CHECK_MS = 500;
/** Con pantallas muy densas no hace falta más detalle en un adorno del fondo. */
const MAX_PIXEL_RATIO = 2;

/**
 * Ventanas y pantallas que tapan o atenúan el fondo: los diálogos y las pantallas completas que se
 * marcan con data-covers-app. Detrás de ellas el adorno no se aprecia y recomponerlo sale caro.
 */
const COVERING_SELECTOR = '[aria-modal="true"], [data-covers-app]';

function canAnimate(): boolean {
  return document.visibilityState === 'visible' && document.hasFocus() && !document.querySelector(COVERING_SELECTOR);
}

interface SeasonCanvasProps {
  /** Crea el dibujo. Debe ser una función estable (del módulo), no una nueva en cada render. */
  createScene: () => SeasonScene;
  className?: string;
}

/**
 * El adorno animado de la temporada en un solo lienzo, en la capa del fondo.
 *
 * Antes cada copo era un elemento con su propia capa en la tarjeta gráfica: 30 capas detrás de las
 * tarjetas obligaban a separar también lo de encima y a recomponer todo 60 veces por segundo, y la
 * app quieta gastaba buena parte de un núcleo (ADR 055).
 *
 * Se detiene donde está, sin borrarse, cuando la ventana no está en uso o algo tapa el fondo.
 */
export const SeasonCanvas: React.FC<SeasonCanvasProps> = ({ createScene, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const scene = createScene();
    let time = 0;
    let last: number | null = null;
    let timer: number | undefined;
    let frame: number | undefined;
    let color = getComputedStyle(canvas).color;

    const draw = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalAlpha = 1;
      scene(ctx, { time, width, height, color });
    };

    const step = (now: number) => {
      // Tope: tras una pausa o un tirón no se da un salto
      if (last !== null) time += Math.min(now - last, FRAME_MS * 3) / 1000;
      last = now;
      draw();
      timer = window.setTimeout(tick, FRAME_MS);
    };

    // Temporizador y después un cuadro: pedir cuadros sin pausa ya mantendría despierta la ventana
    const tick = () => {
      if (canAnimate()) {
        frame = requestAnimationFrame(step);
        return;
      }
      last = null;
      // Escondida o sin foco no se mira nada: despiertan los eventos de abajo
      timer = document.visibilityState === 'visible' && document.hasFocus() ? window.setTimeout(tick, PAUSED_CHECK_MS) : undefined;
    };

    const stop = () => {
      window.clearTimeout(timer);
      if (frame !== undefined) cancelAnimationFrame(frame);
      timer = frame = undefined;
      last = null;
    };
    const restart = () => {
      stop();
      tick();
    };

    // El tema cambia con atributos y variables de <html>: el color se vuelve a leer solo entonces
    const themeObserver = new MutationObserver(() => {
      const next = getComputedStyle(canvas).color;
      if (next === color) return;
      color = next;
      draw();
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });

    draw();
    tick();
    window.addEventListener('focus', restart);
    window.addEventListener('blur', restart);
    window.addEventListener('resize', draw);
    document.addEventListener('visibilitychange', restart);
    return () => {
      stop();
      themeObserver.disconnect();
      window.removeEventListener('focus', restart);
      window.removeEventListener('blur', restart);
      window.removeEventListener('resize', draw);
      document.removeEventListener('visibilitychange', restart);
    };
  }, [createScene]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      // Sin transición: al cambiar de tema se lee el color final, no uno intermedio
      className={`season-canvas pointer-events-none fixed inset-0 z-0 h-full w-full transition-none text-[var(--color-md-primary)] ${className}`}
    />
  );
};
