import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { openExternalUrl } from '../../utils/openExternalUrl';
import { splitLinks } from '../../utils/textLinks';

/**
 * Texto largo de una ficha (notas, enunciado): enseña las primeras líneas y «Ver todo», para que lo que
 * va debajo no quede enterrado (ADR 065). Las direcciones web se pueden tocar.
 */
export const DetailText: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => {
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  const parts = useMemo(() => splitLinks(text), [text]);

  // ¿Hay más de lo que se ve? Depende del ancho y del tamaño de letra: se mide al cambiar
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || open) return;
    const measure = () => setOverflows(node.scrollHeight > node.clientHeight + 2);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, open]);

  return (
    <div className={className}>
      <p ref={ref} className={`whitespace-pre-wrap break-words text-base leading-relaxed text-[var(--color-md-on-surface)] ${open ? '' : 'line-clamp-8'}`}>
        {parts.map((part, index) =>
          part.url ? (
            <a
              key={index}
              href={part.url}
              onClick={(event) => {
                event.preventDefault();
                void openExternalUrl(part.url as string);
              }}
              className="font-medium text-[var(--color-md-primary)] underline underline-offset-2"
            >
              {part.text}
            </a>
          ) : (
            part.text
          )
        )}
      </p>
      {(overflows || open) && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="hit-44 mt-2 inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--color-md-secondary-container)] px-4 text-13px font-bold text-[var(--color-md-on-secondary-container)] transition-transform duration-150 active:scale-[0.97]"
        >
          {open ? 'Ver menos' : 'Ver todo'}
          <ChevronDown className={`h-4 w-4 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
