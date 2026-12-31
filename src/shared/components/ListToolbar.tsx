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
        {/* El buscador crece hasta donde empiezan los filtros: la fila llega siempre a los dos bordes. Si los
            filtros no caben, él se queda en un ancho cómodo y ellos se deslizan */}
        <div className="min-w-64 flex-[1_1_18rem] xl:min-w-80">{search}</div>
        {/* Papel claro sobre el color del apartado: ya se separa solo, sin contorno */}
        {actions && (
          <div className="contents" style={{ '--color-md-outline': 'transparent', '--color-md-card-bg': 'var(--folder-fill)' } as React.CSSProperties}>
            {actions}
          </div>
        )}
        {filters && (
          <div className="min-w-0 flex-[0_1_auto]" style={HEADER_CHIP_TOKENS}>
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
