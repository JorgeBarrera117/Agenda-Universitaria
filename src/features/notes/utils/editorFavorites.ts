/** Favoritas y últimas usadas de la barra: listas de claves de opción («insertar/table»). */

export const MAX_FAVORITES = 8;
export const MAX_RECENTS = 8;

/** Lee una lista guardada; si está dañada, empieza vacía. */
export function parseOptionKeys(raw: string | null, max: number): string[] {
  try {
    const saved: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(saved)) return [];
    return [...new Set(saved.filter((key): key is string => typeof key === 'string' && key.includes('/')))].slice(0, max);
  } catch {
    return [];
  }
}

/** Pone o quita una favorita. Llena, no entra ninguna más: hay que quitar una antes. */
export function toggleFavoriteKey(favorites: readonly string[], key: string): string[] {
  if (favorites.includes(key)) return favorites.filter((item) => item !== key);
  return favorites.length >= MAX_FAVORITES ? [...favorites] : [...favorites, key];
}

/** La última usada va primero y no se repite. */
export function addRecentKey(recents: readonly string[], key: string): string[] {
  return [key, ...recents.filter((item) => item !== key)].slice(0, MAX_RECENTS);
}

/** Lo que depende de la foto elegida no se fija: fuera de ella no serviría de nada. */
export function canBeFavorite(key: string): boolean {
  return !key.startsWith('formato/');
}

/** Las opciones de esas claves, en su orden. Las que ahora no existen (Tabla, sin una tabla) no salen. */
export function pickOptions<T extends { key: string }>(options: readonly T[], keys: readonly string[]): T[] {
  return keys.flatMap((key) => options.find((option) => option.key === key) ?? []);
}
