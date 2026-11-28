/**
 * Referencias en formato APA 7 (adaptación al español: «y» entre los dos últimos autores, «s.f.»
 * sin fecha). Se arman como trozos de texto con o sin cursiva, para insertarlas en el apunte con
 * su formato real (no como texto plano).
 */

export type ReferenceKind = 'book' | 'article' | 'web';

export interface ReferenceInput {
  kind: ReferenceKind;
  /** Un autor por línea: «Apellido, Nombre» (o el nombre de una organización). */
  authors: string;
  /** Año (o vacío = s.f.). En páginas web puede llevar día y mes: «2024, 3 de mayo». */
  year: string;
  title: string;
  /** Libro: editorial. Artículo: nombre de la revista. Web: nombre del sitio. */
  source: string;
  edition?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  /** DOI o URL. */
  link?: string;
}

export interface ReferenceSegment {
  text: string;
  italic?: boolean;
}

export const REFERENCE_KIND_LABELS: Record<ReferenceKind, string> = {
  book: 'Libro',
  article: 'Artículo de revista',
  web: 'Página web',
};

interface Author {
  /** Apellido(s) u organización. */
  family: string;
  /** Iniciales («J. A.») o vacío si es una organización. */
  initials: string;
}

/** «Barrera Vergara, Jorge Andrés» → { family: 'Barrera Vergara', initials: 'J. A.' } */
function parseAuthor(line: string): Author | null {
  const clean = line.trim().replace(/\s+/g, ' ');
  if (!clean) return null;
  const comma = clean.indexOf(',');
  if (comma < 0) return { family: clean, initials: '' };
  const family = clean.slice(0, comma).trim();
  const given = clean.slice(comma + 1).trim();
  const initials = given
    .split(/[\s.-]+/)
    .filter(Boolean)
    .map((name) => `${name.charAt(0).toLocaleUpperCase('es')}.`)
    .join(' ');
  return { family, initials };
}

export function parseAuthors(text: string): Author[] {
  return text
    .split(/\n|;/)
    .map(parseAuthor)
    .filter((author): author is Author => author !== null);
}

const authorRef = (author: Author) => (author.initials ? `${author.family}, ${author.initials}` : author.family);

/** Lista de autores de la referencia: hasta 20; con 21 o más, los 19 primeros, «…» y el último. */
function formatAuthorList(authors: Author[]): string {
  const names = authors.map(authorRef);
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length <= 20) return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
  return `${names.slice(0, 19).join(', ')}, … ${names[names.length - 1]}`;
}

/** Termina en punto (sin duplicarlo si ya acaba en . ? !). */
const withPeriod = (text: string) => (/[.?!]$/.test(text) ? text : `${text}.`);

function yearPart(year: string): string {
  const clean = year.trim();
  return `(${clean || 's.f.'}).`;
}

function linkPart(link?: string): ReferenceSegment[] {
  const clean = link?.trim();
  if (!clean) return [];
  // Un DOI suelto («10.1234/abc») se escribe como enlace
  const url = /^10\.\d{4,}\//.test(clean) ? `https://doi.org/${clean}` : clean;
  return [{ text: ` ${url}` }];
}

/** Arma la referencia APA 7 en trozos (los títulos de libro, revista y página van en cursiva). */
export function buildReference(input: ReferenceInput): ReferenceSegment[] {
  const authors = parseAuthors(input.authors);
  const title = input.title.trim();
  const source = input.source.trim();
  const head = authors.length > 0 ? `${withPeriod(formatAuthorList(authors))} ${yearPart(input.year)} ` : '';
  const segments: ReferenceSegment[] = [];

  if (input.kind === 'book') {
    if (head) segments.push({ text: head });
    segments.push({ text: title, italic: true });
    const edition = input.edition?.trim();
    segments.push({ text: edition ? ` (${edition} ed.).` : /[.?!]$/.test(title) ? '' : '.' });
    if (!head) segments.push({ text: ` ${yearPart(input.year)}` });
    if (source) segments.push({ text: ` ${withPeriod(source)}` });
  } else if (input.kind === 'article') {
    if (head) segments.push({ text: head });
    segments.push({ text: `${withPeriod(title)} ` });
    if (!head) segments.push({ text: `${yearPart(input.year)} ` });
    const volume = input.volume?.trim();
    segments.push({ text: volume ? `${source}, ${volume}` : source, italic: true });
    const issue = input.issue?.trim();
    const pages = input.pages?.trim();
    segments.push({ text: `${issue ? `(${issue})` : ''}${pages ? `, ${pages}` : ''}.` });
  } else {
    if (head) segments.push({ text: head });
    segments.push({ text: withPeriod(title), italic: true });
    if (!head) segments.push({ text: ` ${yearPart(input.year)}` });
    // Si el autor es el mismo sitio, el sitio no se repite
    const sameAsAuthor = authors.length === 1 && !authors[0].initials && authors[0].family.toLocaleLowerCase('es') === source.toLocaleLowerCase('es');
    if (source && !sameAsAuthor) segments.push({ text: ` ${withPeriod(source)}` });
  }
  segments.push(...linkPart(input.link));
  return segments.filter((segment) => segment.text.length > 0);
}

/** Cita en el texto, entre paréntesis: (Pérez, 2020), (Pérez y Gómez, 2020), (Pérez et al., 2020). */
export function buildCitation(input: ReferenceInput): string {
  const authors = parseAuthors(input.authors);
  const year = input.year.trim().split(',')[0].trim() || 's.f.';
  let who: string;
  if (authors.length === 0) {
    const short = input.title.trim().split(/\s+/).slice(0, 4).join(' ');
    who = input.kind === 'article' ? `«${short}»` : short;
  } else if (authors.length === 1) {
    who = authors[0].family;
  } else if (authors.length === 2) {
    who = `${authors[0].family} y ${authors[1].family}`;
  } else {
    who = `${authors[0].family} et al.`;
  }
  return `(${who}, ${year})`;
}
