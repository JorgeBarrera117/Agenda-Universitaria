import React, { useEffect, useState } from 'react';
import { Bot, Ban, Check } from 'lucide-react';
import { Modal, ModalActions } from '../../../shared/components/Modal';
import { Button } from '../../../shared/components/atoms';
import { ContextualToast } from '../../../shared/components/ContextualToast';
import { MCP_APPROVAL_TIMEOUT_MS, approveMcpChange, clearMcpApplied, rejectMcpChange, useMcpApprovals } from '../state/mcpApprovalStore';

/**
 * Pregunta de aprobación para los cambios que pide un asistente de IA (MCP). Muestra la primera
 * petición de la cola con lo que va a pasar, en palabras del estudiante, y nada se guarda sin
 * «Aprobar». Cerrar el diálogo o dejar pasar el tiempo equivale a rechazar. Tras guardar, un aviso
 * ofrece «Deshacer».
 */
export const McpApprovalHost: React.FC = () => {
  const { queue, lastApplied } = useMcpApprovals();
  const current = queue[0];
  const [now, setNow] = useState(() => Date.now());
  // Confirmación tras «Deshacer» (el aviso con el botón ya se cerró al pulsarlo)
  const [undoneText, setUndoneText] = useState<string | null>(null);

  // Cuenta atrás visible mientras hay una pregunta abierta
  useEffect(() => {
    if (!current) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [current]);

  // `now` puede venir de antes de abrirse la pregunta: nunca se cuenta desde antes de su inicio
  const secondsLeft = current
    ? Math.max(0, Math.ceil((current.expiresAt - Math.max(now, current.expiresAt - MCP_APPROVAL_TIMEOUT_MS)) / 1000))
    : 0;

  return (
    <>
      {current && (
        <Modal isOpen onClose={() => rejectMcpChange(current.id)} title="El asistente quiere hacer un cambio" maxWidth="md">
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-[var(--color-md-primary-container)] px-3 py-2.5 text-[var(--color-md-on-primary-container)]">
              <Bot className="h-5 w-5 shrink-0" aria-hidden="true" />
              <p className="text-sm font-bold">{current.proposal.titulo}</p>
            </div>
            <dl className="space-y-2">
              {current.proposal.detalles.map((detail) => (
                <div key={detail.etiqueta} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 text-sm">
                  <dt className="font-semibold text-[var(--color-md-on-surface-variant)]">{detail.etiqueta}</dt>
                  <dd className="min-w-0 break-words text-[var(--color-md-on-surface)]">
                    {detail.antes !== undefined && (
                      <>
                        <span className="text-[var(--color-md-on-surface-variant)] line-through">{detail.antes}</span>
                        <span aria-hidden="true"> → </span>
                        <span className="sr-only"> cambia a </span>
                      </>
                    )}
                    {detail.valor}
                  </dd>
                </div>
              ))}
            </dl>
            {current.proposal.nota && <p className="text-xs text-[var(--color-md-on-surface-variant)]">{current.proposal.nota}</p>}
            <p className="text-xs text-[var(--color-md-on-surface-variant)]">
              Lo pide el asistente de IA conectado a tu agenda. {current.proposal.destructive ? 'Podrás deshacerlo justo después. ' : ''}Solo se hace si lo apruebas; si no respondes, se rechaza en {secondsLeft} s.
              {queue.length > 1 ? ` Hay ${queue.length - 1} ${queue.length === 2 ? 'cambio más' : 'cambios más'} esperando.` : ''}
            </p>
          </div>
          <ModalActions>
            <Button icon={<Ban className="h-4 w-4" aria-hidden="true" />} type="button" variant="outline" size="sm" onClick={() => rejectMcpChange(current.id)}>
              Rechazar
            </Button>
            {/* Borrar: el botón lo dice claro */}
            <Button icon={<Check className="h-4 w-4" aria-hidden="true" />} type="button" variant={current.proposal.destructive ? 'danger' : 'primary'} size="sm" onClick={() => approveMcpChange(current.id)}>
              {current.proposal.destructive ? 'Eliminar' : 'Aprobar'}
            </Button>
          </ModalActions>
        </Modal>
      )}
      <ContextualToast
        message={lastApplied ? lastApplied.text : undoneText}
        variant={lastApplied ? 'success' : 'info'}
        action={
          lastApplied
            ? {
                label: 'Deshacer',
                onClick: () => {
                  void lastApplied
                    .undo()
                    .then(() => setUndoneText('Se deshizo el cambio del asistente.'))
                    .catch(() => setUndoneText('No se pudo deshacer el cambio.'));
                },
              }
            : undefined
        }
        onClose={() => {
          // Se limpia también la confirmación anterior (la de «Deshacer» llega después, al terminar)
          if (lastApplied) clearMcpApplied();
          setUndoneText(null);
        }}
      />
    </>
  );
};
