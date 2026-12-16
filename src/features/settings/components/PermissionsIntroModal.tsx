import React, { useEffect, useState } from 'react';
import { ShieldCheck, Clock } from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/atoms';
import { useAppPermissions } from '../hooks/useAppPermissions';
import { PermissionsList } from './PermissionsList';
import type { AppPermissionId } from '../services/appPermissions';

interface PermissionsIntroModalProps {
  onClose: () => void;
}

/**
 * Primer inicio: todos los permisos de la agenda con su botón para activarlos. Si se cierra, siguen
 * en Ajustes → Permisos. Si ya están todos activados (p. ej. en Windows), no se muestra nada.
 */
export const PermissionsIntroModal: React.FC<PermissionsIntroModalProps> = ({ onClose }) => {
  const { items, loaded, busy, pendingCount, request, openSettings } = useAppPermissions();
  const [activatingAll, setActivatingAll] = useState(false);

  // Lo pendiente al abrir: si no hay nada que pedir en este equipo (p. ej. todo activado), la
  // ventana no llega a mostrarse y se da por vista
  const [pendingAtStart, setPendingAtStart] = useState<number | null>(null);
  if (loaded && pendingAtStart === null) setPendingAtStart(pendingCount);
  useEffect(() => {
    if (pendingAtStart === 0) onClose();
  }, [pendingAtStart, onClose]);

  const pendingRecommended = items.filter((item) => item.recommended && item.status === 'prompt').map((item) => item.id);

  /** Uno tras otro: cada permiso muestra su propio diálogo del sistema. */
  const activateRecommended = async (ids: AppPermissionId[]) => {
    setActivatingAll(true);
    try {
      for (const id of ids) await request(id);
    } finally {
      setActivatingAll(false);
    }
  };

  return (
    <Modal isOpen={pendingAtStart !== null && pendingAtStart > 0} onClose={onClose} title="Permisos de la agenda" maxWidth="md">
      <div className="space-y-4">
        <p className="flex items-start gap-2 rounded-xl bg-[var(--color-md-surface-container-high)] p-3 soft:rounded-3xl text-xs leading-relaxed text-[var(--color-md-on-surface)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-md-primary)]" aria-hidden="true" />
          Actívalos para que la agenda te avise y puedas grabar y fotografiar en tus apuntes. Todo se queda en tu dispositivo.
          Puedes cambiarlos cuando quieras en Ajustes → Permisos.
        </p>
        <PermissionsList items={items} busy={busy} onRequest={(id) => void request(id)} onOpenSettings={(id) => void openSettings(id)} />
        <ModalActions>
          <Button icon={<Clock className="h-4 w-4" aria-hidden="true" />} variant="ghost" size="sm" onClick={onClose}>
            {pendingCount === 0 ? 'Listo' : 'Ahora no'}
          </Button>
          {pendingRecommended.length > 0 && (
            <Button icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />} variant="primary" size="sm" isLoading={activatingAll} disabled={busy !== null} onClick={() => void activateRecommended(pendingRecommended)}>
              Activar los recomendados
            </Button>
          )}
        </ModalActions>
      </div>
    </Modal>
  );
};
