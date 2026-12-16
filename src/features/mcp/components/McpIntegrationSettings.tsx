import React, { useEffect, useState } from 'react';
import { Bot, Check, ChevronDown, Copy, Eye, EyeOff, RefreshCw, Save, X } from 'lucide-react';
import { M3Switch, SettingsPaperBlock } from '../../settings/components/SettingsPrimitives';
import { formInputClass } from '../../../shared/components/form/formStyles';
import { M3Select } from '../../../shared/components/M3Select';
import type { ElectronMcpArea, ElectronMcpStatus } from '../../../electron';

/** Lo que tarda como máximo una aprobación (2,5 min) más un margen: el cliente no debe cortar antes. */
const CLIENT_TIMEOUT_SECONDS = 180;

type CopiedKind = 'token' | 'config' | null;

/** Permisos por área: qué grupos de herramientas que cambian algo puede usar el asistente. */
const AREAS: { id: ElectronMcpArea; label: string; tools: string }[] = [
  { id: 'apuntes', label: 'Apuntes y media', tools: 'Crear, editar y borrar apuntes; agregar y copiar imágenes y audios.' },
  { id: 'archivos', label: 'Archivos de Biblioteca', tools: 'Agregar y borrar archivos de las materias.' },
  { id: 'horario', label: 'Horario, Agenda y Estudio', tools: 'Clases, eventos, tareas, días libres y sesiones de estudio.' },
  { id: 'materias', label: 'Materias y Docentes', tools: 'Crear, editar, archivar y borrar materias y docentes.' },
  { id: 'ajustes', label: 'Ajustes y navegación', tools: 'Cambiar tus preferencias, moverse por la app y abrir apuntes.' },
];

/**
 * Cada cliente escribe su configuración a su manera (el servidor es el mismo: Streamable HTTP).
 * Antigravity y Windsurf usan «serverUrl»; Cursor y la mayoría, «url»; Claude Code y VS Code
 * añaden «type: http» (VS Code, con «servers» en la raíz); Gemini CLI usa «httpUrl»; Claude
 * Desktop lanza el puente stdio.
 */
type McpClient = 'antigravity' | 'cursor' | 'claude-code' | 'vscode' | 'gemini' | 'claude-desktop' | 'otro';
const CLIENTS: { value: McpClient; label: string; hint: string }[] = [
  { value: 'antigravity', label: 'Antigravity (y Windsurf)', hint: 'Pégalo en su mcp_config.json (configuración de servidores MCP).' },
  { value: 'cursor', label: 'Cursor', hint: 'Pégalo en ~/.cursor/mcp.json (o .cursor/mcp.json del proyecto).' },
  { value: 'claude-code', label: 'Claude Code', hint: 'Pégalo en el .mcp.json del proyecto.' },
  { value: 'vscode', label: 'VS Code (Copilot)', hint: 'Pégalo en .vscode/mcp.json (la raíz es «servers»).' },
  { value: 'gemini', label: 'Gemini CLI', hint: 'Pégalo en ~/.gemini/settings.json.' },
  { value: 'claude-desktop', label: 'Claude Desktop', hint: 'Configuración → Desarrollador → Editar configuración; guarda y reinicia Claude.' },
  { value: 'otro', label: 'Otro cliente', hint: 'Formato más común («url»). Si tu cliente usa otra clave, cámbiala en el bloque.' },
];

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
  const [client, setClient] = useState<McpClient>('antigravity');
  const [areasOpen, setAreasOpen] = useState(false);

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

  /** Bloque de configuración para el cliente elegido, con la dirección y el token de ahora. */
  const clientConfig = (target: McpClient): string => {
    const name = 'agenda-universitaria';
    const headers = { Authorization: `Bearer ${status.token}`, Accept: 'application/json, text/event-stream' };
    const configs: Record<McpClient, unknown> = {
      antigravity: { mcpServers: { [name]: { serverUrl: status.url, headers, timeoutSeconds: CLIENT_TIMEOUT_SECONDS } } },
      cursor: { mcpServers: { [name]: { url: status.url, headers } } },
      'claude-code': { mcpServers: { [name]: { type: 'http', url: status.url, headers } } },
      vscode: { servers: { [name]: { type: 'http', url: status.url, headers } } },
      gemini: { mcpServers: { [name]: { httpUrl: status.url, headers, timeout: CLIENT_TIMEOUT_SECONDS * 1000 } } },
      'claude-desktop': { mcpServers: { [name]: status.config } },
      otro: { mcpServers: { [name]: { url: status.url, headers } } },
    };
    return JSON.stringify(configs[target], null, 2);
  };
  const clientInfo = CLIENTS.find((item) => item.value === client) ?? CLIENTS[0];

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
    'hit-44 inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition-transform active:scale-[0.98] disabled:opacity-50';
  const primaryButton = `${buttonClass} bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]`;
  const tonalButton = `${buttonClass} bg-[var(--color-md-secondary-container)] text-[var(--color-md-on-secondary-container)]`;
  const iconButton =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--color-md-on-surface-variant)] transition-colors hover:bg-[var(--color-md-surface-container)]';

  return (
    <SettingsPaperBlock
      title="Integración MCP (IA)"
      subtitle="Permite que un asistente de IA (Antigravity, Claude…) consulte y, si lo permites, cambie tu horario, agenda, materias, apuntes, estudio y ajustes. Solo en esta computadora."
      icon={<Bot />}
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
              <button type="button" onClick={() => void savePort()} disabled={portDraft === String(status.port)} className={tonalButton}><Save className="h-4 w-4 shrink-0" aria-hidden="true" />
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
                <button type="button" onClick={() => setConfirmRegenerate(false)} className={`inline-flex items-center justify-center gap-1.5 ${buttonClass} text-[var(--color-md-primary)]`}><X className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Cancelar
                </button>
                <button type="button" onClick={() => void regenerate()} className={primaryButton}><RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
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

          {/* Configuración para el cliente elegido */}
          <div className="space-y-2 border-t border-[var(--color-md-outline-variant)]/60 pt-3">
            <p className="text-xs font-bold text-[var(--color-md-on-surface)]">Copiar configuración para…</p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[13rem] flex-1">
                <M3Select value={client} onChange={setClient} options={CLIENTS.map(({ value, label }) => ({ value, label }))} label="Cliente de IA" />
              </div>
              <button type="button" onClick={() => void copy('config', clientConfig(client))} className={primaryButton}>
                {copied === 'config' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied === 'config' ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <p className="text-xs text-[var(--color-md-on-surface-variant)]">{clientInfo.hint}</p>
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
          {status.writeEnabled && (
            <div className="rounded-xl bg-[var(--color-md-surface)]">
              <button
                type="button"
                onClick={() => setAreasOpen((open) => !open)}
                aria-expanded={areasOpen}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-xs font-bold text-[var(--color-md-on-surface)]">Permisos por área</span>
                  <span className="block text-11px text-[var(--color-md-on-surface-variant)]">
                    {AREAS.filter((area) => status.areas[area.id]).length} de {AREAS.length} activos · solo se cambian aquí
                  </span>
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--color-md-on-surface-variant)] transition-transform ${areasOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {areasOpen && (
                <ul className="divide-y divide-[var(--color-md-outline-variant)]/60 border-t border-[var(--color-md-outline-variant)]/60 px-3">
                  {AREAS.map((area) => (
                    <li key={area.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-[var(--color-md-on-surface)]">{area.label}</span>
                        <span className="block text-11px text-[var(--color-md-on-surface-variant)]">{area.tools}</span>
                      </span>
                      <M3Switch checked={status.areas[area.id]} onChange={(enabled) => void desktop.mcpSetArea(area.id, enabled).then(update)} label={area.label} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </SettingsPaperBlock>
  );
};
