/** Extensión de un archivo, en minúsculas («Guía.PDF» → «pdf»). Sin extensión, «bin». */
export function extensionOf(fileName: string): string {
  const match = /[^.]\.([a-z0-9]{1,10})$/i.exec(fileName.trim());
  return match ? match[1].toLowerCase() : 'bin';
}

/** Nombre sin su extensión: lo que se edita al cambiar el nombre. */
export function baseNameOf(name: string, extension: string): string {
  const suffix = `.${extension}`.toLowerCase();
  return extension && name.toLowerCase().endsWith(suffix) && name.length > suffix.length ? name.slice(0, -suffix.length) : name;
}

/** Nombre nuevo con la extensión de siempre: sin ella, el sistema no sabría con qué abrirlo. */
export function renamedFile(newBaseName: string, currentName: string, extension: string): string {
  const base = newBaseName.replace(/\s+/g, ' ').trim();
  if (!base) return currentName;
  const kept = currentName.slice(baseNameOf(currentName, extension).length);
  return kept && base.toLowerCase().endsWith(kept.toLowerCase()) ? base : `${base}${kept}`;
}

const KNOWN_SITES: readonly [RegExp, string][] = [
  [/(^|\.)drive\.google\.com$/, 'Google Drive'],
  [/(^|\.)docs\.google\.com$/, 'Documento de Google'],
  [/(^|\.)classroom\.google\.com$/, 'Google Classroom'],
  [/(^|\.)(onedrive\.live\.com|1drv\.ms|sharepoint\.com)$/, 'OneDrive'],
  [/(^|\.)(notion\.so|notion\.site)$/, 'Notion'],
  [/(^|\.)dropbox\.com$/, 'Dropbox'],
  [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
];

/** Nombre que se propone para un enlace: el del sitio («Google Drive») o su dirección corta («uni.edu»). */
export function siteNameOf(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, '');
    return KNOWN_SITES.find(([pattern]) => pattern.test(host))?.[1] ?? host;
  } catch {
    return '';
  }
}
