import { useRef } from 'react';
import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import { GripVertical } from 'lucide-react';
import { VoiceNoteEmbed } from './VoiceNotes';
import { startBlockDrag } from '../utils/blockDrag';

/**
 * Reproductor de la nota de voz dentro del editor. Se selecciona con un toque (barra de acciones:
 * mover, subir, bajar, quitar del texto). El asa de la izquierda (⋮⋮) la arrastra a otro lugar del
 * apunte con el dedo o el mouse, como una foto.
 */
export const VoiceNoteNodeView = ({ node, editor, deleteNode, selected }: ReactNodeViewProps) => {
  const audioId = typeof node.attrs.audioId === 'string' ? node.attrs.audioId : '';
  const name = typeof node.attrs.name === 'string' ? node.attrs.name : '';
  const wrapperRef = useRef<HTMLDivElement>(null);
  return (
    <NodeViewWrapper ref={wrapperRef} className={`voice-note-node flex items-center gap-1 ${editor.isEditable && selected ? 'is-selected' : ''}`} data-drag-handle={editor.isEditable ? "" : undefined}>
      {editor.isEditable && <button
        type="button"
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button !== 0) return;
          event.preventDefault();
          event.stopPropagation();
          startBlockDrag(editor.view, node, event.nativeEvent, {
            handle: event.currentTarget,
            source: wrapperRef.current,
            ghost: { label: name || 'Nota de voz' },
          });
        }}
        aria-label={`Mover ${name || 'la nota de voz'}: arrástrala a otro lugar del apunte`}
        title="Arrastra para mover la nota de voz"
        className="flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-surface-container-high)] active:cursor-grabbing"
      >
        <GripVertical className="h-5 w-5" aria-hidden="true" />
      </button>}
      <div className="min-w-0 flex-1">
        <VoiceNoteEmbed audioId={audioId} fallbackName={name} onRemoved={editor.isEditable ? deleteNode : undefined} readOnly={!editor.isEditable} />
      </div>
    </NodeViewWrapper>
  );
};
