export interface TextPart {
  text: string;
  /** Dirección a la que lleva, si el trozo es un enlace. */
  url?: string;
}

/**
 * Parte un texto en trozos normales y enlaces (http o https), para poder tocarlos en las fichas. El punto,
 * la coma o el paréntesis que cierran la frase no son parte de la dirección.
 */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"«»]+/gi)) {
    let url = match[0].replace(/[.,;:!?'…]+$/, '');
    // «(ver https://sitio.com/a)»: el paréntesis sobra; en «…/Árbol_(botánica)» es suyo
    while (url.endsWith(')') && url.split(')').length > url.split('(').length) url = url.slice(0, -1).replace(/[.,;:!?'…]+$/, '');
    if (!/^https?:\/\/[^/?#]/i.test(url)) continue;
    if (match.index > from) parts.push({ text: text.slice(from, match.index) });
    parts.push({ text: url, url });
    from = match.index + url.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
