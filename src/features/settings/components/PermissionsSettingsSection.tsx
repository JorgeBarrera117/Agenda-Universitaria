import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { useAppPermissions } from '../hooks/useAppPermissions';
import { permissionsTitle } from '../utils/permissionsSummary';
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
    title={permissionsTitle(permissions.pendingCount, permissions.pendingRecommendedCount)}
    subtitle="Lo que la agenda puede usar de tu dispositivo. Tus datos se quedan en él; solo el clima, si lo activas, envía tu ubicación aproximada."
  >
    <PermissionsList
      items={permissions.items}
      busy={permissions.busy}
      onRequest={(id) => void permissions.request(id)}
      onOpenSettings={(id) => void permissions.openSettings(id)}
    />
  </SettingsPaperBlock>
);
