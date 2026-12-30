import React from 'react';
import type { Editor } from '@tiptap/react';
import { Check, X } from 'lucide-react';

import type { SelectedMedia } from '../../hooks/useSelectedMedia';
import { MEDIA_LABEL, type MediaKind } from '../../utils/editorMedia';
import { MAX_IMAGE_WIDTH, MIN_IMAGE_WIDTH, clampImageWidth, maxWidthFor } from '../../utils/imageLayout';
import { IMAGE_SIZE_PRESETS } from '../../utils/editorToolbarOptions';
import { buildMediaActions } from '../../utils/mediaActions';
import { optionHelp } from '../../utils/optionHelp';
import { updateSelectedImage } from '../../utils/mediaSelection';
import { ToolbarButton } from './ToolbarButton';

interface MediaToolbarProps {
  editor: Editor;
  docked: boolean;
  media: SelectedMedia;
  mediaKind: MediaKind;
  /** Teléfono: selector de apartado, al principio de la fila. */
  sectionPicker: React.ReactNode;
  showNotice: (text: string) => void;
}

/** Apartado «Formato de imagen»: acciones y tamaño de la foto o la nota de voz seleccionada. */
export const MediaToolbar: React.FC<MediaToolbarProps> = ({ editor, docked, media, mediaKind, sectionPicker, showNotice }) => {
  const { imageAttrs, isSizeMenuOpen, sizeMenuRef, deselectMedia, selectedShape, isDiagram } = media;
  const mediaGroups = buildMediaActions(editor, media, showNotice);
  const currentWidth = imageAttrs?.width ?? MAX_IMAGE_WIDTH;
  // Con el texto al lado, la foto no puede ocupar todo el ancho
  const maxWidth = imageAttrs ? maxWidthFor(imageAttrs) : MAX_IMAGE_WIDTH;
  const filled = `${((Math.min(currentWidth, maxWidth) - MIN_IMAGE_WIDTH) / (maxWidth - MIN_IMAGE_WIDTH)) * 100}%`;
  const presets = IMAGE_SIZE_PRESETS.map((preset) => ({ ...preset, width: Math.min(preset.width, maxWidth) })).filter(
    (preset, index, all) => all.findIndex((other) => other.width === preset.width) === index
  );
  /** PC: el cuadro sale debajo de su botón. En el teléfono va centrado sobre la barra. */
  const placeSizeMenu = (menu: HTMLDivElement | null) => {
    sizeMenuRef.current = menu;
    const button = docked ? menu?.parentElement?.querySelector('[data-action="size"] > button') : null;
    if (menu && button && menu.parentElement) menu.style.left = `${Math.max(0, button.getBoundingClientRect().left - menu.parentElement.getBoundingClientRect().left)}px`;
  };
  return (
    <div className={docked ? 'relative' : 'relative mx-auto max-w-3xl lg:max-w-[1280px]'}>
      {isSizeMenuOpen && imageAttrs && (
        <div
          ref={placeSizeMenu}
          role="group"
          aria-label="Tamaño de la imagen"
          className={`m3-menu-enter absolute ${docked ? 'top-[calc(100%+10px)] origin-top-left' : 'bottom-[calc(100%+10px)] left-1/2 origin-bottom -translate-x-1/2'} z-10 w-[min(22rem,calc(100vw-1rem))] rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]`}
        >
          <div className="mb-2 flex items-center justify-between px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">
            <span>Tamaño</span>
            <span className="tabular-nums text-[var(--color-md-on-surface)]">{imageAttrs.width === null ? 'Original' : `${currentWidth} %`}</span>
          </div>
          <input
            type="range"
            min={MIN_IMAGE_WIDTH}
            max={maxWidth}
            step={1}
            value={currentWidth}
            onChange={(event) => updateSelectedImage(editor, { width: clampImageWidth(Number(event.target.value), maxWidth) })}
            aria-label="Ancho de la imagen"
            aria-valuetext={`${currentWidth} % del ancho del apunte`}
            data-no-swipe="true"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--color-md-primary)] [&::-webkit-slider-thumb]:shadow-md"
            style={{
              background: `linear-gradient(to right, var(--color-md-primary) ${filled}, var(--color-md-outline-variant) ${filled})`,
            }}
          />
          <div className="mt-3 grid auto-cols-fr grid-flow-col gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => updateSelectedImage(editor, { width: preset.width })}
                aria-label={`${preset.name} (${preset.width} %)`}
                aria-pressed={currentWidth === preset.width}
                className={`hit-44 min-h-[36px] whitespace-nowrap rounded-full px-1 text-xs font-bold transition-colors ${
                  currentWidth === preset.width
                    ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                    : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface)]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="mt-2 px-1 text-11px text-[var(--color-md-on-surface-variant)]">
            También puedes arrastrar una esquina.
          </p>
        </div>
      )}
      <div
        role="toolbar"
        aria-label={isDiagram ? 'Acciones del diagrama' : selectedShape ? 'Acciones de la forma' : mediaKind === 'image' ? 'Acciones de la imagen' : 'Acciones de la nota de voz'}
        className={`m3-menu-enter flex items-center overflow-x-auto py-0.5 gap-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}
      >
        {sectionPicker}
        {!docked && <span className="mx-0.5 h-6 w-px shrink-0 bg-[var(--color-md-outline-variant)]" aria-hidden="true" />}
        {mediaGroups.map((group) => (
          <React.Fragment key={group.label}>
            <div role="group" aria-label={group.label} className={docked ? 'flex shrink-0 flex-col items-center' : 'flex shrink-0 items-center gap-1'}>
              <div className={docked ? 'flex items-center gap-0.5' : 'contents'}>
                {group.actions.map(({ id, run, ...action }) => (
                  <span key={id} data-action={id} className="contents">
                    <ToolbarButton {...action} help={optionHelp('formato', id)} onExplain={showNotice} onClick={run} showLabel={action.shortLabel !== undefined} stacked={!docked} preferShort />
                  </span>
                ))}
              </div>
              {docked && (
                <span className="mt-0.5 whitespace-nowrap text-11px leading-none text-[var(--color-md-on-surface-variant)]" aria-hidden="true">
                  {group.label}
                </span>
              )}
            </div>
            <span className={`mx-0.5 w-px shrink-0 bg-[var(--color-md-outline-variant)] ${docked ? 'h-10' : 'h-6'}`} aria-hidden="true" />
          </React.Fragment>
        ))}
        <ToolbarButton label={`Terminar edición: ${isDiagram ? 'diagrama' : selectedShape ? 'forma' : MEDIA_LABEL[mediaKind].toLowerCase()}`} shortLabel="Listo" preferShort showLabel={docked} icon={docked ? Check : X} onClick={deselectMedia} />
      </div>
    </div>
  );
};
