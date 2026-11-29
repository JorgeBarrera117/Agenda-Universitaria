import React, { useEffect, useState } from 'react';
import { ALargeSmall, Bot, Check, Clock, Copy, Monitor } from 'lucide-react';
import { M3Switch, SettingsBlock, SettingsCard } from './SettingsPrimitives';
import { useAppSettings } from '../hooks/useAppSettings';
import { TEXT_SCALE_FACTORS, type TextScale, type TimeFormat } from '../types';
import type { ElectronMcpStatus } from '../../../electron';

const TIME_FORMATS: { id: TimeFormat; label: string; example: string }[] = [
  { id: '24h', label: '24 horas', example: '15:00' },
  { id: '12h', label: '12 horas', example: '3:00 p. m.' },
];

const TEXT_SCALES: { id: TextScale; label: string }[] = [
  { id: 'small', label: 'Pequeño' },
  { id: 'normal', label: 'Normal' },
  { id: 'large', label: 'Grande' },
  { id: 'xlarge', label: 'Muy grande' },
];

/** Ajustes → General: formato de hora y, en Windows, iniciar con el sistema. */
export const GeneralSettings: React.FC = () => {
  const { settings, updateSettings } = useAppSettings();
  const desktop = window.electronAPI;
  const [launchAtLogin, setLaunchAtLogin] = useState<boolean | null>(null);
  // Asistentes de IA (MCP, ADR 015): desactivado por defecto
  const [mcp, setMcp] = useState<ElectronMcpStatus | null>(null);
  const [mcpCopied, setMcpCopied] = useState(false);

  useEffect(() => {
    if (!desktop?.getLaunchAtLogin) return;
    let active = true;
    void desktop.getLaunchAtLogin().then((enabled) => {
      if (active) setLaunchAtLogin(enabled);
    });
    void desktop.mcpGetStatus?.().then((status) => {
      if (active) setMcp(status);
    });
    return () => {
      active = false;
    };
  }, [desktop]);

  /** Bloque para claude_desktop_config.json con la ruta real de esta instalación. */
  const copyMcpConfig = async () => {
    if (!mcp) return;
    const config = { mcpServers: { 'agenda-universitaria': mcp.config } };
    await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
    setMcpCopied(true);
    window.setTimeout(() => setMcpCopied(false), 2500);
  };

  const current = settings.timeFormat ?? '24h';
  const currentScale = settings.textScale ?? 'normal';

  return (
    <SettingsCard>
      <SettingsBlock
        title="Tamaño del texto"
        description="Agranda o achica las letras de toda la app. El cambio se ve al instante."
        icon={<ALargeSmall className="h-4 w-4" />}
      >
        <div role="radiogroup" aria-label="Tamaño del texto" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TEXT_SCALES.map((option) => {
            const selected = currentScale === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => updateSettings({ textScale: option.id })}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-2 transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] ${
                  selected
                    ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                    : 'border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-on-surface)]/[0.06]'
                }`}
              >
                {/* Muestra fija (en px): enseña cómo se verá cada tamaño sin depender del actual */}
                <span aria-hidden="true" className="font-display font-medium leading-none" style={{ fontSize: `${Math.round(20 * TEXT_SCALE_FACTORS[option.id])}px` }}>
                  Aa
                </span>
                <span className="text-xs font-medium">{option.label}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 rounded-xl bg-[var(--color-md-surface-container-high)] px-3 py-2 text-sm text-[var(--color-md-on-surface)]">
          Así se lee un texto con este tamaño: <strong>Cálculo Diferencial · Aula 204</strong>
        </p>
      </SettingsBlock>

      <SettingsBlock title="Formato de hora" description="Cómo se ven las horas en el horario, avisos y widgets." icon={<Clock className="h-4 w-4" />}>
        <div role="radiogroup" aria-label="Formato de hora" className="grid grid-cols-2 gap-2">
          {TIME_FORMATS.map((option) => {
            const selected = current === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => updateSettings({ timeFormat: option.id })}
                className={`rounded-2xl border px-3 py-2.5 text-left transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] ${
                  selected
                    ? 'border-[var(--color-md-primary)] bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)]'
                    : 'border-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-on-surface)]/[0.06]'
                }`}
              >
                <span className="block text-sm font-medium">{option.label}</span>
                <span className="block font-mono text-xs opacity-80">{option.example}</span>
              </button>
            );
          })}
        </div>
      </SettingsBlock>

      {desktop?.getLaunchAtLogin && (
        <SettingsBlock
          title="Esta computadora"
          description="Al cerrar la ventana, la agenda sigue en la bandeja del sistema (junto al reloj) para avisarte."
          icon={<Monitor className="h-4 w-4" />}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Iniciar con Windows</p>
              <p className="text-11px text-[var(--color-md-on-surface-variant)]">Se abre oculta al encender la computadora.</p>
            </div>
            <M3Switch
              checked={launchAtLogin ?? false}
              disabled={launchAtLogin === null}
              onChange={(enabled) => void desktop.setLaunchAtLogin(enabled).then(setLaunchAtLogin)}
              label="Iniciar con Windows"
            />
          </div>
        </SettingsBlock>
      )}

      {desktop?.mcpGetStatus && mcp && (
        <SettingsBlock
          title="Asistentes de IA"
          description="Permite que un asistente como Claude Desktop consulte tu horario, tu agenda y tus apuntes. Solo lee, salvo que permitas cambios (cada uno con tu aprobación)."
          icon={<Bot className="h-4 w-4" />}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Conectar con asistentes de IA (MCP)</p>
              <p className="text-11px text-[var(--color-md-on-surface-variant)]">La agenda debe estar abierta (o en la bandeja) para responder.</p>
            </div>
            <M3Switch checked={mcp.enabled} onChange={(enabled) => void desktop.mcpSetEnabled(enabled).then(setMcp)} label="Conectar con asistentes de IA" />
          </div>
          {mcp.enabled && (
            <div className="mt-3 space-y-2 rounded-2xl bg-[var(--color-md-surface-container-high)] p-3">
              <p className="text-xs text-[var(--color-md-on-surface)]">
                Lo que el asistente lea de tu agenda lo envía a su servicio de IA. Si la agenda está bloqueada con PIN o huella, no responde.
              </p>
              <p className="text-xs text-[var(--color-md-on-surface-variant)]">
                En Claude Desktop: Configuración → Desarrollador → Editar configuración. Pega este bloque en el archivo, guárdalo y reinicia Claude.
              </p>
              <button
                type="button"
                onClick={() => void copyMcpConfig()}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--color-md-primary)] px-4 text-sm font-bold text-[var(--color-md-on-primary)] transition-transform active:scale-[0.98]"
              >
                {mcpCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {mcpCopied ? 'Copiado' : 'Copiar configuración para Claude Desktop'}
              </button>
              {!mcp.active && <p className="text-xs font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]">No se pudo abrir la conexión. Desactívala y vuelve a activarla.</p>}
              <div className="flex items-center justify-between gap-3 border-t border-[var(--color-md-outline-variant)]/60 pt-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Permitir que el asistente haga cambios</p>
                  <p className="text-11px text-[var(--color-md-on-surface-variant)]">
                    Crear y editar eventos de la agenda, marcar tareas y crear apuntes. Cada cambio te pedirá aprobación aquí; nunca borra nada.
                  </p>
                </div>
                <M3Switch checked={mcp.writeEnabled} onChange={(enabled) => void desktop.mcpSetWriteEnabled(enabled).then(setMcp)} label="Permitir que el asistente haga cambios" />
              </div>
            </div>
          )}
        </SettingsBlock>
      )}
    </SettingsCard>
  );
};
