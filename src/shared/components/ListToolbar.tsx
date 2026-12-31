import React from 'react';
import { StickyToolbar } from './StickyToolbar';
import { HEADER_CHIP_TOKENS, useInHeaderTools } from './headerTools';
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
 * Buscar, ordenar y filtrar una lista, igual en todos los apartados (ADR 062). En la PC, con el acabado Suave,
 * va dentro de la cabecera (`tools` de SectionHeader, ADR 066). En los demás casos es una barra fija bajo el
 * Navbar: en pantalla ancha con los filtros en la misma fila; en el teléfono y la tableta, debajo. Los
 * márgenes descuentan el aire de la barra: queda la misma separación arriba y abajo que entre las demás piezas.
 */
export const ListToolbar: React.FC<ListToolbarProps> = ({ search, actions, filters }) => {
  const inHeader = useInHeaderTools();
  const inline = useMediaQuery('(min-width: 1024px)');
  if (inHeader) {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {/* Con filtros al lado, un ancho cómodo; sin ellos, el buscador ocupa toda la fila */}
        <div className={filters ? 'w-72 shrink-0 xl:w-96 2xl:w-[30rem]' : 'min-w-0 flex-1'}>{search}</div>
        {actions}
        {filters && (
          <div className="ml-1 min-w-0 flex-1" style={HEADER_CHIP_TOKENS}>
            {filters}
          </div>
        )}
      </div>
    );
  }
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
