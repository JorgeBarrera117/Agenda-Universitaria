const KB = 1024;
const MB = KB * 1024;
const GB = MB * 1024;

const number = (value: number, decimals: number) =>
  value.toLocaleString('es-ES', { maximumFractionDigits: decimals });

/**
 * Tamaño de un archivo en español, igual en toda la app: «820 KB», «3,1 MB». Con coma, sin decimales en
 * los KB y con uno, si hace falta, en los MB.
 */
export function formatBytes(bytes: number): string {
  if (bytes < KB) return `${Math.max(0, Math.round(bytes))} B`;
  if (bytes < MB) return `${number(bytes / KB, 0)} KB`;
  if (bytes < GB) return `${number(bytes / MB, 1)} MB`;
  return `${number(bytes / GB, 1)} GB`;
}
