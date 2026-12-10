/**
 * Validación y avisos sobre los enlaces de exportación de calendario de Moodle.
 * Módulo puro (sin dependencias de Capacitor ni del navegador) para poder probarlo directo en Node.
 */

const EXPORT_PATH = '/calendar/export_execute.php';

/** Enlace limpio, o null si no es el de exportación del calendario de un Moodle por https. */
export function normalizeCampusLink(value: string): string | null {
  try {
    const url = new URL(value.trim());
    const valid =
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      url.pathname.endsWith(EXPORT_PATH) &&
      Boolean(url.searchParams.get('authtoken'));
    if (!valid) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

/**
 * Aviso si el enlace no es del campus de una universidad. moodle.org es la comunidad mundial de
 * Moodle: quien crea ahí una cuenta por error obtiene un calendario vacío y una sesión de invitado.
 */
export function campusLinkWarning(value: string | undefined): string | null {
  if (!value) return null;
  let host: string;
  try {
    host = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value.trim()) ? value.trim() : `https://${value.trim()}`).hostname.toLowerCase();
  } catch {
    return null;
  }
  const isMoodleOrg = host === 'moodle.org' || host.endsWith('.moodle.org') || host === 'moodle.net' || host.endsWith('.moodle.net');
  if (!isMoodleOrg) return null;
  return 'Ese enlace es de moodle.org, la comunidad mundial de Moodle, no del campus de tu universidad. Entra al aula virtual de tu universidad (su dirección es la de tu universidad, por ejemplo algo.tuuniversidad.edu.ec) y copia allí el enlace de «Exportar calendario».';
}

/** Host legible de un enlace del campus, sin fallar si llega un texto mal formado. */
export function campusHostOf(value: string): string {
  try {
    return new URL(value).host;
  } catch {
    return value;
  }
}
