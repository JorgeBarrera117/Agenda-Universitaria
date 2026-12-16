import React, { useId, useState } from 'react';
import { Sparkles, ArrowRightLeft, Check } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import { formInputClass } from '../../../shared/components/form/formStyles';
import type { CampusConflict, CampusIdentifyResult } from '../hooks/useCampus';
import { campusLinkWarning } from '../services/campusDownload';
import { campusAddressOfLink, normalizeCampusAddress } from '../services/campusLogin';

export interface CampusIdentifyProps {
  /** Enlace guardado: de él sale la dirección del campus. Sin él, se pide. */
  link?: string;
  /** null = el estudiante cerró la ventana. */
  onIdentify: (address: string) => Promise<CampusIdentifyResult | null>;
  /** Corrige los cursos con otro nombre en el campus (y mueve lo ya importado). */
  onCorrect: (choices: ReadonlyMap<string, string>) => void;
}

const count = (n: number, one: string, many: string) => (n > 0 ? `${n} ${n === 1 ? one : many}` : '');

function describe({ matched, already, different, missing, history, statements }: CampusIdentifyResult): string {
  const summary = [
    count(matched, 'materia emparejada', 'materias emparejadas'),
    count(already, 'ya estaba bien', 'ya estaban bien'),
    count(different, 'curso tiene otro nombre en el campus', 'cursos tienen otro nombre en el campus'),
  ].filter(Boolean);
  if (missing.length) summary.push(`sin emparejar: ${missing.join(', ')}`);
  if (history) summary.push(`${history} ${history === 1 ? 'actividad del semestre agregada' : 'actividades del semestre agregadas'} a tu agenda`);
  if (statements) summary.push(`${statements} ${statements === 1 ? 'enunciado guardado' : 'enunciados guardados'}`);
  return summary.length ? `${summary.join(' · ')}.` : 'Agrega primero tus materias en la agenda.';
}

/** «Identificar mis materias»: el campus dice el nombre de cada curso, también de los que no tienen actividades. */
export const CampusIdentify: React.FC<CampusIdentifyProps> = ({ link, onIdentify, onCorrect }) => {
  const known = campusAddressOfLink(link);
  const [address, setAddress] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [conflicts, setConflicts] = useState<CampusConflict[]>([]);
  const inputId = useId();

  const identify = async () => {
    const target = known ?? normalizeCampusAddress(address);
    if (!target) {
      setMessage({ text: 'Escribe la dirección de tu campus, por ejemplo campus.universidad.edu. Debe usar https.', isError: true });
      return;
    }
    // moodle.org entra como invitado y no tiene tus cursos: se avisa en vez de abrirlo
    const warning = campusLinkWarning(target);
    if (warning) {
      setMessage({ text: warning, isError: true });
      return;
    }
    setMessage(null);
    setConflicts([]);
    setIsBusy(true);
    try {
      const result = await onIdentify(target);
      if (result) {
        setMessage({ text: describe(result), isError: false });
        setConflicts(result.conflicts);
      }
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
      {/* El nombre del campus es seguro: si no coincide con lo elegido, casi siempre es un error */}
      {conflicts.length > 0 && (
        <div role="alert" className="space-y-2 rounded-xl bg-[var(--color-md-surface)] p-3 text-[var(--color-md-on-surface)]">
          <p className="text-sm font-bold">{conflicts.length === 1 ? 'Un curso está en otra materia' : 'Algunos cursos están en otra materia'}</p>
          <ul className="space-y-1 text-xs">
            {conflicts.map((conflict) => (
              <li key={conflict.code}>
                En el campus se llama <span className="font-bold">{conflict.campusName}</span>, pero está en «{conflict.currentName}».
              </li>
            ))}
          </ul>
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">Al corregirlo, sus actividades pasan a la materia correcta.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button icon={<Check className="h-4 w-4" aria-hidden="true" />} variant="ghost" size="sm" onClick={() => setConflicts([])}>
              Dejarlo así
            </Button>
            <Button icon={<ArrowRightLeft className="h-4 w-4" aria-hidden="true" />}
              variant="primary"
              size="sm"
              onClick={() => {
                onCorrect(new Map(conflicts.map((conflict) => [conflict.code, conflict.subjectId])));
                setConflicts([]);
              }}
            >
              {conflicts.length === 1 ? `Pasar a ${conflicts[0].subjectName}` : 'Corregir todos'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
