import React, { useEffect, useState } from 'react';
import { Bot, Check, Copy, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { M3Switch, SettingsBlock } from '../../settings/components/SettingsPrimitives';
import { formInputClass } from '../../../shared/components/form/formStyles';
import type { ElectronMcpStatus } from '../../../electron';

/** Lo que tarda como máximo una aprobación (2,5 min) más un margen: el cliente no debe cortar antes. */
const CLIENT_TIMEOUT_SECONDS = 180;

type CopiedKind = 'token' | 'antigravity' | 'claude' | null;

/**
 * Ajustes → General → «Integración MCP (IA)» (ADR 015 y ADR 018), solo en Windows: activar el
 * servidor, permitir modificaciones (y si se aplican sin preguntar), puerto, token y la
 * configuración lista para Antigravity (Streamable HTTP) y Claude Desktop (stdio).
 */
export const McpIntegrationSettings: React.FC = () => {
  const desktop = window.electronAPI;
  const [status, setStatus] = useState<ElectronMcpStatus | null>(null);
  const [portDraft, setPortDraft] = useState('');
  const [portError, setPortError] = useState<string | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [copied, setCopied] = useState<CopiedKind>(null);

  useEffect(() => {
    if (!desktop?.mcpGetStatus) return;
    let active = true;
    void desktop.mcpGetStatus().then((next) => {
      if (!active) return;
      setStatus(next);
      setPortDraft(String(next.port));
    });
    return () => {
      active = false;
    };
  }, [desktop]);

  if (!desktop?.mcpGetStatus || !status) return null;

  const update = (next: ElectronMcpStatus) => {
    setStatus(next);
    setPortDraft(String(next.port));
  };

  const copy = async (kind: Exclude<CopiedKind, null>, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(kind);
    window.setTimeout(() => setCopied((current) => (current === kind ? null : current)), 2500);
  };

  /** Bloque para mcp_config.json de Antigravity (Streamable HTTP con token). */
  const antigravityConfig = () =>
    JSON.stringify(
      {
        mcpServers: {
          'agenda-universitaria': {
            serverUrl: status.url,
            headers: { Authorization: `Bearer ${status.token}`, Accept: 'application/json, text/event-stream' },
            timeoutSeconds: CLIENT_TIMEOUT_SECONDS,
          },
        },
      },
      null,
      2
    );
  /** Bloque para claude_desktop_config.json con la ruta real de esta instalación (stdio). */
  const claudeConfig = () => JSON.stringify({ mcpServers: { 'agenda-universitaria': status.config } }, null, 2);

  const savePort = async () => {
    const port = Number(portDraft);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
      setPortError('Usa un número entre 1024 y 65535.');
      return;
    }
    setPortError(null);
    try {
      update(await desktop.mcpSetPort(port));
    } catch (err) {
      setPortError(err instanceof Error ? err.message : 'No se pudo cambiar el puerto.');
    }
  };

  const regenerate = async () => {
    setConfirmRegenerate(false);
    update(await desktop.mcpRegenerateToken());
  };

  const masked = `${status.token.slice(0, 4)}${'•'.repeat(20)}${status.token.slice(-4)}`;
  const buttonClass =
    'inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition-transform active:scale-[0.98] disabled:opacity-50';
  const primaryButton = `${buttonClass} bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]`;
  const tonalButton = `${buttonClass} bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]`;
  const iconButton =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-surface-container)]';

  return (
    <SettingsBlock
      title="Integración MCP (IA)"
      description="Permite que un asistente de IA (Antigravity, Claude…) consulte y, si lo permites, cambie tu horario, agenda, materias, apuntes, estudio y ajustes. Solo en esta computadora."
      icon={<Bot className="h-4 w-4" />}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Activar servidor MCP</p>
          <p className="text-11px text-[var(--color-md-on-surface-variant)]">La agenda debe estar abierta (o en la bandeja) para responder. Se recuerda al reiniciar.</p>
        </div>
        <M3Switch checked={status.enabled} onChange={(enabled) => void desktop.mcpSetEnabled(enabled).then(update)} label="Activar servidor MCP" />
      </div>

      {status.enabled && (
        <div className="mt-3 space-y-3 rounded-2xl bg-[var(--color-md-surface-container-high)] p-3">
          {/* Estado */}
          <p role="status" className="flex items-center gap-2 text-xs font-semibold text-[var(--color-md-on-surface)]">
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${status.active ? 'bg-[var(--color-md-primary)]' : 'bg-[var(--color-md-outline)]'}`}
            />
            {status.active ? (
              <span>
                Activo en <span className="font-mono">{status.url}</span>
              </span>
            ) : (
              'Detenido'
            )}
          </p>
          {status.error && <p className="text-xs font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]">{status.error}</p>}
          <p className="text-xs text-[var(--color-md-on-surface-variant)]">
            Lo que el asistente lea de tu agenda lo envía a su servicio de IA. Si la agenda está bloqueada con PIN o huella, no responde.
          </p>

          {/* Puerto */}
          <div className="space-y-1">
            <label htmlFor="mcp-port" className="text-xs font-bold text-[var(--color-md-on-surface)]">
              Puerto
            </label>
            <div className="flex items-center gap-2">
              <input
                id="mcp-port"
                type="number"
                inputMode="numeric"
                min={1024}
                max={65535}
                value={portDraft}
                onChange={(event) => {
                  setPortDraft(event.target.value);
                  setPortError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void savePort();
                }}
                aria-invalid={portError !== null}
                aria-describedby={portError ? 'mcp-port-error' : undefined}
                className={`${formInputClass} w-28 font-mono`}
              />
              <button type="button" onClick={() => void savePort()} disabled={portDraft === String(status.port)} className={tonalButton}>
                Guardar
              </button>
            </div>
            {portError && (
              <p id="mcp-port-error" className="text-xs font-semibold text-[#BA1A1A] dark:text-[#FFB4AB]">
                {portError}
              </p>
            )}
          </div>

          {/* Token */}
          <div className="space-y-1">
            <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Token Bearer</p>
            <div className="flex items-center gap-1">
              <code className="min-w-0 flex-1 truncate rounded-xl border border-[var(--color-md-outline-variant)] bg-[var(--color-md-surface)] px-3 py-2 font-mono text-xs text-[var(--color-md-on-surface)]">
                {showToken ? status.token : masked}
              </code>
              <button type="button" onClick={() => setShowToken((on) => !on)} aria-label={showToken ? 'Ocultar token' : 'Ver token'} title={showToken ? 'Ocultar' : 'Ver'} className={iconButton}>
                {showToken ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
              <button type="button" onClick={() => void copy('token', status.token)} aria-label="Copiar token" title="Copiar" className={iconButton}>
                {copied === 'token' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
            {confirmRegenerate ? (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--color-md-surface)] p-2">
                <p className="min-w-0 flex-1 text-xs text-[var(--color-md-on-surface)]">Las apps conectadas dejarán de funcionar hasta que copies la configuración nueva.</p>
                <button type="button" onClick={() => setConfirmRegenerate(false)} className={`${buttonClass} text-[var(--color-md-primary)]`}>
                  Cancelar
                </button>
                <button type="button" onClick={() => void regenerate()} className={primaryButton}>
                  Regenerar
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmRegenerate(true)} className={`${buttonClass} -ml-2 text-[var(--color-md-primary)]`}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Regenerar token
              </button>
            )}
          </div>

          {/* Configuración para los clientes */}
          <div className="space-y-2 border-t border-[var(--color-md-outline-variant)]/60 pt-3">
            <p className="text-xs text-[var(--color-md-on-surface-variant)]">
              Antigravity: pega el bloque en su <span className="font-mono">mcp_config.json</span> (configuración de servidores MCP). Claude
              Desktop: Configuración → Desarrollador → Editar configuración, y reinícialo.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void copy('antigravity', antigravityConfig())} className={primaryButton}>
                {copied === 'antigravity' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied === 'antigravity' ? 'Copiado' : 'Copiar configuración para Antigravity'}
              </button>
              <button type="button" onClick={() => void copy('claude', claudeConfig())} className={tonalButton}>
                {copied === 'claude' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied === 'claude' ? 'Copiado' : 'Copiar para Claude Desktop'}
              </button>
            </div>
          </div>

          {/* Modificaciones */}
          <div className="flex items-center justify-between gap-3 border-t border-[var(--color-md-outline-variant)]/60 pt-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Permitir modificaciones (escritura)</p>
              <p className="text-11px text-[var(--color-md-on-surface-variant)]">
                Crear, editar y borrar materias, clases, eventos, apuntes y sesiones de estudio, cambiar ajustes y moverse por la app. Apagado: solo lectura.
              </p>
            </div>
            <M3Switch checked={status.writeEnabled} onChange={(enabled) => void desktop.mcpSetWriteEnabled(enabled).then(update)} label="Permitir modificaciones" />
          </div>
          {status.writeEnabled && (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Aplicar sin preguntar</p>
                <p className="text-11px text-[var(--color-md-on-surface-variant)]">
                  {status.autoApply
                    ? 'Los cambios se guardan directo y te avisan con «Deshacer». Borrar siempre te pregunta.'
                    : 'Cada cambio te pide aprobación aquí antes de guardarse.'}
                </p>
              </div>
              <M3Switch checked={status.autoApply} onChange={(enabled) => void desktop.mcpSetAutoApply(enabled).then(update)} label="Aplicar sin preguntar" />
            </div>
          )}
        </div>
      )}
    </SettingsBlock>
  );
};
