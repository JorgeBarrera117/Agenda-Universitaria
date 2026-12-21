import { compareVersions } from './version.ts';

/**
 * Lectura y validación de public/version.json (sin dependencias de Capacitor, para poder probarla
 * con `node --test`). updateService.ts la usa para consultar las actualizaciones.
 */

const MAX_HIGHLIGHTS = 10;
const MAX_HIGHLIGHT_LENGTH = 200;
const VERSION_PATTERN = /^v?\d+(\.\d+){0,4}$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/i;
const APK_DOWNLOAD_PATTERN = /^https:\/\/github\.com\/jorgebarrera117\/agenda-universitaria\/releases\/download\/[^?#]+\.apk$/i;
const EXE_DOWNLOAD_PATTERN = /^https:\/\/github\.com\/jorgebarrera117\/agenda-universitaria\/releases\/download\/[^?#]+\.exe$/i;

/**
 * Solo se abren enlaces del repositorio y de la web del proyecto: si alguien alterara
 * version.json, no podría mandar a los estudiantes a una descarga falsa en otro sitio.
 */
export function isTrustedUpdateUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    if (url.hostname === 'jorgebarrera117.github.io') return true;
    return url.hostname === 'github.com' && url.pathname.toLowerCase().startsWith('/jorgebarrera117/agenda-universitaria');
  } catch {
    return false;
  }
}

/**
 * Canal propio de Android (ADR 050). Cuando existe, la app de Android ofrece esta versión en lugar
 * de `latestVersion`: así la app nativa reemplaza a la PWA en Android sin que Windows ni la web
 * avisen de una versión que no es para ellos.
 */
export interface AndroidRelease {
  latestVersion: string;
  releaseDate?: string;
  /** Página de la Release de la nativa, para «Descargar desde GitHub» (la última Release puede ser de Windows). */
  apkUrl?: string;
  /** Enlace directo al APK en los Releases del repositorio público. */
  apkDownloadUrl: string;
  /** Huella SHA-256 del APK: la app no instala nada que no coincida. */
  apkSha256: string;
  highlights: string[];
}

export interface UpdateInfo {
  latestVersion: string;
  releaseDate?: string;
  apkUrl?: string;
  /** Enlace directo al APK (releases/download/…) para actualizar desde la propia app. */
  apkDownloadUrl?: string;
  /** Huella SHA-256 del APK: la app no instala nada que no coincida. */
  apkSha256?: string;
  /** Enlace directo al instalador de Windows (.exe) para actualizar la versión de escritorio. */
  desktopDownloadUrl?: string;
  /** Huella SHA-256 del instalador de Windows. */
  desktopSha256?: string;
  webUrl?: string;
  highlights: string[];
  /** Canal propio de Android, si el manifiesto lo trae completo y válido. */
  android?: AndroidRelease;
}

const releaseDateOf = (value: unknown) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : undefined;

const highlightsOf = (value: unknown) =>
  Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.replace(/\s+/g, ' ').trim().slice(0, MAX_HIGHLIGHT_LENGTH))
        .filter(Boolean)
        .slice(0, MAX_HIGHLIGHTS)
    : [];

const sha256Of = (value: unknown) =>
  typeof value === 'string' && SHA256_PATTERN.test(value) ? value.toLowerCase() : undefined;

const downloadOf = (value: unknown, pattern: RegExp) =>
  typeof value === 'string' && pattern.test(value) ? value : undefined;

/**
 * El canal de Android solo vale completo: versión válida, APK del repositorio y su huella. Si le falta
 * algo se ignora entero, y Android sigue con `latestVersion` como hasta ahora.
 */
function parseAndroidRelease(raw: unknown): AndroidRelease | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const data = raw as Record<string, unknown>;
  const latestVersion = typeof data.latestVersion === 'string' ? data.latestVersion.trim() : '';
  const apkDownloadUrl = downloadOf(data.apkDownloadUrl, APK_DOWNLOAD_PATTERN);
  const apkSha256 = sha256Of(data.apkSha256);
  if (!VERSION_PATTERN.test(latestVersion) || !apkDownloadUrl || !apkSha256) return undefined;
  return {
    latestVersion: latestVersion.replace(/^v/i, ''),
    releaseDate: releaseDateOf(data.releaseDate),
    apkUrl: typeof data.apkUrl === 'string' && isTrustedUpdateUrl(data.apkUrl) ? data.apkUrl : undefined,
    apkDownloadUrl,
    apkSha256,
    highlights: highlightsOf(data.highlights),
  };
}

/** Valida el manifiesto descargado: formato de versión, enlaces de confianza y novedades acotadas. */
export function parseVersionManifest(raw: unknown): UpdateInfo {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('El manifiesto de versión no es válido.');
  }
  const data = raw as Record<string, unknown>;
  const latestVersion = typeof data.latestVersion === 'string' ? data.latestVersion.trim() : '';
  if (!VERSION_PATTERN.test(latestVersion)) {
    throw new Error('El manifiesto de versión no indica una versión válida.');
  }
  const url = (value: unknown) => (typeof value === 'string' && isTrustedUpdateUrl(value) ? value : undefined);
  return {
    latestVersion: latestVersion.replace(/^v/i, ''),
    releaseDate: releaseDateOf(data.releaseDate),
    apkUrl: url(data.apkUrl),
    // Descarga directa solo desde los releases del repositorio y siempre con su huella SHA-256
    apkDownloadUrl: downloadOf(data.apkDownloadUrl, APK_DOWNLOAD_PATTERN),
    apkSha256: sha256Of(data.apkSha256),
    desktopDownloadUrl: downloadOf(data.desktopDownloadUrl, EXE_DOWNLOAD_PATTERN),
    desktopSha256: sha256Of(data.desktopSha256),
    webUrl: url(data.webUrl),
    highlights: highlightsOf(data.highlights),
    android: parseAndroidRelease(data.android),
  };
}

/**
 * Lo que ve la app de Android: si el manifiesto trae canal propio, su versión, APK, huella y novedades
 * reemplazan a los generales (aunque `latestVersion` sea más nueva: desde ese momento Android sigue
 * otro camino). Sin canal propio, el manifiesto queda igual.
 */
export function releaseForAndroid(info: UpdateInfo): UpdateInfo {
  const android = info.android;
  if (!android) return info;
  return {
    ...info,
    latestVersion: android.latestVersion,
    releaseDate: android.releaseDate ?? info.releaseDate,
    apkUrl: android.apkUrl ?? info.apkUrl,
    apkDownloadUrl: android.apkDownloadUrl,
    apkSha256: android.apkSha256,
    highlights: android.highlights.length > 0 ? android.highlights : info.highlights,
  };
}

/**
 * ¿remoteVer es posterior a currentVer? Compara numéricamente cada segmento (1.7.10.39 > 1.7.10.38,
 * 1.7.10 < 1.7.10.1, 1.10 > 1.9, 2.0.0 > 1.7.11.33) e ignora una "v" inicial y sufijos como "-beta".
 */
export function isNewerVersion(remoteVer: string, currentVer: string): boolean {
  return compareVersions(remoteVer, currentVer) > 0;
}
