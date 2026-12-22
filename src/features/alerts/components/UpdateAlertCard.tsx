import React from 'react';
import { Sparkles } from 'lucide-react';
import { UpdateInstallActions } from '../../../shared/components/UpdateInstallActions';
import { openDownloadUrl, updateUrlFor, type UpdateInfo } from '../../../shared/services/updateService';

/**
 * Versión nueva, fijada arriba de los avisos: se descarga ahí mismo, con su progreso, y sigue ahí
 * hasta instalarla. En la web, abre la versión nueva.
 */
export const UpdateAlertCard: React.FC<{ info: UpdateInfo }> = ({ info }) => (
  <section
    aria-label="Nueva versión"
    className="space-y-3 rounded-2xl bg-[var(--color-md-primary-container)] p-3 text-[var(--color-md-on-primary-container)] soft:rounded-3xl soft:p-4"
  >
    <div className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]"
      >
        <Sparkles className="h-[18px] w-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-11px font-bold uppercase tracking-wide opacity-80">Nueva versión</p>
        <p className="text-sm font-semibold leading-snug">Agenda Universitaria {info.latestVersion}</p>
        {info.highlights[0] && <p className="mt-0.5 line-clamp-2 text-xs leading-snug opacity-90">{info.highlights[0]}</p>}
      </div>
    </div>
    <UpdateInstallActions
      info={info}
      onOpenPage={() => {
        const url = updateUrlFor(info);
        if (url) void openDownloadUrl(url).catch(console.warn);
      }}
    />
  </section>
);
