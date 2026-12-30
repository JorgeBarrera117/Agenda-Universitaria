import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

interface Tip {
  button: HTMLElement;
  name: string;
  keys?: string;
  help?: string;
  off?: string;
}

/** Espera antes de salir: pasar el ratón por encima camino de otro sitio no debe abrir nada. */
const OPEN_MS = 450;
/** Con una ayuda recién cerrada, la del botón de al lado sale enseguida. */
const WARM_MS = 400;
const GAP_PX = 8;
const EDGE_PX = 8;

const readTip = (button: HTMLElement): Tip => {
  const { tip = '', tipKeys, tipHelp, tipOff } = button.dataset;
  return { button, name: tip, keys: tipKeys, help: tipHelp, off: tipOff };
};

/**
 * PC: la ayuda de los botones de la barra: nombre, atajo, para qué sirve y, si está apagado, por qué.
 * Hay una sola, que lee los atributos `data-tip…` del botón (ver tipProps). El lector de pantalla no la
 * necesita: cada botón lleva su nombre y su descripción.
 */
export const ToolbarTip: React.FC = () => {
  const [tip, setTip] = useState<Tip | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    let closedAt = 0;
    let current: HTMLElement | null = null;
    const close = () => {
      window.clearTimeout(timer);
      if (current?.dataset.tipShown) {
        delete current.dataset.tipShown;
        closedAt = performance.now();
      }
      current = null;
      setTip(null);
    };
    const open = (button: HTMLElement, wait: number) => {
      close();
      current = button;
      timer = window.setTimeout(() => {
        // Con su menú abierto, la ayuda lo taparía
        if (!button.isConnected || button.getAttribute('aria-expanded') === 'true') return;
        button.dataset.tipShown = 'true';
        setTip(readTip(button));
      }, wait);
    };
    const tipped = (target: EventTarget | null) => (target instanceof Element ? target.closest<HTMLElement>('[data-tip]') : null);
    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || event.buttons !== 0) return;
      const button = tipped(event.target);
      if (button === current) return;
      if (button) open(button, performance.now() - closedAt < WARM_MS ? 60 : OPEN_MS);
      else close();
    };
    // Con el teclado (Tab o las flechas de la barra) también sale
    const onFocus = (event: FocusEvent) => {
      const button = tipped(event.target);
      if (button?.matches(':focus-visible')) open(button, OPEN_MS);
      else if (current) close();
    };
    const onLeave = () => close();
    document.addEventListener('pointerover', onOver);
    document.addEventListener('pointerdown', onLeave, true);
    document.addEventListener('keydown', onLeave, true);
    document.addEventListener('focusin', onFocus);
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onLeave, true);
    window.addEventListener('blur', onLeave);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerdown', onLeave, true);
      document.removeEventListener('keydown', onLeave, true);
      document.removeEventListener('focusin', onFocus);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onLeave, true);
      window.removeEventListener('blur', onLeave);
    };
  }, []);

  // Debajo del botón; encima si es el de la mini barra (abajo está el texto) o si no cabe
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || !tip) return;
    const button = tip.button.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = box;
    const below = button.bottom + GAP_PX;
    const above = button.top - GAP_PX - height;
    const up = above >= EDGE_PX && (tip.button.closest('[data-selection-bar]') !== null || below + height > window.innerHeight - EDGE_PX);
    const left = button.left + button.width / 2 - width / 2;
    box.style.left = `${Math.round(Math.max(EDGE_PX, Math.min(left, document.documentElement.clientWidth - width - EDGE_PX)))}px`;
    box.style.top = `${Math.round(up ? above : below)}px`;
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div
      ref={boxRef}
      aria-hidden="true"
      data-toolbar-tip="true"
      className="pointer-events-none fixed left-0 top-0 z-50 w-max max-w-[17rem] rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] px-3 py-2 text-[var(--color-md-on-surface)] shadow-[0_6px_18px_rgba(0,0,0,0.18)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.5)]"
    >
      <p className="flex items-center gap-3 text-xs font-bold leading-snug">
        {tip.name}
        {tip.keys && <kbd className="ml-auto whitespace-nowrap rounded-md bg-[var(--color-md-surface)] px-1.5 py-0.5 font-sans text-11px font-semibold text-[var(--color-md-on-surface-variant)]">{tip.keys}</kbd>}
      </p>
      {tip.help && <p className="mt-0.5 text-xs leading-snug text-[var(--color-md-on-surface-variant)]">{tip.help}</p>}
      {tip.off && (
        <p className="mt-1.5 flex gap-1.5 border-t border-[var(--color-md-outline-variant)] pt-1.5 text-xs font-semibold leading-snug">
          <Info className="mt-px h-3.5 w-3.5 shrink-0" />
          {tip.off}
        </p>
      )}
    </div>,
    document.body
  );
};
