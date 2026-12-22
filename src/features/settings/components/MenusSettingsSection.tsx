import React from 'react';
import { PanelBottom, PanelTop } from 'lucide-react';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import type { AppSettings } from '../types';
import { MenusPreview } from './MenusPreview';
import { SettingsPaperBlock, SettingsStack } from './SettingsPrimitives';
import { NavBarColorSection, NavBarLayoutSection } from './ThemeStudio';

interface MenusSettingsSectionProps {
  settings: AppSettings;
  updateSettings: (next: Partial<AppSettings>) => void;
}

/**
 * Sub-página «Menús» de Ajustes (ADR 040): color del menú superior y forma/color del menú inferior.
 */
export const MenusSettingsSection: React.FC<MenusSettingsSectionProps> = ({
  settings,
  updateSettings,
}) => {
  // La vista previa ya muestra el cambio: un aviso encima solo la taparía
  const handleNavBarColorChange = (navBarColor: string | undefined) => updateSettings({ ...settings, navBarColor });
  const handleTopBarColorChange = (topBarColor: string | undefined) => updateSettings({ ...settings, topBarColor });
  // El mismo ancho desde el que BottomNav se oculta (md)
  const hasBottomNav = useMediaQuery('(max-width: 767.98px)');

  return (
    <SettingsStack>
      <SettingsPaperBlock icon={<PanelTop />} title="Menú superior" subtitle="La barra con tu nombre y la fecha.">
        <MenusPreview settings={settings} edge="top" />
        <NavBarColorSection
          value={settings.topBarColor}
          onChange={handleTopBarColorChange}
          ariaLabel="Color del menú superior"
          pickerTitle="Color del menú superior"
        />
      </SettingsPaperBlock>

      <SettingsPaperBlock
        icon={<PanelBottom />}
        title="Menú inferior"
        subtitle={hasBottomNav ? 'La barra con los cinco apartados.' : 'Aparece en el teléfono o al hacer la ventana angosta: en esta pantalla los apartados van arriba.'}
      >
        <MenusPreview settings={settings} edge="bottom" />
        <NavBarColorSection value={settings.navBarColor} onChange={handleNavBarColorChange} />
        <NavBarLayoutSection
          shape={settings.navBarShape ?? 'capsule'}
          onShapeChange={(navBarShape) => updateSettings({ ...settings, navBarShape })}
          actionInBar={settings.navActionInBar ?? false}
          onActionInBarChange={(navActionInBar) => updateSettings({ ...settings, navActionInBar })}
        />
      </SettingsPaperBlock>
    </SettingsStack>
  );
};
