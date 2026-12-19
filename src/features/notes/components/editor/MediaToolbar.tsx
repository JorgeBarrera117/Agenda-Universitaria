import React from 'react';
import type { Editor } from '@tiptap/react';
import { X } from 'lucide-react';
import { MAX_IMAGE_WIDTH, MIN_IMAGE_WIDTH, clampImageWidth } from '../../extensions/NoteImage';
import type { SelectedMedia } from '../../hooks/useSelectedMedia';
import { MEDIA_LABEL, type MediaKind } from '../../utils/editorMedia';
import { IMAGE_SIZE_PRESETS } from '../../utils/editorToolbarOptions';
import { buildMediaActions } from '../../utils/mediaActions';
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
  const { imageAttrs, isSizeMenuOpen, sizeMenuRef, deselectMedia } = media;
  const mediaActions = buildMediaActions(editor, media, showNotice);
  const currentWidth = imageAttrs?.width ?? MAX_IMAGE_WIDTH;
  return (
    <div className={docked ? 'relative' : 'relative mx-auto max-w-3xl lg:max-w-[1280px]'}>
      {isSizeMenuOpen && imageAttrs && (
        <div
          ref={sizeMenuRef}
          role="group"
          aria-label="Tamaño de la imagen"
          className={`m3-menu-enter absolute ${docked ? 'top-[calc(100%+10px)] origin-top' : 'bottom-[calc(100%+10px)] origin-bottom'} left-1/2 z-10 w-[min(20rem,calc(100vw-1rem))] -translate-x-1/2 rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface-container-high)] p-3 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.5)]`}
        >
          <div className="mb-2 flex items-center justify-between px-1 text-xs font-bold text-[var(--color-md-on-surface-variant)]">
            <span>Tamaño</span>
            <span className="tabular-nums text-[var(--color-md-on-surface)]">{currentWidth} %</span>
          </div>
          <input
            type="range"
            min={MIN_IMAGE_WIDTH}
            max={MAX_IMAGE_WIDTH}
            step={1}
            value={currentWidth}
            onChange={(event) => updateSelectedImage(editor, { width: clampImageWidth(Number(event.target.value)) })}
            aria-label="Ancho de la imagen"
            aria-valuetext={`${currentWidth} % del ancho del apunte`}
            data-no-swipe="true"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--color-md-primary)] [&::-webkit-slider-thumb]:shadow-md"
            style={{
              background: `linear-gradient(to right, var(--color-md-primary) ${((currentWidth - MIN_IMAGE_WIDTH) / (MAX_IMAGE_WIDTH - MIN_IMAGE_WIDTH)) * 100}%, var(--color-md-outline-variant) ${((currentWidth - MIN_IMAGE_WIDTH) / (MAX_IMAGE_WIDTH - MIN_IMAGE_WIDTH)) * 100}%)`,
            }}
          />
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            {IMAGE_SIZE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => updateSelectedImage(editor, { width: preset.width })}
                aria-label={`${preset.name} (${preset.width} %)`}
                aria-pressed={currentWidth === preset.width}
                className={`hit-44 min-h-[36px] rounded-full text-xs font-bold transition-colors ${
                  currentWidth === preset.width
                    ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                    : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-highest)]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <p className="mt-2 px-1 text-11px text-[var(--color-md-on-surface-variant)]">
            También puedes arrastrar la esquina de la foto.
          </p>
        </div>
      )}
      <div
        role="toolbar"
        aria-label={mediaKind === 'image' ? 'Acciones de la imagen' : 'Acciones de la nota de voz'}
        className="m3-menu-enter flex items-center gap-1.5 overflow-x-auto py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {sectionPicker}
        {!docked && <span className="mx-0.5 h-6 w-px shrink-0 bg-[var(--color-md-outline-variant)]" aria-hidden="true" />}
        {mediaActions.map(({ id, run, ...action }) => (
          <ToolbarButton key={id} {...action} onClick={run} />
        ))}
        <span className="mx-0.5 h-6 w-px shrink-0 bg-[var(--color-md-outline-variant)]" aria-hidden="true" />
        <ToolbarButton label={`Terminar edición: ${MEDIA_LABEL[mediaKind].toLowerCase()}`} icon={X} onClick={deselectMedia} />
      </div>
    </div>
  );
};
