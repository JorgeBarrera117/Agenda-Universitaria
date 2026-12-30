import { useCallback, useState } from 'react';
import { addRecentKey, canBeFavorite, toggleFavoriteKey } from '../utils/editorFavorites';
import { readFavoriteOptions, readRecentOptions, saveFavoriteOptions, saveRecentOptions } from '../utils/editorPreferences';

/** Las opciones favoritas del alumno y las últimas que usó: se recuerdan en el dispositivo. */
export function useOptionShortcuts() {
  const [favorites, setFavorites] = useState<string[]>(readFavoriteOptions);
  const [recents, setRecents] = useState<string[]>(readRecentOptions);

  const toggleFavorite = useCallback((key: string) => {
    if (!canBeFavorite(key)) return;
    const next = toggleFavoriteKey(readFavoriteOptions(), key);
    saveFavoriteOptions(next);
    setFavorites(next);
  }, []);
  const trackUse = useCallback((key: string) => {
    if (!canBeFavorite(key)) return;
    const next = addRecentKey(readRecentOptions(), key);
    saveRecentOptions(next);
    setRecents(next);
  }, []);

  return { favorites, recents, toggleFavorite, trackUse };
}

export type OptionShortcuts = ReturnType<typeof useOptionShortcuts>;
