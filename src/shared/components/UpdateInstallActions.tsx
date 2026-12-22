import React from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, ExternalLink, Loader2, PackageCheck, RotateCcw, ShieldCheck } from 'lucide-react';
import { AlertBanner } from './atoms';
import { useInAppUpdate, type InAppUpdateState } from '../hooks/useInAppUpdate';
import { canInstallInApp, isDesktopApp, type UpdateInfo } from '../services/updateService';

interface UpdateInstallActionsProps {
  info: UpdateInfo;
  /** Alternativa: abrir la página de descarga (web, versiones sin enlace directo o si algo falla). */
  onOpenPage: () => void;
}

const primaryButton =
  'inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--color-md-primary)] px-4 text-sm font-bold text-[var(--color-md-on-primary)] shadow-xs transition-[transform,background-color] duration-150 ease-out hover:bg-[var(--color-md-primary-hover)] active:scale-[0.98] disabled:opacity-60';
const textButton =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold text-[var(--color-md-primary)] hover:bg-[var(--color-md-surface-container-high)]';

/**
 * Botón y estados de la actualización, los mismos en el aviso, en la campana y en Ajustes. En Windows y
 * Android, si version.json trae el instalador y su huella, se descarga en segundo plano y se instala
 * cuando el estudiante quiera. En otro caso abre la página de descarga (o la versión nueva, en la web).
 */
export const UpdateInstallActions: React.FC<UpdateInstallActionsProps> = ({ info, onOpenPage }) => {
  const { state: current, start, install, grantPermission } = useInAppUpdate();
  // Si salió otra versión después de descargar una, se ofrece la nueva desde el principio
  const state: InAppUpdateState =
    current.phase === 'idle' || current.phase === 'downloading' || current.version === info.latestVersion ? current : { phase: 'idle' };
  const inApp = canInstallInApp(info);
  const isNative = Capacitor.isNativePlatform();
  const isDesktop = isDesktopApp();

  if (!inApp) {
    return (
      <button type="button" onClick={onOpenPage} className={primaryButton}>
        {isNative || isDesktop ? <Download className="h-4 w-4" aria-hidden="true" /> : <ExternalLink className="h-4 w-4" aria-hidden="true" />}
        {isNative || isDesktop ? 'Descargar actualización' : 'Abrir la nueva versión'}
      </button>
    );
  }

  return (
    <div className="space-y-2" aria-live="polite">
      {state.phase === 'idle' && (
        <button type="button" onClick={() => void start(info)} className={primaryButton}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Descargar
        </button>
      )}

      {state.phase === 'downloading' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Descargando…
            </span>
            {state.percent !== null && <span>{state.percent} %</span>}
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-[var(--color-md-surface-container-high)]"
            role="progressbar"
            aria-label="Progreso de la descarga"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={state.percent ?? undefined}
          >
            <div
              className={`h-full rounded-full bg-[var(--color-md-primary)] transition-[width] duration-200 ${state.percent === null ? 'w-1/3 motion-safe:animate-pulse' : ''}`}
              style={state.percent === null ? undefined : { width: `${state.percent}%` }}
            />
          </div>
          <p className="text-xs leading-relaxed">Puedes seguir usando la agenda: te avisaremos cuando esté lista.</p>
        </div>
      )}

      {state.phase === 'ready' && (
        <div className="space-y-2">
          <p className="flex items-start gap-2 text-xs font-semibold leading-relaxed">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            La actualización ya se descargó y se verificó.
          </p>
          <button type="button" onClick={() => void install()} className={primaryButton}>
            <PackageCheck className="h-4 w-4" aria-hidden="true" />
            Instalar ahora
          </button>
        </div>
      )}

      {state.phase === 'needs-permission' && (
        <div className="space-y-2 rounded-xl bg-[var(--color-md-surface-container)] p-3">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-[var(--color-md-on-surface)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
            La actualización ya se descargó y se verificó. Android necesita tu permiso (solo esta vez): activa
            «Permitir de esta fuente» y vuelve a la app.
          </p>
          <button type="button" onClick={() => void grantPermission()} className={primaryButton}><ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            Dar permiso para instalar
          </button>
        </div>
      )}

      {state.phase === 'installer-opened' && isDesktop && (
        <p className="inline-flex items-center gap-2 text-xs font-semibold leading-relaxed">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
          Abriendo el instalador… La agenda se cerrará mientras se actualiza; al terminar, pulsa «Finalizar» para abrirla. Tus datos se conservan.
        </p>
      )}

      {state.phase === 'installer-opened' && !isDesktop && (
        <div className="space-y-1.5">
          <p className="text-xs leading-relaxed">
            Se abrió el instalador de Android: toca «Actualizar». Tus materias y apuntes se conservan.
          </p>
          <button type="button" onClick={() => void install()} className={textButton}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Abrir el instalador de nuevo
          </button>
          {/* El instalador no le dice a la app si falló: se explica qué hacer con sus mensajes más comunes */}
          <div className="space-y-1 rounded-xl bg-[var(--color-md-surface-container)] p-3">
            <p className="text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">
              ¿Android dijo «error durante el análisis del paquete» o «App no instalada»? Casi siempre falta espacio:
              libera unos 500 MB en el teléfono y vuelve a intentarlo. Si sigue fallando, descárgala e instálala desde el
              navegador.
            </p>
            <button type="button" onClick={onOpenPage} className={textButton}>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Descargar desde GitHub
            </button>
          </div>
        </div>
      )}

      {state.phase === 'error' && (
        <div className="space-y-2">
          <AlertBanner tone="warning">
            {state.message}
          </AlertBanner>
          <div className="flex flex-wrap gap-1">
            <button type="button" onClick={() => void start(info)} className={textButton}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reintentar
            </button>
            <button type="button" onClick={onOpenPage} className={textButton}>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Descargar desde GitHub
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
