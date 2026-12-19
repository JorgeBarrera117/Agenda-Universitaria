import React from 'react';
import type { AppSettings } from '../types';
import { SettingsSectionTitle, SettingsStack } from './SettingsPrimitives';
import { NavBarColorSection, NavBarLayoutSection } from './ThemeStudio';

interface MenusSettingsSectionProps {
  settings: AppSettings;
  updateSettings: (next: Partial<AppSettings>) => void;
  onShowToast: (message: string) => void;
}

/**
 * Sub-página «Menús» de Ajustes (ADR 040): color del menú superior y forma/color del menú inferior.
 */
export const MenusSettingsSection: React.FC<MenusSettingsSectionProps> = ({
  settings,
  updateSettings,
  onShowToast,
}) => {
  const handleNavBarColorChange = (navBarColor: string | undefined) => {
    updateSettings({ ...settings, navBarColor });
    onShowToast(navBarColor ? 'Menú de abajo: color propio' : 'Menú de abajo: color automático');
  };

  const handleTopBarColorChange = (topBarColor: string | undefined) => {
    updateSettings({ ...settings, topBarColor });
    onShowToast(topBarColor ? 'Menú de arriba: color propio' : 'Menú de arriba: color automático');
  };

  return (
    <SettingsStack>
      <SettingsSectionTitle>Menú superior</SettingsSectionTitle>
      <NavBarColorSection
        value={settings.topBarColor}
        onChange={handleTopBarColorChange}
        title="Color del menú superior"
        subtitle="La barra de arriba, con tu nombre y la fecha. «Automático» usa un tono de tu paleta que resalta sobre el fondo."
        ariaLabel="Color de la barra de arriba"
        pickerTitle="Color de la barra de arriba"
      />

      <SettingsSectionTitle className="mt-2">Menú inferior</SettingsSectionTitle>
      <NavBarLayoutSection
        shape={settings.navBarShape ?? 'capsule'}
        onShapeChange={(navBarShape) => {
          updateSettings({ ...settings, navBarShape });
          onShowToast(navBarShape === 'docked' ? 'Menú de abajo: acoplado' : 'Menú de abajo: en cápsula');
        }}
        actionInBar={settings.navActionInBar ?? false}
        onActionInBarChange={(navActionInBar) => {
          updateSettings({ ...settings, navActionInBar });
          onShowToast(navActionInBar ? 'Botón de crear: dentro del menú' : 'Botón de crear: flotante');
        }}
      />
      <NavBarColorSection value={settings.navBarColor} onChange={handleNavBarColorChange} title="Color del menú inferior" />
    </SettingsStack>
  );
};
