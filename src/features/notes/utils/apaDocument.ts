import type { Editor, JSONContent } from '@tiptap/react';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { ReferenceSegment } from './apaReferences';

/**
 * Piezas APA 7 del apunte: portada de estudiante y la sección «Referencias» (sangría francesa y
 * orden alfabético). Trabajan sobre el documento de Tiptap/ProseMirror con su formato real.
 */

export interface CoverInfo {
  title: string;
  /** Curso: «INF-202 Estructuras de Datos» (vacío si el apunte es personal). */
  course: string;
}

const REFERENCES_TITLE = 'Referencias';

const centered = (text: string, bold = false): JSONContent => ({
  type: 'paragraph',
  attrs: { textAlign: 'center' },
  ...(text ? { content: [{ type: 'text', text, ...(bold ? { marks: [{ type: 'bold' }] } : {}) }] } : {}),
});

function longDate(date: Date): string {
  return new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

/**
 * Portada de estudiante (APA 7): título en negrita a un tercio de la hoja, luego autor, institución,
 * curso, docente y fecha, todo centrado; después un salto de página. Los datos que la app no conoce
 * quedan como texto para reemplazar.
 */
export function insertCoverPage(editor: Editor, info: CoverInfo): void {
  const content: JSONContent[] = [
    centered(''),
    centered(''),
    centered(''),
    centered(info.title.trim() || 'Título del trabajo', true),
    centered(''),
    centered('Nombre del autor'),
    centered('Facultad o departamento, Universidad'),
    centered(info.course.trim() || 'Código y nombre del curso'),
    centered('Nombre del docente'),
    centered(longDate(new Date())),
    { type: 'pageBreak' },
  ];
  editor.chain().focus().insertContentAt(0, content).setTextSelection(1).run();
}

interface ReferencesSection {
  /** Posición del título «Referencias». */
  headingPos: number;
  /** Desde dónde empiezan las referencias (justo después del título). */
  start: number;
  /** Hasta dónde llegan (antes del siguiente título o salto de página, o el final). */
  end: number;
  items: { pos: number; node: PMNode }[];
}

function findReferences(doc: PMNode): ReferencesSection | null {
  let section: ReferencesSection | null = null;
  let collecting = false;
  doc.forEach((node, offset) => {
    if (section && !collecting) return;
    const isHeading = node.type.name === 'heading';
    if (!section) {
      if (isHeading && node.textContent.trim().toLocaleLowerCase('es') === REFERENCES_TITLE.toLocaleLowerCase('es')) {
        const start = offset + node.nodeSize;
        section = { headingPos: offset, start, end: start, items: [] };
        collecting = true;
      }
      return;
    }
    if (isHeading || node.type.name === 'pageBreak') {
      collecting = false;
      return;
    }
    if (node.type.name === 'paragraph') section.items.push({ pos: offset, node });
    section.end = offset + node.nodeSize;
  });
  return section;
}

/** Crea la sección «Referencias» al final (en una página nueva) si todavía no existe. */
export function ensureReferencesSection(editor: Editor): void {
  if (findReferences(editor.state.doc)) return;
  const end = editor.state.doc.content.size;
  editor
    .chain()
    .focus()
    .insertContentAt(end, [
      { type: 'pageBreak' },
      { type: 'heading', attrs: { level: 1, textAlign: 'center' }, content: [{ type: 'text', text: REFERENCES_TITLE }] },
      { type: 'paragraph', attrs: { hanging: true } },
    ])
    .run();
}

/** Lleva el cursor a la primera referencia vacía (o al final de la sección) para escribir. */
export function focusReferences(editor: Editor): void {
  const section = findReferences(editor.state.doc);
  if (!section) return;
  const empty = section.items.find((item) => item.node.textContent.trim() === '');
  const target = empty ? empty.pos + 1 : Math.max(section.start, section.end - 1);
  editor.chain().focus().setTextSelection(target).scrollIntoView().run();
}

const sortKey = (node: PMNode) => node.textContent.trim();
const compare = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' });

/** Inserta una referencia en su lugar alfabético (o en la primera vacía) con sangría francesa. */
export function insertReference(editor: Editor, segments: ReferenceSegment[]): void {
  ensureReferencesSection(editor);
  const { state } = editor;
  const section = findReferences(state.doc);
  if (!section) return;
  const { schema } = state;
  const italic = schema.marks.italic;
  const paragraph = schema.nodes.paragraph.create(
    { hanging: true },
    segments.map((segment) => schema.text(segment.text, segment.italic && italic ? [italic.create()] : []))
  );
  const key = sortKey(paragraph);
  const tr = state.tr;
  const empty = section.items.find((item) => item.node.textContent.trim() === '');
  if (empty) tr.delete(empty.pos, empty.pos + empty.node.nodeSize);
  const remaining = section.items.filter((item) => item !== empty);
  const before = remaining.find((item) => compare(key, sortKey(item.node)) < 0);
  const insertAt = tr.mapping.map(before ? before.pos : remaining.length > 0 ? remaining[remaining.length - 1].pos + remaining[remaining.length - 1].node.nodeSize : section.start);
  tr.insert(insertAt, paragraph);
  editor.view.dispatch(tr.scrollIntoView());
}

/** Ordena alfabéticamente las referencias (las vacías al final). Devuelve cuántas ordenó. */
export function sortReferences(editor: Editor): number {
  const { state } = editor;
  const section = findReferences(state.doc);
  if (!section || section.items.length < 2) return section?.items.length ?? 0;
  const first = section.items[0];
  const last = section.items[section.items.length - 1];
  const sorted = [...section.items]
    .map((item) => item.node)
    .sort((a, b) => {
      const ka = sortKey(a);
      const kb = sortKey(b);
      if (!ka) return 1;
      if (!kb) return -1;
      return compare(ka, kb);
    });
  // Solo si las referencias son seguidas (sin otros bloques en medio) se reemplaza el tramo entero
  const contiguous = section.items.every((item, index) => index === 0 || item.pos === section.items[index - 1].pos + section.items[index - 1].node.nodeSize);
  if (!contiguous) return 0;
  const tr = state.tr.replaceWith(first.pos, last.pos + last.node.nodeSize, sorted);
  editor.view.dispatch(tr);
  return sorted.length;
}
