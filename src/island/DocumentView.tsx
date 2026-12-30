import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SHEET_PAGE } from '../features/notes/extensions/Pagination';
import type { ResolvedPage } from '../features/notes/utils/pageSetup';
import type { MaterialColorTheme } from '../features/settings/types';
import { lightPaperVariables } from '../shared/utils/theme';

interface DocumentCanvasProps {
  sheet: boolean;
  whitePaper: boolean;
  page: ResolvedPage;
  palette: MaterialColorTheme;
  /** Tableta (ADR 042): la cinta va arriba y la barra de estado abajo; el lienzo deja su espacio. */
  wide?: boolean;
  /** Zoom elegido en la barra de estado; sin él, la hoja se ajusta al ancho (como mucho al 100 %). */
  userZoom?: number | null;
  /** Avisa del zoom con el que se ve la hoja, para mostrarlo en la barra de estado. */
  onZoom?: (zoom: number) => void;
  children: ReactNode;
}

/** El plugin de paginación de la PWA calcula dónde acaba cada hoja y publica data-pages. */
export function DocumentCanvas({ sheet, whitePaper, page, palette, wide = false, userZoom = null, onZoom, children }: DocumentCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [fitZoom, setZoom] = useState(1);
  const zoom = userZoom ?? fitZoom;
  const [pages, setPages] = useState(1);

  useEffect(() => {
    onZoom?.(zoom);
  }, [zoom, onZoom]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = sheetRef.current;
    if (!sheet || !wrapper || !canvas) return;

    const resize = new ResizeObserver(([entry]) => {
      setZoom(Math.min(1, Math.max(0.3, entry.contentRect.width / page.widthPx)));
    });
    const readPages = () => setPages(Math.max(1, Number(canvas.dataset.pages) || 1));
    const pagination = new MutationObserver(readPages);
    resize.observe(wrapper);
    readPages();
    pagination.observe(canvas, { attributes: true, attributeFilter: ['data-pages'] });
    return () => {
      resize.disconnect();
      pagination.disconnect();
    };
  }, [sheet, page.widthPx]);

  const paperStyle = whitePaper ? lightPaperVariables(palette) : undefined;
  const sheetStyle = {
    ...paperStyle,
    zoom,
    width: page.widthPx,
    '--sheet-width': `${page.widthPx}px`,
    '--sheet-height': `${page.heightPx}px`,
    '--sheet-margin': `${page.marginPx}px`,
    padding: page.marginPx,
  } as CSSProperties;

  return (
    <div
      ref={wrapperRef}
      className={wide
        ? `flex w-full flex-1 flex-col pb-16 ${sheet ? 'overflow-x-auto px-6 pt-6' : 'mx-auto px-6 pt-4'}`
        : 'mx-auto flex w-full flex-1 flex-col px-2 pb-28 pt-3'}
    >
      <div
        ref={sheetRef}
        className={sheet
          ? `note-sheet mx-auto flex shrink-0 flex-col ${whitePaper ? 'note-paper-light' : ''}`
          : `mx-auto flex w-full max-w-3xl flex-1 flex-col rounded-[28px] bg-[var(--color-md-surface)] p-4 ${whitePaper ? 'note-paper-light' : ''}`}
        style={sheet ? sheetStyle : paperStyle as CSSProperties}
      >
        {sheet && page.pageNumbers && Array.from({ length: pages }, (_, index) => (
          <span
            key={index}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 text-center text-xs tabular-nums text-[var(--color-md-on-surface-variant)]"
            style={{ top: index * (page.heightPx + SHEET_PAGE.gapPx) + page.heightPx - page.marginPx / 2 - 8 }}
          >
            {index + 1}
          </span>
        ))}
        {children}
      </div>
    </div>
  );
}
