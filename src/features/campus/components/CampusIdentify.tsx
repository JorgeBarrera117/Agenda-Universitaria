import React, { useId, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { formInputClass } from '../../../shared/components/form/formStyles';
import type { CampusIdentifyResult } from '../hooks/useCampus';
import { campusAddressOfLink, normalizeCampusAddress } from '../services/campusLogin';

export interface CampusIdentifyProps {
  /** Enlace guardado: de él sale la dirección del campus. Sin él, se pide. */
  link?: string;
  /** null = el estudiante cerró la ventana. */
  onIdentify: (address: string) => Promise<CampusIdentifyResult | null>;
}

const count = (n: number, one: string, many: string) => (n > 0 ? `${n} ${n === 1 ? one : many}` : '');

function describe({ matched, already, different, missing, history, statements }: CampusIdentifyResult): string {
  const summary = [
    count(matched, 'materia emparejada', 'materias emparejadas'),
    count(already, 'ya estaba bien', 'ya estaban bien'),
    count(different, 'curso no coincide con lo que elegiste: revísalo en la lista', 'cursos no coinciden con lo que elegiste: revísalos en la lista'),
  ].filter(Boolean);
  if (missing.length) summary.push(`sin emparejar: ${missing.join(', ')}`);
  if (history) summary.push(`${history} ${history === 1 ? 'actividad del semestre agregada' : 'actividades del semestre agregadas'} a tu agenda`);
  if (statements) summary.push(`${statements} ${statements === 1 ? 'enunciado guardado' : 'enunciados guardados'}`);
  return summary.length ? `${summary.join(' · ')}.` : 'Agrega primero tus materias en la agenda.';
}

/** «Identificar mis materias»: el campus dice el nombre de cada curso, también de los que no tienen actividades. */
export const CampusIdentify: React.FC<CampusIdentifyProps> = ({ link, onIdentify }) => {
  const known = campusAddressOfLink(link);
  const [address, setAddress] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const inputId = useId();

  const identify = async () => {
    const target = known ?? normalizeCampusAddress(address);
    if (!target) {
      setMessage({ text: 'Escribe la dirección de tu campus, por ejemplo campus.universidad.edu. Debe usar https.', isError: true });
      return;
    }
    setMessage(null);
    setIsBusy(true);
    try {
      const result = await onIdentify(target);
      if (result) setMessage({ text: describe(result), isError: false });
    } catch (cause) {
      setMessage({ text: cause instanceof Error ? cause.message : 'No se pudieron leer tus cursos.', isError: true });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-2 rounded-2xl bg-[var(--color-md-secondary-container)] p-3 text-[var(--color-md-on-secondary-container)]">
      <p className="text-sm font-bold">Identificar mis materias</p>
      <p className="text-xs">
        Se abre la página de tu campus para que inicies sesión. La agenda solo lee tus cursos y las actividades del semestre, con su enunciado: no ve ni guarda tu
        contraseña, y al terminar cierra esa sesión.
      </p>
      {!known && (
        <div className="space-y-1">
          <label htmlFor={inputId} className="block text-xs font-medium">
            Dirección de tu campus
          </label>
          <input
            id={inputId}
            type="url"
            value={address}
            autoComplete="off"
            spellCheck={false}
            placeholder="campus.universidad.edu"
            onChange={(event) => setAddress(event.target.value)}
            className={formInputClass}
          />
        </div>
      )}
      <Button
        variant="primary"
        size="sm"
        isLoading={isBusy}
        disabled={!known && !address.trim()}
        icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
        onClick={() => void identify()}
      >
        {known ? `Iniciar sesión en ${new URL(known).host}` : 'Iniciar sesión'}
      </Button>
      {message && (
        <p role={message.isError ? 'alert' : 'status'} className="text-xs font-medium">
          {message.text}
        </p>
      )}
    </div>
  );
};
