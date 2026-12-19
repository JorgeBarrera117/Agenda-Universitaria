import React from 'react';
import type { useAppPermissions } from '../hooks/useAppPermissions';
import { PermissionsList } from './PermissionsList';
import { SettingsCard } from './SettingsPrimitives';

interface PermissionsSettingsSectionProps {
  permissions: ReturnType<typeof useAppPermissions>;
}

/**
 * Sub-página «Permisos» de Ajustes.
 */
export const PermissionsSettingsSection: React.FC<PermissionsSettingsSectionProps> = ({ permissions }) => (
  <SettingsCard>
    <p className="text-xs leading-relaxed text-[var(--color-md-on-surface-variant)]">
      Lo que la agenda puede usar de tu dispositivo. Todo se queda en él: nada se envía a internet.
    </p>
    <PermissionsList
      items={permissions.items}
      busy={permissions.busy}
      onRequest={(id) => void permissions.request(id)}
      onOpenSettings={(id) => void permissions.openSettings(id)}
    />
  </SettingsCard>
);
