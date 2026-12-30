import React from 'react';
import { Camera, Plus, Image as ImageIcon, Mic, ChevronDown } from 'lucide-react';
import { ScrollArrow } from '../../../../shared/components/ScrollRow';
import type { HighlightColor } from '../../extensions/NoteHighlight';
import type { RovingToolbar, ToolbarScroll } from '../../hooks/useToolbarNavigation';
import type { ToolbarSections } from '../../hooks/useToolbarSections';
import type { BlockType, ToolbarAction } from '../../types/editorToolbar';
import type { ToolbarContext } from '../../types/toolbarContext';
import type { ShadeTarget } from '../../utils/tableShading';
import { optionHelp } from '../../utils/optionHelp';
import { setBlockType } from '../../utils/textFormat';
import { buildToolbarGroups } from '../../utils/toolbarGroups';
import { ColorMenus } from './ColorMenus';
import { InsertMenus } from './InsertMenus';
import { PageMenus } from './PageMenus';
import { ParagraphFields } from './ParagraphFields';
import { RibbonCombo } from './RibbonCombo';
import { StylesGallery } from './StylesGallery';
import { TableMenus } from './TableMenus';
import { TableSizeMenu } from './TableSizeMenu';
import { TextMenus } from './TextMenus';
import { ToolbarButton } from './ToolbarButton';

interface FormatToolbarProps {
  context: ToolbarContext;
  sections: ToolbarSections;
  scroll: ToolbarScroll;
  roving: RovingToolbar;
  /** Teléfono: selector de apartado, al principio de la fila. */
  sectionPicker: React.ReactNode;
  setLastHighlight: (color: HighlightColor) => void;
  shadeTarget: ShadeTarget;
  setShadeTarget: (target: ShadeTarget) => void;
  /** Teléfono: las favoritas, al principio de Inicio. */
  favoriteTools: React.ReactNode;
  /** Claves de las que ya salen como favoritas, para no repetirlas. */
  favoriteKeys: readonly string[];
  /** Apunta la opción entre las últimas usadas. */
  trackUse: (key: string) => void;
}

/** La fila de herramientas del apartado abierto, con sus menús. */
export const FormatToolbar: React.FC<FormatToolbarProps> = ({ context, sections, scroll, roving, sectionPicker, setLastHighlight, shadeTarget, setShadeTarget, favoriteTools, favoriteKeys, trackUse }) => {
  const { editor, docked, format, menus, lastHighlight, isProcessingImage, openCamera, openGallery, openShapes, openDiagram, onRecordVoice, pageLayout, onPageLayoutChange, showNotice } = context;
  const { visibleSections, activeSection, textSelected } = sections;
  const { currentBlock, currentBlockInfo } = format;
  const { openMenu, setOpenMenu, toggleMenu } = menus;
  const { setFormatScroller, formatOverflow, scrollFormat } = scroll;
  const { formatToolbarRef, handleToolbarKeyDown, handleToolbarFocus } = roving;

  const chooseBlock = (block: BlockType) => {
    setOpenMenu(null);
    setBlockType(editor, currentBlock, block);
  };

  const used = ({ id, run, menuOnly }: ToolbarAction) => () => {
    // De un botón que solo abre su menú se apunta lo que se elija dentro
    if (!menuOnly) trackUse(`${activeSection}/${id}`);
    run();
  };
  const showFavorites = !docked && activeSection === 'inicio' && favoriteTools !== null;
  const allGroups = buildToolbarGroups(activeSection, context);
  const toolbarGroups = showFavorites
    ? allGroups.map((group) => ({ ...group, actions: group.actions.filter((action) => !favoriteKeys.includes(`inicio/${action.id}`)) })).filter((group) => group.actions.length > 0)
    : allGroups;
  const sizeActions = toolbarGroups.flatMap((group) => [...group.actions, ...(group.rows ?? []).flat()]).find((action) => action.id === 'table-size')?.menuActions ?? [];
  // Con el dedo la fila se desliza; las flechas son para el ratón y tapaban una herramienta
  const showArrows = window.matchMedia('(pointer: fine)').matches;
  // El borde con más herramientas se desvanece: avisa de que la fila sigue
  const edgeFade =
    formatOverflow.left || formatOverflow.right
      ? `linear-gradient(to right, ${formatOverflow.left ? 'transparent, #000 1.5rem' : '#000'}, ${formatOverflow.right ? '#000 calc(100% - 1.75rem), transparent' : '#000'})`
      : undefined;
  const labeledSection = activeSection === 'vista' || activeSection === 'archivo' || activeSection === 'apa' || (!docked && (activeSection === 'disposicion' || activeSection === 'tabla' || activeSection === 'insertar'));
  const button = (action: ToolbarAction, look: { compact?: boolean; showLabel?: boolean; stacked?: boolean; preferShort?: boolean }) => {
    const { id, label, shortLabel, labeled, icon, isActive, disabled, offReason, danger, indicatorColor, indicatorHex, menuTrigger } = action;
    const shown = { label, shortLabel, labeled, icon, isActive, disabled, offReason, danger, indicatorColor, indicatorHex, menuTrigger };
    return <ToolbarButton key={id} {...shown} {...look} help={optionHelp(activeSection, id)} onExplain={showNotice} onClick={used(action)} />;
  };
  /** PC: nombre del grupo bajo sus botones, como en la cinta de Word. */
  const groupCaption = (label: string) =>
    docked ? (
      <span className="mt-0.5 whitespace-nowrap text-11px leading-none text-[var(--color-md-on-surface-variant)]" aria-hidden="true">
        {label}
      </span>
    ) : null;

  return (
    <div
      ref={formatToolbarRef}
      role="toolbar"
      aria-orientation="horizontal"
      onKeyDown={handleToolbarKeyDown}
      onFocus={handleToolbarFocus}
      aria-label={`Herramientas: ${visibleSections.find((item) => item.id === activeSection)?.label ?? ''}`} className={docked ? 'relative flex items-center gap-2 py-0.5' : 'relative mx-auto flex min-h-[46px] max-w-3xl items-center gap-2 py-0.5 lg:max-w-[1280px]'}>
      <TextMenus editor={editor} menus={menus} format={format} chooseBlock={chooseBlock} />
      <InsertMenus editor={editor} docked={docked} menus={menus} isProcessingImage={isProcessingImage} openCamera={openCamera} openGallery={openGallery} openShapes={openShapes} openDiagram={openDiagram} onRecordVoice={onRecordVoice} />
      <PageMenus editor={editor} docked={docked} menus={menus} pageLayout={pageLayout} onPageLayoutChange={onPageLayoutChange} />
      <ColorMenus editor={editor} menus={menus} format={format} lastHighlight={lastHighlight} setLastHighlight={setLastHighlight} shadeTarget={shadeTarget} setShadeTarget={setShadeTarget} />
      <TableMenus editor={editor} docked={docked} menus={menus} groups={toolbarGroups} trackUse={trackUse} showNotice={showNotice} />
      <TableSizeMenu editor={editor} docked={docked} menus={menus} actions={sizeActions} trackUse={trackUse} showNotice={showNotice} />
      {sectionPicker}
      {/* Formato: se desplaza de lado si no cabe; el borde que se desvanece avisa de que hay más */}
      <div className="relative min-w-0 flex-1">
        <div
          ref={setFormatScroller}
          style={edgeFade ? { maskImage: edgeFade, WebkitMaskImage: edgeFade } : undefined}
          className={`flex items-center overflow-x-auto ${docked ? 'gap-0.5 min-[1100px]:gap-1' : 'gap-1'} [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
        >
          {showFavorites && favoriteTools}
          {/* Tipo de bloque (solo en Inicio): muestra el actual (Texto, Título 1…) y abre el menú */}
          {!docked && activeSection === 'inicio' && (
          <>
          <div className={docked ? 'flex shrink-0 flex-col items-center' : 'contents'}>
          <button
            type="button"
            data-menu-trigger="true"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggleMenu('block')}
            aria-label={`Tipo de bloque: ${currentBlockInfo.label}`}
            aria-haspopup="menu"
            aria-expanded={openMenu === 'block'}
            title="Tipo de bloque"
            className={`flex h-[38px] shrink-0 items-center gap-1 rounded-xl pl-2 pr-1.5 text-xs font-bold transition-all duration-150 ease-out active:scale-95 ${
              openMenu === 'block'
                ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)]'
            }`}
          >
            <currentBlockInfo.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span className="hidden whitespace-nowrap min-[480px]:inline">{currentBlockInfo.short}</span>
            <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${openMenu === 'block' ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {groupCaption('Estilos')}
          </div>
          <span className={`mx-0.5 w-px shrink-0 bg-[var(--color-md-outline-variant)] ${docked ? 'h-10' : 'h-6'}`} aria-hidden="true" />
          </>
          )}
          {toolbarGroups.map((group, index) => (
            <React.Fragment key={group.label}>
              {index > 0 && <span className={`mx-0.5 w-px shrink-0 bg-[var(--color-md-outline-variant)] ${docked ? (group.rows || group.gallery || group.paragraphFields ? 'h-[72px] min-[1200px]:h-[80px]' : 'h-10') : 'h-6'}`} aria-hidden="true" />}
              <div role="group" aria-label={group.label} className={docked ? 'flex shrink-0 flex-col items-center' : 'flex shrink-0 items-center gap-1'}>
                {group.gallery ? (
                  <StylesGallery format={format} menus={menus} chooseBlock={chooseBlock} />
                ) : group.paragraphFields ? (
                  <ParagraphFields editor={editor} />
                ) : group.rows ? (
                  <div className="flex flex-col gap-0.5">
                    {group.rows.map((row, rowIndex) => (
                      <div key={rowIndex} className="flex items-center gap-0.5">
                        {row.map((action) =>
                          action.id === 'font' || action.id === 'size' ? <RibbonCombo key={action.id} id={action.id} format={format} menus={menus} toolbarRef={formatToolbarRef} run={used(action)} /> : button(action, { compact: true })
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                <div className={docked ? 'flex items-center gap-0.5' : 'contents'}>
                  {group.actions.map((action) => button(action, { showLabel: labeledSection, stacked: !docked, preferShort: true }))}
                </div>
                )}
                {(docked || !labeledSection) && groupCaption(group.label)}
              </div>
            </React.Fragment>
          ))}
        </div>
        {/* Flechas para recorrer la barra con el ratón (como las filas que se deslizan de lado) */}
        {showArrows && formatOverflow.left && <ScrollArrow direction="left" onClick={() => scrollFormat(-1)} />}
        {showArrows && formatOverflow.right && <ScrollArrow direction="right" onClick={() => scrollFormat(1)} />}
      </div>

      {/* Fotos y voz: a la vista en un contenedor tonal M3. En Insertar no se repiten (ya están ahí,
          con los mismos nombres). En el teléfono solo en Inicio y como un único botón «+», para que
          la fila de formato tenga sitio (los tres botones ocupaban un tercio del ancho) */}
      {activeSection !== 'insertar' && !docked && (
        <>
          {/* Con texto elegido no se inserta nada: su sitio es para «Color» y «Enlace» */}
          {activeSection === 'inicio' && !textSelected && (
            <div className="shrink-0 rounded-2xl bg-[var(--color-md-secondary-container)] p-0.5 sm:hidden">
              <ToolbarButton tonal menuTrigger isActive={openMenu === 'media'} label="Añadir foto, forma, diagrama o nota de voz" icon={Plus} onClick={() => toggleMenu('media')} />
            </div>
          )}
          <div className={docked ? 'flex shrink-0 flex-col items-center' : 'contents'}>
          <div role="group" aria-label="Fotos y voz" className="hidden shrink-0 items-center gap-0.5 rounded-2xl bg-[var(--color-md-secondary-container)] p-0.5 sm:flex">
            <ToolbarButton tonal label="Foto con la cámara" icon={Camera} onClick={openCamera} disabled={isProcessingImage} />
            <ToolbarButton tonal label="Imagen de la galería" icon={ImageIcon} onClick={openGallery} disabled={isProcessingImage} />
            {onRecordVoice && <ToolbarButton tonal label="Nota de voz" icon={Mic} onClick={onRecordVoice} />}
          </div>
          {groupCaption('Fotos y voz')}
          </div>
        </>
      )}
    </div>
  );
};
