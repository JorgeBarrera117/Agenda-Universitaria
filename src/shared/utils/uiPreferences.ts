/**
 * Helpers centralizados para preferencias visuales locales (localStorage).
 *
 * Cada función tolera entornos sin almacenamiento (modo privado, cuota llena o SSR) sin romper la UI.
 * Los llamadores conservan sus claves y valores serializados exactos para no perder preferencias guardadas.
 */

export function getStringPref(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function setStringPref(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Preferencia solo visual: si no hay almacenamiento, dura lo que dure la sesión.
  }
}

export function getBoolPref(key: string, fallback = false): boolean {
  const raw = getStringPref(key);
  if (raw === null) return fallback;
  return raw === '1' || raw === 'true' || raw === 'on';
}

export function setBoolPref(key: string, value: boolean, format: '10' | 'onoff' = '10'): void {
  setStringPref(key, format === 'onoff' ? (value ? 'on' : 'off') : value ? '1' : '0');
}

export function getNumberPref(key: string): number | null {
  const raw = getStringPref(key);
  if (raw === null || raw === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function setNumberPref(key: string, value: number): void {
  setStringPref(key, String(value));
}

export function removePref(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {
    // Ignorar errores de almacenamiento.
  }
}
