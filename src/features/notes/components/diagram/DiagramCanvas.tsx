import React, { useEffect, useRef } from 'react';
import { draftShape, pointerNode, type DiagramEditorState } from '../../hooks/useDiagramEditor';
import type { Corner, DiagramStage } from '../../hooks/useDiagramStage';
import { labelPieces, labelRect, linkPieces, nodePieces, shapeOfLink, textWidth, type LinkShape, type Piece } from '../../utils/diagramGeometry';
import { DIAGRAM_FONT, measureText } from '../../utils/diagramImage';
import { NODE_KINDS, SIDES, TEXT_SCALES, describeDiagram, type DiagramNode, type Side } from '../../utils/diagramModel';

const CORNERS: { id: Corner; x: 0 | 1; y: 0 | 1; cursor: string }[] = [
  { id: 'nw', x: 0, y: 0, cursor: 'nwse-resize' },
  { id: 'ne', x: 1, y: 0, cursor: 'nesw-resize' },
  { id: 'sw', x: 0, y: 1, cursor: 'nesw-resize' },
  { id: 'se', x: 1, y: 1, cursor: 'nwse-resize' },
];
/** Marcas de lo elegido. Fijo: el papel es blanco también en modo oscuro, y ahí el color del tema no se vería. */
const ACCENT = '#2f5f98';

const PieceView: React.FC<{ piece: Piece }> = ({ piece }) =>
  piece.type === 'text' ? (
    <text x={piece.x} y={piece.y} fontSize={piece.px} fill={piece.color} textAnchor="middle" dominantBaseline="central" pointerEvents="none">
      {piece.text}
    </text>
  ) : (
    <path d={piece.d} fill={piece.fill ?? 'none'} stroke={piece.stroke} strokeWidth={piece.width} strokeDasharray={piece.dash?.join(' ')} strokeLinecap="round" strokeLinejoin="round" />
  );

const Pieces: React.FC<{ pieces: readonly Piece[] }> = ({ pieces }) => pieces.map((piece, index) => <PieceView key={index} piece={piece} />);

/** Dónde va el punto para tirar una línea desde cada lado (fuera del objeto, lejos de las esquinas). */
function sidePoint({ x, y, w, h }: DiagramNode, side: Side, gap: number) {
  if (side === 'left') return { x: x - gap, y: y + h / 2 };
  if (side === 'right') return { x: x + w + gap, y: y + h / 2 };
  return { x: x + w / 2, y: side === 'top' ? y - gap : y + h + gap };
}

interface DiagramCanvasProps {
  editor: DiagramEditorState;
  stage: DiagramStage;
  children?: React.ReactNode;
}

/** El lienzo del diagrama: objetos, líneas y los puntos para cambiar su tamaño y unirlos. */
export const DiagramCanvas: React.FC<DiagramCanvasProps> = ({ editor, stage, children }) => {
  const { diagram, node, link, editingId, joining, look } = editor;
  const { stageRef, size, view, guides, pull, handlers } = stage;
  const px = 1 / view.zoom;
  const find = (id: string) => diagram.nodes.find((item) => item.id === id);
  const selectedShape = link && shapeOfLink(diagram, link);

  let draft: { shape: LinkShape; pieces: Piece[] } | null = null;
  const fixed = pull && find(pull.from);
  if (pull && fixed) {
    const other = (pull.target && find(pull.target)) || pointerNode(pull.point.x, pull.point.y);
    const moved = pull.moving && diagram.links.find((item) => item.id === pull.moving?.id);
    const paint = moved ?? look;
    const shape = pull.moving?.end === 'from' ? draftShape(paint, other, fixed) : draftShape(paint, fixed, other);
    draft = { shape, pieces: linkPieces(paint, shape) };
  }

  return (
    <div
      ref={stageRef}
      {...handlers}
      className="relative min-h-0 flex-1 touch-none select-none overflow-hidden bg-white"
      style={{
        // Papel con puntos: ayuda a ver cuánto se mueve la vista
        backgroundImage: 'radial-gradient(#d5dae1 1px, transparent 1px)',
        backgroundSize: `${24 * view.zoom}px ${24 * view.zoom}px`,
        backgroundPosition: `${-view.x * view.zoom}px ${-view.y * view.zoom}px`,
      }}
    >
      <svg
        width={size.width}
        height={size.height}
        viewBox={`${view.x} ${view.y} ${Math.max(1, size.width) * px} ${Math.max(1, size.height) * px}`}
        role="img"
        aria-label={diagram.nodes.length > 0 ? describeDiagram(diagram) : 'Diagrama vacío'}
        className="absolute inset-0"
        style={{ fontFamily: DIAGRAM_FONT }}
      >
        {diagram.links.map((item) => {
          const shape = shapeOfLink(diagram, item);
          if (!shape || pull?.moving?.id === item.id) return null;
          return (
            <g key={item.id} data-hit={`link:${item.id}`} className="cursor-pointer">
              {/* Más ancha que la línea para acertar con el dedo */}
              <path d={shape.d} fill="none" stroke="transparent" strokeWidth={Math.max(26 * px, item.width)} />
              {item.id === link?.id && <path d={shape.d} fill="none" stroke={ACCENT} strokeOpacity={0.22} strokeWidth={item.width + 10 * px} strokeLinecap="round" />}
              <Pieces pieces={linkPieces(item, shape)} />
            </g>
          );
        })}
        {diagram.nodes.map((item) => (
          <g key={item.id} data-hit={`node:${item.id}`} className={joining ? 'cursor-pointer' : 'cursor-move'}>
            {item.kind === 'text' && <rect x={item.x} y={item.y} width={item.w} height={item.h} fill="transparent" />}
            <Pieces pieces={nodePieces(item.id === editingId ? { ...item, text: '' } : item, measureText)} />
            {!item.text && item.id !== editingId && (
              <text x={item.x + item.w / 2} y={item.y + item.h / 2} fontSize={TEXT_SCALES[item.size].px} fill="#5b6472" textAnchor="middle" dominantBaseline="central">
                Escribe
              </text>
            )}
          </g>
        ))}
        {diagram.links.map((item) => {
          const shape = item.text && item.id !== editingId && pull?.moving?.id !== item.id && shapeOfLink(diagram, item);
          return (
            shape && (
              <g key={item.id} data-hit={`link:${item.id}`} className="cursor-pointer">
                <Pieces pieces={labelPieces(item.text, shape, measureText)} />
              </g>
            )
          );
        })}
        {draft && (
          <g pointerEvents="none">
            <Pieces pieces={draft.pieces} />
          </g>
        )}
        {[pull?.target, joining ? node?.id : null].map((id) => {
          const target = id && find(id);
          return target ? <rect key={id} x={target.x - 5 * px} y={target.y - 5 * px} width={target.w + 10 * px} height={target.h + 10 * px} rx={8 * px} fill="none" stroke={ACCENT} strokeWidth={3 * px} pointerEvents="none" /> : null;
        })}
        {guides.map((guide) => (
          <path
            key={guide.axis}
            d={guide.axis === 'x' ? `M${guide.at} ${guide.from - 12 * px}V${guide.to + 12 * px}` : `M${guide.from - 12 * px} ${guide.at}H${guide.to + 12 * px}`}
            stroke={ACCENT}
            strokeWidth={1.5 * px}
            strokeDasharray={`${4 * px} ${3 * px}`}
            pointerEvents="none"
          />
        ))}
        {node && !joining && !pull && editingId !== node.id && (
          <g>
            <rect x={node.x} y={node.y} width={node.w} height={node.h} fill="none" stroke={ACCENT} strokeWidth={1.5 * px} pointerEvents="none" />
            {CORNERS.map((corner) => (
              <g key={corner.id} data-hit={`corner:${corner.id}`} style={{ cursor: corner.cursor }}>
                <circle cx={node.x + node.w * corner.x} cy={node.y + node.h * corner.y} r={15 * px} fill="transparent" />
                <circle cx={node.x + node.w * corner.x} cy={node.y + node.h * corner.y} r={6 * px} fill="#ffffff" stroke={ACCENT} strokeWidth={2 * px} />
              </g>
            ))}
            {SIDES.map((side) => {
              const { x, y } = sidePoint(node, side, 26 * px);
              return (
                <g key={side} data-hit={`side:${side}`} style={{ cursor: 'crosshair' }}>
                  <circle cx={x} cy={y} r={20 * px} fill="transparent" />
                  <circle cx={x} cy={y} r={9 * px} fill={ACCENT} stroke="#ffffff" strokeWidth={2 * px} />
                  <path d={`M${x - 4 * px} ${y}H${x + 4 * px}M${x} ${y - 4 * px}V${y + 4 * px}`} stroke="#ffffff" strokeWidth={1.8 * px} strokeLinecap="round" pointerEvents="none" />
                </g>
              );
            })}
          </g>
        )}
        {link && selectedShape && !pull && editingId !== link.id && (
          <g>
            {/* Un poco dentro del objeto: así no tapan la punta que se está eligiendo */}
            {([['from', selectedShape.start], ['to', selectedShape.end]] as const).map(([end, { point, direction }]) => {
              const x = point.x + direction.x * 10 * px;
              const y = point.y + direction.y * 10 * px;
              return (
                <g key={end} data-hit={`end:${end}`} style={{ cursor: 'grab' }}>
                  <circle cx={x} cy={y} r={18 * px} fill="transparent" />
                  <circle cx={x} cy={y} r={7 * px} fill="#ffffff" stroke={ACCENT} strokeWidth={2.5 * px} />
                </g>
              );
            })}
          </g>
        )}
      </svg>
      <TextBox key={editingId ?? 'none'} editor={editor} stage={stage} />
      {children}
    </div>
  );
};

/** El texto se escribe encima del propio objeto, con su letra y su tamaño. */
const TextBox: React.FC<{ editor: DiagramEditorState; stage: DiagramStage }> = ({ editor, stage }) => {
  const { diagram, editingId, saveText, setEditingId } = editor;
  const { view, reveal, size } = stage;
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const node = diagram.nodes.find((item) => item.id === editingId);
  const link = diagram.links.find((item) => item.id === editingId);
  const shape = link && shapeOfLink(diagram, link);

  // Al abrirse el teclado del teléfono cambia el alto: el objeto debe seguir a la vista
  useEffect(() => {
    if (node) reveal(node);
    else if (link && shape) reveal(labelRect(link.text || 'Texto', shape, measureText));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId, size.height]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    box.focus();
    box.setSelectionRange(0, box.value.length);
  }, []);

  if (!node && !(link && shape)) return null;
  const fontPx = (node ? TEXT_SCALES[node.size].px : 15) * view.zoom;
  const width = (node ? textWidth(node) : 180) * view.zoom;
  const middle = node ? { x: node.x + node.w / 2, y: node.y + node.h / 2 } : (shape?.middle ?? { x: 0, y: 0 });
  const grow = (box: HTMLTextAreaElement) => {
    box.style.height = '0';
    box.style.height = `${box.scrollHeight}px`;
  };
  return (
    <textarea
      ref={(box) => {
        boxRef.current = box;
        if (box) grow(box);
      }}
      defaultValue={node?.text ?? link?.text ?? ''}
      maxLength={600}
      rows={1}
      aria-label={node ? `Texto: ${NODE_KINDS[node.kind].label.toLowerCase()}` : 'Texto de la línea'}
      onChange={(event) => grow(event.currentTarget)}
      onBlur={(event) => saveText(event.currentTarget.value)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          setEditingId(null);
        } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey || (link && !event.shiftKey))) {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      className="absolute resize-none select-text overflow-hidden rounded-lg border-0 bg-white/80 p-0 text-center leading-[1.3] text-[#1f2937] outline outline-2 outline-offset-4 outline-[#2f5f98]"
      style={{
        left: (middle.x - view.x) * view.zoom - width / 2,
        top: (middle.y - view.y) * view.zoom,
        width,
        transform: 'translateY(-50%)',
        fontFamily: DIAGRAM_FONT,
        fontSize: fontPx,
      }}
    />
  );
};
