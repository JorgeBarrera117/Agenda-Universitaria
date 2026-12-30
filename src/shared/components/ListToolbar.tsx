import React from 'react';
import { StickyToolbar } from './StickyToolbar';
import { useMediaQuery } from '../hooks/useMediaQuery';

interface ListToolbarProps {
  /** El buscador (`SearchField`). */
  search: React.ReactNode;
  /** Botones cuadrados del mismo alto: orden, vista… */
  actions?: React.ReactNode;
  /** Fila de filtros (`ScrollRow` con `CHIP_ROW_CLASS`). */
  filters?: React.ReactNode;
}

/**
 * Buscar, ordenar y filtrar una lista, igual en Docentes, Apuntes y Archivos (ADR 062). En la PC los
 * filtros van en la misma fila que el buscador, que ya no gasta una línea casi vacía; en el teléfono y
 * la tableta van debajo. Los márgenes descuentan el aire de la barra fija: queda la misma separación
 * arriba y abajo que entre las demás piezas.
 */
export const ListToolbar: React.FC<ListToolbarProps> = ({ search, actions, filters }) => {
  const inline = useMediaQuery('(min-width: 1024px)');
  return (
    <>
      <StickyToolbar className="-mt-2 mb-1.5">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 lg:w-80 lg:flex-none xl:w-96">{search}</div>
          {actions}
          {inline && filters && <div className="ml-1 min-w-0 flex-1">{filters}</div>}
        </div>
      </StickyToolbar>
      {!inline && filters}
    </>
  );
};
