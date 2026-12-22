import React from 'react';
import { BellOff, Lock, MonitorSmartphone, Settings2, ShieldCheck } from 'lucide-react';
import { AlertBanner } from '../../../shared/components/atoms';
import type { AppPermissionStatus } from '../services/appPermissions';

interface NotificationPermissionNoticeProps {
  status: AppPermissionStatus;
  onRequest: () => void;
  onOpenSettings: () => void;
}

const ACTION_CLASS =
  'hit-44 ml-6 mt-2 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-13px font-bold ring-1 ring-inset ring-current transition-transform duration-150 active:scale-95';

/**
 * Falta el permiso para avisar: qué pasa y cómo se arregla, según el caso (Postel). Pedirlo otra vez no
 * sirve cuando el navegador lo bloqueó o Android ya no pregunta: ahí se dice dónde se cambia.
 */
export const NotificationPermissionNotice: React.FC<NotificationPermissionNoticeProps> = ({ status, onRequest, onOpenSettings }) => {
  if (status === 'granted') return null;
  if (status === 'blocked')
    return (
      <AlertBanner tone="warning" icon={<Lock />} className="font-normal">
        <p className="font-bold">El navegador bloqueó los avisos</p>
        <p>Toca el candado junto a la dirección de la página, permite «Notificaciones» y vuelve aquí.</p>
      </AlertBanner>
    );
  if (status === 'unsupported' || status === 'missing')
    return (
      <AlertBanner tone="warning" icon={<BellOff />} className="font-normal">
        <p>Este navegador no puede mostrar notificaciones.</p>
      </AlertBanner>
    );
  const denied = status === 'denied';
  return (
    <AlertBanner
      tone="warning"
      icon={<BellOff />}
      className="font-normal"
      actions={
        <button type="button" onClick={denied ? onOpenSettings : onRequest} className={ACTION_CLASS}>
          {denied ? <Settings2 className="h-4 w-4" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
          {denied ? 'Abrir ajustes' : 'Dar permiso'}
        </button>
      }
    >
      <p className="font-bold">Falta tu permiso para avisarte</p>
      <p>{denied ? 'Actívalo en los ajustes del teléfono, en «Notificaciones».' : 'Sin él, no te llegará ningún aviso.'}</p>
    </AlertBanner>
  );
};

/** Un navegador no puede avisar a una hora: se dice, en vez de prometer algo que no va a sonar. */
export const BrowserAlertsNote: React.FC = () => (
  <p className="flex items-start gap-2 rounded-2xl bg-[var(--color-md-on-surface)]/[0.05] px-3 py-2.5 text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">
    <MonitorSmartphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
    <span>
      En el navegador, los avisos de clases y agenda no suenan: consúltalos en la campana. Para que te avise a su hora, usa la app de Windows o de Android.
    </span>
  </p>
);
