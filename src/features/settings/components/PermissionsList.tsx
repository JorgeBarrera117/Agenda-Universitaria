import React from 'react';
import { BellRing, Bluetooth, Camera, Check, Download, Lock, Mic, Settings2, ShieldCheck } from 'lucide-react';
import { Button } from '../../../shared/components/atoms';
import type { AppPermissionId } from '../services/appPermissions';
import type { AppPermissionItem } from '../hooks/useAppPermissions';

const PERMISSION_ICONS: Record<AppPermissionId, React.ComponentType<{ className?: string }>> = {
  notifications: BellRing,
  microphone: Mic,
  camera: Camera,
  nearby: Bluetooth,
  installUpdates: Download,
};

interface PermissionsListProps {
  items: AppPermissionItem[];
  busy: AppPermissionId | null;
  onRequest: (id: AppPermissionId) => void;
  onOpenSettings: (id: AppPermissionId) => void;
}

/**
 * Lista de permisos con su estado y el botón para activarlos. La usan la ventana del primer inicio
 * y Ajustes → Permisos.
 */
export const PermissionsList: React.FC<PermissionsListProps> = ({ items, busy, onRequest, onOpenSettings }) => (
  // Con Suave: cada permiso en su bloque de papel, en vez de filas con línea divisoria (ADR 021)
  <>
  {items.some((item) => item.status === 'blocked') && (
    <p className="mb-2 flex items-start gap-2 text-xs font-medium text-[var(--color-md-on-surface)]">
      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Los que dicen «Bloqueado» se activan en el candado de la barra de direcciones del navegador.
    </p>
  )}
  <ul className="divide-y divide-[var(--color-md-outline-variant)] soft:space-y-2 soft:divide-y-0">
    {/* Lo que falta activar, primero: es a lo que se viene */}
    {[...items].sort((a, b) => Number(a.status === 'granted') - Number(b.status === 'granted')).map((item) => {
      const Icon = PERMISSION_ICONS[item.id];
      const granted = item.status === 'granted';
      return (
        <li key={item.id} className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0 soft:rounded-3xl soft:bg-[var(--color-md-on-surface)]/[0.05] soft:p-3!">
          <span
            aria-hidden="true"
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl soft:rounded-xl ${
              granted
                ? 'bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]'
                : 'bg-[var(--color-md-secondary-container)] text-[var(--color-md-primary)]'
            }`}
          >
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1 basis-[60%]">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold text-[var(--color-md-on-surface)]">
              {item.title}
              <span
                className={`rounded-full px-2 py-0.5 text-11px font-semibold ${
                  item.recommended
                    ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                    : 'bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface-variant)]'
                }`}
              >
                {item.recommended ? 'Recomendado' : 'Opcional'}
              </span>
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">{item.description}</p>
            {item.status === 'denied' && (
              <p className="mt-1 text-xs font-medium text-[var(--color-md-on-surface)]">
                Lo negaste antes: actívalo en los ajustes del teléfono, en «Permisos».
              </p>
            )}
          </div>
          <div className={`shrink-0 self-center ${granted || item.status === 'missing' || item.status === 'blocked' ? '' : 'max-sm:w-full max-sm:pl-12'}`}>
            {granted ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-md-surface-container-high)] px-3 py-1.5 text-xs font-bold text-[var(--color-md-primary)]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Activado
              </span>
            ) : item.status === 'blocked' ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-md-on-surface-variant)]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Bloqueado
              </span>
            ) : item.status === 'missing' ? (
              <span className="text-xs font-medium text-[var(--color-md-on-surface-variant)]">No disponible</span>
            ) : item.status === 'denied' ? (
              <Button variant="outline" size="sm" icon={<Settings2 className="h-3.5 w-3.5" />} onClick={() => onOpenSettings(item.id)}>
                Abrir ajustes
              </Button>
            ) : item.status === 'prompt' ? (
              <Button icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                variant="secondary"
                size="sm"
                isLoading={busy === item.id}
                disabled={busy !== null}
                onClick={() => onRequest(item.id)}
                aria-label={`Activar ${item.title.toLowerCase()}`}
              >
                Activar
              </Button>
            ) : null}
          </div>
        </li>
      );
    })}
  </ul>
  </>
);
