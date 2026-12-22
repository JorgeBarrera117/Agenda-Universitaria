import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { useAppPermissions } from '../hooks/useAppPermissions';
import { PermissionsList } from './PermissionsList';
import { SettingsPaperBlock } from './SettingsPrimitives';

interface PermissionsSettingsSectionProps {
  permissions: ReturnType<typeof useAppPermissions>;
}

/**
 * Sub-página «Permisos» de Ajustes.
 */
export const PermissionsSettingsSection: React.FC<PermissionsSettingsSectionProps> = ({ permissions }) => (
  <SettingsPaperBlock
    icon={<ShieldCheck />}
    title={permissions.pendingCount === 0 ? 'Todo activado' : permissions.pendingCount === 1 ? 'Falta 1 permiso' : `Faltan ${permissions.pendingCount} permisos`}
    subtitle="Lo que la agenda puede usar de tu dispositivo. Todo se queda en él: nada se envía a internet."
  >
    <PermissionsList
      items={permissions.items}
      busy={permissions.busy}
      onRequest={(id) => void permissions.request(id)}
      onOpenSettings={(id) => void permissions.openSettings(id)}
    />
  </SettingsPaperBlock>
);
