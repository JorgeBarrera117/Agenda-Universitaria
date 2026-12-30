import React, { useState } from 'react';

interface TableSizePickerProps {
  /** Teléfono: casillas del tamaño del dedo, y menos. */
  touch: boolean;
  onChoose: (rows: number, cols: number) => void;
}

/** Cuadrícula para elegir filas y columnas, como en Word. Con el dedo se puede arrastrar y soltar. */
export const TableSizePicker: React.FC<TableSizePickerProps> = ({ touch, onChoose }) => {
  const [maxRows, maxCols] = touch ? [6, 6] : [6, 8];
  const [size, setSize] = useState<{ rows: number; cols: number } | null>(null);

  const cellAt = (x: number, y: number) => {
    const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-table-cell]');
    if (!cell) return null;
    const [rows, cols] = (cell.dataset.tableCell ?? '').split('x').map(Number);
    return { rows, cols };
  };
  const followFinger = (event: React.TouchEvent) => {
    const finger = event.touches[0];
    if (finger) setSize(cellAt(finger.clientX, finger.clientY));
  };

  return (
    <>
      <p className="mb-2.5 px-0.5 text-sm font-bold text-[var(--color-md-on-surface)]" aria-live="polite">
        {size ? `${size.rows} ${size.rows === 1 ? 'fila' : 'filas'} × ${size.cols} ${size.cols === 1 ? 'columna' : 'columnas'}` : touch ? 'Toca el tamaño de la tabla' : 'Elige filas y columnas'}
      </p>
      <div
        className={`grid touch-none ${touch ? 'gap-1.5' : 'gap-1'}`}
        style={{ gridTemplateColumns: `repeat(${maxCols}, max-content)` }}
        onMouseLeave={() => setSize(null)}
        onTouchStart={followFinger}
        onTouchMove={followFinger}
        onTouchCancel={() => setSize(null)}
        onTouchEnd={(event) => {
          // Sin el clic que viene después: al cerrarse el cuadro caería en lo que hay debajo
          event.preventDefault();
          if (size) onChoose(size.rows, size.cols);
        }}
      >
        {Array.from({ length: maxRows * maxCols }, (_, index) => {
          const rows = Math.floor(index / maxCols) + 1;
          const cols = (index % maxCols) + 1;
          const on = size !== null && rows <= size.rows && cols <= size.cols;
          return (
            <button
              key={index}
              type="button"
              data-table-cell={`${rows}x${cols}`}
              aria-label={`Tabla de ${rows} filas y ${cols} columnas`}
              onMouseEnter={() => setSize({ rows, cols })}
              onFocus={() => setSize({ rows, cols })}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onChoose(rows, cols)}
              className={`${touch ? 'h-10 w-10 rounded-lg' : 'h-5 w-5 rounded'} border transition-colors ${
                on
                  ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary)]'
                  : 'border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)]'
              }`}
            />
          );
        })}
      </div>
    </>
  );
};
