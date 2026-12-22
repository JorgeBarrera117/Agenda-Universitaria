import React, { useState } from 'react';
import { ExternalLink, LocateFixed, MapPin, Search } from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms/AlertBanner';
import { Button } from '../../../shared/components/atoms/Button';
import { formInputClass } from '../../../shared/components/form/formStyles';
import { openExternalUrl } from '../../../shared/utils/openExternalUrl';
import { SettingsPaperBlock } from '../../settings/components/SettingsPrimitives';
import { searchPlaces } from '../services/weatherService';
import { useWeather, weatherStore } from '../state/weatherStore';
import type { WeatherPlace } from '../types';

type SearchState =
  | { status: 'idle' }
  | { status: 'searching' }
  | { status: 'error' }
  | { status: 'done'; results: WeatherPlace[] };

const HINT = 'text-13px text-[var(--color-md-on-surface-variant)]';

/** «Dónde»: la ubicación aproximada del equipo o una ciudad escrita. El estudiante elige (ADR 052). */
export const WeatherPlaceCard: React.FC = () => {
  const { place, forecast, busy, error } = useWeather();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<SearchState>({ status: 'idle' });

  const runSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setSearch({ status: 'searching' });
    try {
      setSearch({ status: 'done', results: await searchPlaces(query) });
    } catch {
      setSearch({ status: 'error' });
    }
  };

  const choose = (next: WeatherPlace) => {
    weatherStore.choosePlace(next);
    setSearch({ status: 'idle' });
    setQuery('');
  };

  return (
    <SettingsPaperBlock
      icon={place?.fromDevice ? <LocateFixed /> : <MapPin />}
      title="Dónde"
      subtitle={place?.name ?? 'Elige dónde quieres ver el clima.'}
    >
      <Button
        variant="secondary"
        size="sm"
        icon={<LocateFixed className="h-4 w-4" />}
        onClick={() => void weatherStore.useDeviceLocation()}
        disabled={busy}
      >
        Usar mi ubicación
      </Button>

      <form onSubmit={(event) => void runSearch(event)} className="space-y-1.5">
        <label htmlFor="weather-city" className={`block ${HINT}`}>
          O escribe tu ciudad:
        </label>
        <div className="flex items-center gap-2">
          <input
            id="weather-city"
            type="text"
            value={query}
            maxLength={60}
            autoComplete="off"
            placeholder="Ciudad"
            onChange={(event) => setQuery(event.target.value)}
            className={formInputClass}
          />
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            className="shrink-0"
            icon={<Search className="h-4 w-4" />}
            disabled={search.status === 'searching' || query.trim().length < 2}
          >
            Buscar
          </Button>
        </div>
      </form>

      <div aria-live="polite" className="space-y-1 empty:hidden">
        {search.status === 'searching' && <p className={HINT}>Buscando…</p>}
        {search.status === 'error' && <AlertBanner tone="error">No se pudo buscar. Revisa tu conexión.</AlertBanner>}
        {search.status === 'done' && search.results.length === 0 && (
          <p className={HINT}>No se encontró esa ciudad. Prueba con otro nombre.</p>
        )}
        {search.status === 'done' &&
          search.results.map((result) => (
            <button
              key={`${result.name}-${result.latitude}-${result.longitude}`}
              type="button"
              onClick={() => choose(result)}
              className="flex min-h-12 w-full items-center gap-2.5 rounded-2xl bg-[var(--color-md-on-surface)]/[0.05] px-3 py-2 text-left text-sm text-[var(--color-md-on-surface)] transition-colors hover:bg-[var(--color-md-on-surface)]/[0.09]"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)]" aria-hidden="true" />
              {result.name}
            </button>
          ))}
        {busy && !forecast && <p className={HINT}>Buscando el clima…</p>}
        {error && <AlertBanner tone="warning">{error}</AlertBanner>}
      </div>

      {/* Dentro de la tarjeta: nada de texto suelto sobre el papel tapiz. La licencia de Open-Meteo pide citarlo */}
      <button
        type="button"
        onClick={() => openExternalUrl('https://open-meteo.com/')}
        className="block w-full text-left text-xs leading-snug text-[var(--color-md-on-surface-variant)] hover:underline"
      >
        Pronóstico de Open-Meteo.com
        <ExternalLink className="mx-1 inline h-3 w-3 align-[-1px]" aria-hidden="true" />
        Solo se envía tu ubicación aproximada o la ciudad que escribes; tu agenda no sale de este equipo.
      </button>
    </SettingsPaperBlock>
  );
};
