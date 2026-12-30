import React, { useState } from 'react';
import { ArrowLeftRight, CaseSensitive, Circle, Copy, Diamond, Palette, Pencil, Plus, RectangleHorizontal, Shapes, Spline, StickyNote, Trash2, Type, Waypoints, X } from 'lucide-react';
import type { DiagramEditorState } from '../../hooks/useDiagramEditor';
import { PAPER, linkPieces, linkShape } from '../../utils/diagramGeometry';
import {
  DEFAULT_LOOK,
  DIAGRAM_COLORS,
  LINE_HEADS,
  LINE_SHAPES,
  LINE_STYLES,
  LINE_WIDTHS,
  NODE_KINDS,
  TEXT_SCALES,
  type DiagramColor,
  type DiagramNode,
  type LineHead,
  type LineShape,
  type LineStyle,
  type LinkLook,
  type NodeKind,
  type TextScale,
} from '../../utils/diagramModel';

const KIND_ICONS: Record<NodeKind, typeof Circle> = { box: RectangleHorizontal, ellipse: Circle, diamond: Diamond, note: StickyNote, text: Type };
type Panel = 'color' | 'kind' | 'text-size' | 'line' | 'start' | 'end';

const keysOf = <K extends string>(table: Record<K, unknown>) => Object.keys(table) as K[];

interface ChipProps {
  label: string;
  isActive: boolean;
  onClick: () => void;
  /** Solo el dibujo; el nombre queda para el lector de pantalla y la ayuda. */
  iconOnly?: boolean;
  children?: React.ReactNode;
}

const Chip: React.FC<ChipProps> = ({ label, isActive, onClick, iconOnly = false, children }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={isActive}
    onClick={onClick}
    className={`flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors ${iconOnly ? 'px-1.5' : 'px-3'} ${
      isActive ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]' : 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-highest)]'
    }`}
  >
    {children}
    {!iconOnly && <span className="whitespace-nowrap">{label}</span>}
  </button>
);

const PREVIEW_NODE: Omit<DiagramNode, 'id' | 'x' | 'y'> = { kind: 'box', w: 20, h: 20, text: '', color: 'tinta', size: 'm' };

/** Muestra de una línea, dibujada igual que en el diagrama pero con el color del botón. */
const LinePreview: React.FC<{ look: Partial<LinkLook> }> = ({ look }) => {
  const isBent = look.shape === 'elbow' || look.shape === 'curve';
  const full = { ...DEFAULT_LOOK, end: 'none' as const, ...look };
  const shape = linkShape(full, { ...PREVIEW_NODE, id: 'a', x: -17, y: isBent ? -5 : 2 }, { ...PREVIEW_NODE, id: 'b', x: 41, y: isBent ? 9 : 2 });
  return (
    <svg width="44" height="24" viewBox="0 0 44 24" aria-hidden="true" className="shrink-0">
      {linkPieces(full, shape).map((piece, index) =>
        piece.type === 'path' ? (
          <path key={index} d={piece.d} fill={!piece.fill || piece.fill === PAPER ? 'none' : 'currentColor'} stroke={piece.stroke && 'currentColor'} strokeWidth={piece.width} strokeDasharray={piece.dash?.join(' ')} strokeLinecap="round" strokeLinejoin="round" />
        ) : null
      )}
    </svg>
  );
};

interface BarButtonProps {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  isActive?: boolean;
  /** Abre una fila de opciones encima. */
  expands?: boolean;
  title?: string;
  children?: React.ReactNode;
}

const BarButton: React.FC<BarButtonProps> = ({ label, icon: Icon, onClick, isActive = false, expands = false, title, children }) => (
  <button
    type="button"
    onClick={onClick}
    title={title ?? label}
    aria-expanded={expands ? isActive : undefined}
    aria-pressed={!expands && isActive ? true : undefined}
    className={`flex h-14 min-w-[60px] shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-xs font-semibold transition-colors ${
      isActive ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]' : 'text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)]'
    }`}
  >
    {children ?? <Icon className="h-5 w-5" aria-hidden="true" />}
    <span className="whitespace-nowrap leading-none">{label}</span>
  </button>
);

interface DiagramBarProps {
  editor: DiagramEditorState;
  onAdd: (kind: NodeKind) => void;
  /** Teléfono: con algo elegido, sus opciones ocupan el lugar de los botones de añadir. */
  isNarrow: boolean;
}

/** Barra del diagrama: añadir objetos y cambiar lo elegido. Sus opciones salen en una fila encima. */
export const DiagramBar: React.FC<DiagramBarProps> = ({ editor, onAdd, isNarrow }) => {
  const { node, link, joining, setJoining, setEditingId, changeNode, changeLink } = editor;
  const [openPanel, setOpenPanel] = useState<Panel | null>(null);
  const kindOfSelection = node ? 'node' : link ? 'link' : null;
  const [prevKind, setPrevKind] = useState(kindOfSelection);
  // Las opciones de un objeto no son las de una línea
  if (prevKind !== kindOfSelection) {
    setPrevKind(kindOfSelection);
    setOpenPanel(null);
  }
  const toggle = (panel: Panel) => setOpenPanel((current) => (current === panel ? null : panel));
  const divider = <span className="mx-1 h-9 w-px shrink-0 self-center bg-[var(--color-md-outline-variant)]" aria-hidden="true" />;
  const selected = node ?? link;

  if (joining && node) {
    return (
      <div role="status" className="flex min-h-[72px] items-center gap-3 px-4">
        <Waypoints className="h-5 w-5 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm font-semibold text-[var(--color-md-on-surface)]">Toca el objeto al que va la línea.</p>
        <button type="button" onClick={() => setJoining(false)} className="min-h-11 shrink-0 rounded-full px-4 text-sm font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]">
          Cancelar
        </button>
      </div>
    );
  }

  const panel = selected && openPanel && (
    <div role="group" aria-label="Opciones" className="m3-menu-enter flex gap-2 overflow-x-auto px-3 pt-2 [scrollbar-width:none] sm:flex-wrap sm:justify-center [&::-webkit-scrollbar]:hidden">
      {openPanel === 'color' &&
        keysOf<DiagramColor>(DIAGRAM_COLORS).map((id) => {
          const { label, fill, stroke } = DIAGRAM_COLORS[id];
          return (
            <Chip key={id} label={label} iconOnly isActive={selected.color === id} onClick={() => editor.setColor(id)}>
              <span className="h-7 w-7 rounded-full border-[3px]" style={{ backgroundColor: node ? fill : stroke, borderColor: node ? stroke : fill }} aria-hidden="true" />
            </Chip>
          );
        })}
      {openPanel === 'kind' &&
        node &&
        keysOf<NodeKind>(NODE_KINDS).map((id) => {
          const Icon = KIND_ICONS[id];
          return (
            <Chip key={id} label={NODE_KINDS[id].label} isActive={node.kind === id} onClick={() => changeNode({ kind: id })}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </Chip>
          );
        })}
      {openPanel === 'text-size' && node && keysOf<TextScale>(TEXT_SCALES).map((id) => <Chip key={id} label={TEXT_SCALES[id].label} isActive={node.size === id} onClick={() => changeNode({ size: id })} />)}
      {openPanel === 'line' && link && (
        <>
          {keysOf<LineShape>(LINE_SHAPES).map((id) => (
            <Chip key={id} label={LINE_SHAPES[id]} isActive={link.shape === id} onClick={() => changeLink({ shape: id })}>
              <LinePreview look={{ shape: id }} />
            </Chip>
          ))}
          {keysOf<LineStyle>(LINE_STYLES).map((id) => (
            <Chip key={id} label={LINE_STYLES[id]} iconOnly isActive={link.style === id} onClick={() => changeLink({ style: id })}>
              <LinePreview look={{ style: id }} />
            </Chip>
          ))}
          {Object.entries(LINE_WIDTHS).map(([width, label]) => (
            <Chip key={width} label={label} iconOnly isActive={link.width === Number(width)} onClick={() => changeLink({ width: Number(width) })}>
              <LinePreview look={{ width: Number(width) }} />
            </Chip>
          ))}
        </>
      )}
      {(openPanel === 'start' || openPanel === 'end') &&
        link &&
        keysOf<LineHead>(LINE_HEADS).map((id) => (
          <Chip key={id} label={LINE_HEADS[id]} iconOnly isActive={link[openPanel] === id} onClick={() => changeLink({ [openPanel]: id })}>
            <LinePreview look={{ [openPanel]: id }} />
          </Chip>
        ))}
    </div>
  );

  return (
    <>
      {panel}
      <div role="toolbar" aria-label="Herramientas del diagrama" className="flex min-h-[72px] items-center gap-1 overflow-x-auto px-3 [scrollbar-width:none] sm:justify-center [&::-webkit-scrollbar]:hidden">
        {isNarrow && selected ? (
          <BarButton label="Añadir" icon={Plus} onClick={() => editor.select(null)} title="Volver a los botones de añadir" />
        ) : (
          keysOf<NodeKind>(NODE_KINDS).map((id) => <BarButton key={id} label={NODE_KINDS[id].label} icon={KIND_ICONS[id]} onClick={() => onAdd(id)} title={`Añadir: ${NODE_KINDS[id].label.toLowerCase()}`} />)
        )}
        {selected && divider}
        {node && (
          <>
            <BarButton label="Unir" icon={Waypoints} onClick={() => setJoining(true)} title="Unir con otro objeto" />
            <BarButton label="Escribir" icon={Pencil} onClick={() => setEditingId(node.id)} title="Escribir en el objeto" />
            <BarButton label="Color" icon={Palette} onClick={() => toggle('color')} isActive={openPanel === 'color'} expands />
            <BarButton label="Forma" icon={Shapes} onClick={() => toggle('kind')} isActive={openPanel === 'kind'} expands />
            <BarButton label="Letra" icon={CaseSensitive} onClick={() => toggle('text-size')} isActive={openPanel === 'text-size'} expands title="Tamaño de la letra" />
            <BarButton label="Duplicar" icon={Copy} onClick={editor.duplicate} />
          </>
        )}
        {link && (
          <>
            <BarButton label="Línea" icon={Spline} onClick={() => toggle('line')} isActive={openPanel === 'line'} expands title="Tipo, trazo y grosor de la línea" />
            <BarButton label="Inicio" icon={X} onClick={() => toggle('start')} isActive={openPanel === 'start'} expands title="Punta del inicio">
              <LinePreview look={{ start: link.start }} />
            </BarButton>
            <BarButton label="Invertir" icon={ArrowLeftRight} onClick={editor.swap} title="Intercambiar las puntas" />
            <BarButton label="Final" icon={X} onClick={() => toggle('end')} isActive={openPanel === 'end'} expands title="Punta del final">
              <LinePreview look={{ end: link.end }} />
            </BarButton>
            <BarButton label="Color" icon={Palette} onClick={() => toggle('color')} isActive={openPanel === 'color'} expands />
            <BarButton label="Escribir" icon={Pencil} onClick={() => setEditingId(link.id)} title="Escribir sobre la línea" />
          </>
        )}
        {selected && <BarButton label="Quitar" icon={Trash2} onClick={editor.remove} title={node ? 'Quitar el objeto y sus líneas' : 'Quitar la línea'} />}
      </div>
    </>
  );
};
