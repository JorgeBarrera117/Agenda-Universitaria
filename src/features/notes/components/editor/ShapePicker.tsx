import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '../../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../../shared/components/Modal';
import { SHAPES, SHAPE_COLORS, drawShape, type Shape, type ShapeColor, type ShapeImage, type ShapeKind } from '../../utils/noteShapes';

interface ShapePickerProps {
  /** La forma del apunte que se está cambiando; null para una nueva. */
  savedShape: Shape | null;
  onClose: () => void;
  onChoose: (attrs: ShapeImage) => void;
}

/** Cuadro para elegir una forma y su color. */
export const ShapePicker: React.FC<ShapePickerProps> = ({ savedShape, onClose, onChoose }) => {
  const [kind, setKind] = useState<ShapeKind>(savedShape?.kind ?? 'rectangle');
  const [color, setColor] = useState<ShapeColor>(savedShape?.color ?? '#3569a6');
  const save = () => {
    const image = drawShape({ kind, color });
    if (image) onChoose(image);
  };
  return (
    <Modal isOpen onClose={onClose} title={savedShape ? 'Editar forma' : 'Insertar forma'} maxWidth="md">
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Formas">
        {SHAPES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={kind === id}
            onClick={() => setKind(id)}
            className={`flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-xs font-semibold transition-colors ${
              kind === id
                ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)]'
            }`}
          >
            {/* La forma se ve ya con el color elegido */}
            <span style={{ color }} aria-hidden="true">
              <Icon className="h-7 w-7" fill={id === 'arrow' ? 'none' : 'currentColor'} />
            </span>
            {label}
          </button>
        ))}
      </div>
      <p className="mb-2 mt-4 text-xs font-bold text-[var(--color-md-on-surface-variant)]">Color</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Color de la forma">
        {SHAPE_COLORS.map(({ label, value }) => (
          <button
            key={value}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={color === value}
            onClick={() => setColor(value)}
            className={`grid h-11 w-11 place-items-center rounded-full ${color === value ? 'bg-[var(--color-md-primary-container)]' : ''}`}
          >
            <span className="grid h-8 w-8 place-items-center rounded-full text-white" style={{ backgroundColor: value }}>
              {color === value && <Check className="h-4 w-4" aria-hidden="true" />}
            </span>
          </button>
        ))}
      </div>
      <ModalActions>
        <Button variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button onClick={save}>{savedShape ? 'Guardar' : 'Insertar'}</Button>
      </ModalActions>
    </Modal>
  );
};
