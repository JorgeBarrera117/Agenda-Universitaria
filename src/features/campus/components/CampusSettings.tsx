import React, { useRef, useState } from 'react';
import { optionCardClass } from '../../../shared/styles/surfaces';
import { Capacitor } from '@capacitor/core';
import { Check, FileUp, GraduationCap, Library, Link2, RefreshCw, Unlink, ListPlus, MoveRight } from 'lucide-react';
import { AlertBanner, Button } from '../../../shared/components/atoms';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { formInputClass } from '../../../shared/components/form/formStyles';
import { SettingsFieldLabel, SettingsPaperBlock } from '../../settings/components/SettingsPrimitives';
import { useTimeFormatter } from '../../settings/hooks/useTimeFormatter';
import { mediumDateLabel, toDateKey } from '../../../shared/utils/calendarDates';
import { useCampus, type CampusPreview } from '../hooks/useCampus';
import { campusLinkWarning, isCampusLinkSupported, normalizeCampusLink } from '../services/campusDownload';
import { isCampusLoginSupported } from '../services/campusLogin';
import { IGNORE_COURSE, type CampusCourseChoice, type CampusSource } from '../types';
import { campusAutoState, campusStaleText } from '../utils/campusAuto';
import { CampusPairing } from './CampusPairing';
import { CampusReviewModal } from './CampusReviewModal';

interface CampusSettingsProps {
  onShowToast: (message: string) => void;
  /** «Conectar con el enlace» (campana y bandeja) abre directo en el enlace. */
  startWithLink?: boolean;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Ajustes → Campus virtual: el estudiante elige entre pegar el enlace de exportación o importar el archivo. */
export const CampusSettings: React.FC<CampusSettingsProps> = ({ onShowToast, startWithLink = false }) => {
  const campus = useCampus();
  const { time: formatTime } = useTimeFormatter();
  const linkSupported = isCampusLinkSupported();
  const loginSupported = isCampusLoginSupported();
  const { connection } = campus;
  const [chosen, setChosen] = useState<CampusSource | null>(startWithLink ? 'link' : null);
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [preview, setPreview] = useState<CampusPreview | null>(null);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [pendingMove, setPendingMove] = useState<{ code: string; choice: CampusCourseChoice } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!campus.loaded) return null;

  const method: CampusSource | null = linkSupported ? (chosen ?? (connection?.url ? 'link' : (connection?.lastSource ?? null))) : 'file';
  const lastImport = connection?.lastImportAt ? new Date(connection.lastImportAt) : null;
  const lastImportLabel = lastImport
    ? `${mediumDateLabel(toDateKey(lastImport))}, ${formatTime(`${String(lastImport.getHours()).padStart(2, '0')}:${String(lastImport.getMinutes()).padStart(2, '0')}`)}`
    : null;

  const autoState = campusAutoState({ connection, hasActivities: campus.courses.some((course) => course.activities.length > 0), linkSupported });
  const activities = campus.courses.reduce((total, course) => total + course.activities.length, 0);

  const save = async (calendar: CampusPreview, choices: ReadonlyMap<string, CampusCourseChoice>) => {
    const { created, updated } = await campus.importPreview(calendar, choices);
    setPreview(null);
    setLink('');
    onShowToast(
      created + updated === 0
        ? 'Tu agenda ya estaba al día con el campus.'
        : `Campus: ${[created && plural(created, 'actividad nueva', 'actividades nuevas'), updated && plural(updated, 'actualizada', 'actualizadas')].filter(Boolean).join(' y ')}.`
    );
  };

  /** Ejecuta una acción mostrando su error en la tarjeta. */
  const run = async (action: () => Promise<void>) => {
    setError(null);
    setIsBusy(true);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo leer el calendario del campus.');
    } finally {
      setIsBusy(false);
    }
  };

  const open = (load: () => Promise<CampusPreview>) =>
    run(async () => {
      const calendar = await load();
      // Con cursos nuevos (o la primera vez) se revisa antes; si no, se guarda directo
      if (calendar.hasNewCourses || !connection?.lastImportAt) setPreview(calendar);
      else await save(calendar, new Map());
    });

  const connectLink = () => {
    const url = normalizeCampusLink(link);
    if (!url) {
      setError('Ese no es el enlace de exportación del calendario. Debe empezar por https:// y contener «calendar/export_execute.php».');
      return;
    }
    const warning = campusLinkWarning(url);
    if (warning) {
      setError(warning);
      return;
    }
    void open(() => campus.previewLink(url));
  };

  const choose = (code: string, choice: CampusCourseChoice) => {
    const course = campus.courses.find((item) => item.code === code);
    const toSubject = Boolean(choice && choice !== IGNORE_COURSE);
    if (toSubject && course?.activities.length && course.lastSubjectId && course.lastSubjectId !== choice) setPendingMove({ code, choice });
    else void run(() => campus.setCourse(code, choice, true));
  };

  const resolveMove = (moveImported: boolean) => {
    if (pendingMove) void run(() => campus.setCourse(pendingMove.code, pendingMove.choice, moveImported));
    setPendingMove(null);
  };

  return (
    <>
      <SettingsPaperBlock
        icon={<GraduationCap />}
        title="Campus virtual (Moodle)"
        subtitle="Trae a tu agenda las tareas, exámenes y lecciones con fecha que publican tus profesores."
      >
        {lastImportLabel && (
          <AlertBanner tone="success">
            Última actualización: {lastImportLabel}
            {activities > 0 && ` · ${plural(activities, 'actividad', 'actividades')} en tu agenda`}
          </AlertBanner>
        )}
        {autoState === 'noLink' && (
          <AlertBanner
            tone="warning"
            actions={
              method !== 'link' && (
                <Button variant="secondary" size="sm" className="mt-2" icon={<Link2 className="h-4 w-4" aria-hidden="true" />} onClick={() => setChosen('link')}>
                  Usar el enlace
                </Button>
              )
            }
          >
            {method === 'link'
              ? 'No se actualiza sola hasta que conectes el enlace. Se pega una sola vez y conserva lo que ya tienes.'
              : 'No se actualiza sola: con un archivo tendrás que importar uno nuevo cada vez. Con el enlace, la agenda busca lo nuevo cada hora.'}
          </AlertBanner>
        )}
        {autoState === 'failing' && (
          <AlertBanner tone="warning">
            {campusStaleText(connection)} Toca «Actualizar ahora»; si falla, quita el enlace y pega uno nuevo de tu campus.
          </AlertBanner>
        )}
        {autoState === 'working' && (
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">
            Se actualiza sola al abrir la app y cada hora mientras esté abierta, también si queda oculta junto al reloj.
          </p>
        )}
        <div className="space-y-2">
          <SettingsFieldLabel label="Cómo se conecta" />
          {linkSupported ? (
            <div role="radiogroup" aria-label="Cómo se conecta" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <MethodCard
                selected={method === 'link'}
                onSelect={() => setChosen('link')}
                icon={<Link2 className="h-4 w-4" aria-hidden="true" />}
                title="Con el enlace"
                description="Lo pegas una vez y se actualiza sola. Se guarda en este equipo."
              />
              <MethodCard
                selected={method === 'file'}
                onSelect={() => setChosen('file')}
                icon={<FileUp className="h-4 w-4" aria-hidden="true" />}
                title="Con un archivo"
                description="Descargas el archivo .ics cada vez que quieras actualizar. No guarda ningún enlace."
              />
            </div>
          ) : (
            <p className="text-xs text-[var(--color-md-on-surface-variant)]">
              En la versión web no se actualiza sola: se importa el archivo cada vez, porque el navegador no deja leer el enlace del campus. En Android y Windows puedes usar también el enlace.
            </p>
          )}

          {method === 'link' &&
            (connection?.url ? (
              <div className="space-y-2 pt-1">
                <p className="text-xs text-[var(--color-md-on-surface-variant)]">
                  Enlace guardado de <span className="font-bold text-[var(--color-md-on-surface)]">{new URL(connection.url).host}</span>.
                </p>
                {/* Un enlace de moodle.org guardado antes de este aviso: se explica y se ofrece quitarlo */}
                {campusLinkWarning(connection.url) && (
                  <AlertBanner tone="error">{campusLinkWarning(connection.url)} Quita este enlace y pega el nuevo.</AlertBanner>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={isBusy}
                    icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => void open(() => campus.previewLink(connection.url as string))}
                  >
                    Actualizar ahora
                  </Button>
                  <Button variant="outline" size="sm" icon={<Unlink className="h-4 w-4" aria-hidden="true" />} onClick={() => setConfirmUnlink(true)}>
                    Quitar el enlace
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 pt-1">
                <HowTo last="Pulsa «Obtener URL del calendario», cópiala y pégala aquí." />
                <label htmlFor="campus-link" className="block text-xs font-medium text-[var(--color-md-on-surface-variant)]">
                  Enlace de exportación
                </label>
                {/* Oculto como una contraseña: lleva un token personal */}
                <input
                  id="campus-link"
                  type="password"
                  value={link}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="https://…"
                  onChange={(event) => setLink(event.target.value)}
                  className={formInputClass}
                />
                <p className="text-xs text-[var(--color-md-on-surface-variant)]">
                  Es personal: quien lo tenga puede ver tu calendario. No se incluye en tus copias de seguridad ni al compartir.
                </p>
                <Button icon={<Link2 className="h-4 w-4" aria-hidden="true" />} variant="primary" size="sm" isLoading={isBusy} disabled={!link.trim()} onClick={connectLink}>
                  Conectar
                </Button>
              </div>
            ))}

          {method === 'file' && (
            <div className="space-y-2 pt-1">
              <HowTo last="Pulsa «Exportar» y elige aquí el archivo descargado." />
              <Button
                variant="primary"
                size="sm"
                isLoading={isBusy}
                icon={<FileUp className="h-4 w-4" aria-hidden="true" />}
                onClick={() => fileInputRef.current?.click()}
              >
                {connection?.lastImportAt ? 'Importar otro archivo' : 'Elegir archivo .ics'}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                aria-label="Archivo del calendario del campus"
                // Android no siempre reconoce el tipo de un .ics descargado y lo mostraría en gris
                accept={Capacitor.isNativePlatform() ? undefined : '.ics,text/calendar'}
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void open(() => campus.previewFile(file));
                }}
              />
            </div>
          )}

          {error && (
            <AlertBanner tone="error">{error}</AlertBanner>
          )}
        </div>
      </SettingsPaperBlock>

      {(connection?.lastImportAt || campus.courses.length > 0) && (
        <SettingsPaperBlock icon={<Library />} title="Materias y cursos" subtitle="Lo que elijas aquí manda siempre sobre las sugerencias de la app.">
            <CampusPairing
              courses={campus.courses}
              subjects={campus.subjects}
              link={connection?.url}
              onIdentify={loginSupported ? (address) => campus.identify(address, []) : undefined}
              onChoose={choose}
              onMatch={(matches) =>
                void run(async () => {
                  for (const [code, subjectId] of matches) await campus.setCourse(code, subjectId, true);
                })
              }
            />
        </SettingsPaperBlock>
      )}

      {preview && (
        <CampusReviewModal
          preview={preview}
          courses={campus.coursesOf(preview)}
          subjects={campus.subjects}
          isSaving={isBusy}
          link={preview.url ?? connection?.url}
          onIdentify={loginSupported ? (address) => campus.identify(address, preview.events) : undefined}
          onCancel={() => setPreview(null)}
          onConfirm={(choices) => void run(() => save(preview, choices))}
        />
      )}

      <ConfirmDialog
        isOpen={confirmUnlink}
        title="¿Quitar el enlace?"
        confirmLabel="Quitar"
        confirmIcon={<Unlink className="h-4 w-4" aria-hidden="true" />}
        onConfirm={() => {
          setConfirmUnlink(false);
          void run(() => campus.removeLink());
        }}
        onCancel={() => setConfirmUnlink(false)}
      >
        Se borra de este equipo y dejará de actualizarse. Las actividades que ya están en tu agenda se quedan.
      </ConfirmDialog>

      <Modal isOpen={pendingMove !== null} onClose={() => setPendingMove(null)} title="¿Mover lo ya importado?" maxWidth="sm">
        <p className="text-sm text-[var(--color-md-on-surface-variant)]">
          Las actividades de este curso que ya están en tu agenda pueden pasar a la materia nueva. Las que cambiaste a mano a otra materia no se tocan.
        </p>
        <ModalActions>
          <Button icon={<ListPlus className="h-4 w-4" aria-hidden="true" />} variant="ghost" size="sm" onClick={() => resolveMove(false)}>
            Solo las nuevas
          </Button>
          <Button icon={<MoveRight className="h-4 w-4" aria-hidden="true" />} variant="primary" size="sm" onClick={() => resolveMove(true)}>
            Mover todas
          </Button>
        </ModalActions>
      </Modal>
    </>
  );
};

/** Los pasos en el campus, numerados y con aire: se siguen mirando otra pantalla. */
const HowTo: React.FC<{ last: string }> = ({ last }) => (
  <ol className="space-y-2 py-1 text-13px leading-snug text-[var(--color-md-on-surface)]">
    {['En tu campus abre Calendario → Importar o exportar calendarios → Exportar.', 'Elige «Todos los eventos» y «60 días recientes y próximos».', last].map((text, index) => (
      <li key={text} className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-md-secondary-container)] text-xs font-bold text-[var(--color-md-on-secondary-container)]"
        >
          {index + 1}
        </span>
        <span className="min-w-0 pt-0.5">{text}</span>
      </li>
    ))}
  </ol>
);

interface MethodCardProps {
  selected: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  description: string;
}

const MethodCard: React.FC<MethodCardProps> = ({ selected, onSelect, icon, title, description }) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    onClick={onSelect}
    className={`p-3 text-left ${optionCardClass(selected)}`}
  >
    <span className="flex items-center gap-2 text-sm font-semibold">
      {icon}
      <span className="flex-1">{title}</span>
      {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
    </span>
    <span className="mt-1 block text-xs">{description}</span>
  </button>
);
