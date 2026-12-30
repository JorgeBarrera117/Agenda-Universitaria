import React, { Suspense, lazy, useRef } from 'react';
import { useSubjects } from '../../subjects/hooks/useSubjects';
import { useSchedule } from '../../schedule/hooks/useSchedule';
import { useProfessors } from '../../professors/hooks/useProfessors';
import { useSubjectDocuments } from '../../subjects/hooks/useSubjectDocuments';
import { useAppSettings } from '../../settings/hooks/useAppSettings';
import { useLocalRoom } from '../../localRoom/hooks/useLocalRoom';
import {
  setPendingRoomInvite,
  setPendingShareDraft,
  setRoomScreenOpen,
  shareItem,
} from '../../localRoom/services/roomStore';
import {
  buildContactRoomItem,
  buildDocumentRoomItem,
  buildEventRoomItem,
  buildNoteRoomItem,
  buildSubjectRoomItem,
  formatRoomBytes,
  professorSubjectNames,
} from '../../localRoom/services/roomItems';
import type { RoomItemDraft } from '../../localRoom/types/room';
import { canHostTransfer, canScanTransfer, hostKind } from '../../transfer/services/transferAvailability';
import { parseSharedFileContent } from '../../../shared/hooks/useIncomingSharedFile';
import { deliverSharedFile, shareFileBaseName } from '../../../shared/utils/sharePackage';
import { shareText } from '../../../shared/utils/shareText';
import type { TabType } from '../../../shared/components/Navbar';
import { professorImportedMessage } from '../../professors/utils/importMessage';
import { scheduleImportedMessage, subjectImportedMessage } from '../../schedule/utils/importMessages';
import {
  AGEVENT_MIME_TYPE,
  ageventFileName,
  buildAgevent,
  buildAglink,
  formatEventAsText,
  isSafeHttpUrl,
} from '../services/eventAndLinkFormat';
import { canReadQr } from '../services/qrImport';
import { canReceiveQuickShareOnPc, type QuickSharePayload, type QuickShareReceiveResult } from '../services/quickShareService';
import { shareHub, useShareHub, type ShareTarget } from '../state/shareHubStore';
import { ScheduleShareSheet } from './ScheduleShareSheet';
import { ItemShareSheet } from './ItemShareSheet';
import { ImportSheet } from './ImportSheet';

const QuickShareSendModal = lazy(() =>
  import('./QuickShareSendModal').then((m) => ({ default: m.QuickShareSendModal }))
);
const QuickShareReceiveModal = lazy(() =>
  import('./QuickShareReceiveModal').then((m) => ({ default: m.QuickShareReceiveModal }))
);
const QuickShareItemPickerModal = lazy(() =>
  import('./QuickShareItemPickerModal').then((m) => ({ default: m.QuickShareItemPickerModal }))
);
const UniversalQrScannerModal = lazy(() =>
  import('./UniversalQrScannerModal').then((m) => ({ default: m.UniversalQrScannerModal }))
);
const TransferLauncher = lazy(() =>
  import('../../transfer/components/TransferLauncher').then((m) => ({ default: m.TransferLauncher }))
);
const ImportNoteModal = lazy(() =>
  import('../../notes/components/ImportNoteModal').then((m) => ({ default: m.ImportNoteModal }))
);
const ImportProfessorModal = lazy(() =>
  import('../../professors/components/ImportProfessorModal').then((m) => ({ default: m.ImportProfessorModal }))
);
const ImportSubjectModal = lazy(() =>
  import('../../subjects/components/ImportSubjectModal').then((m) => ({ default: m.ImportSubjectModal }))
);
const ImportScheduleModal = lazy(() =>
  import('../../schedule/components/ImportScheduleModal').then((m) => ({ default: m.ImportScheduleModal }))
);
const ImportAgendaEventModal = lazy(() =>
  import('./ImportAgendaEventModal').then((m) => ({ default: m.ImportAgendaEventModal }))
);
const ImportLinkModal = lazy(() =>
  import('./ImportLinkModal').then((m) => ({ default: m.ImportLinkModal }))
);
const RoomDocumentSaveModal = lazy(() =>
  import('../../localRoom/components/RoomDocumentSaveModal').then((m) => ({ default: m.RoomDocumentSaveModal }))
);

interface ShareHubHostProps {
  onShowToast: (message: string) => void;
  onNavigateTab: (tab: TabType) => void;
  onOpenBackupImport: () => void;
}

function escapeVCard(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
}

function buildProfessorVCard(
  name: string,
  phone: string | undefined,
  email: string | undefined,
  office: string | undefined,
  subjects: string[]
): string {
  const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${escapeVCard(name)}`];
  if (phone?.trim()) lines.push(`TEL;TYPE=CELL:${escapeVCard(phone.trim())}`);
  if (email?.trim()) lines.push(`EMAIL:${escapeVCard(email.trim())}`);
  if (office?.trim()) lines.push(`ADR;TYPE=WORK:;;${escapeVCard(office.trim())};;;;`);
  if (subjects.length > 0) lines.push(`NOTE:${escapeVCard(`Materias: ${subjects.join(', ')}`)}`);
  lines.push('END:VCARD');
  return lines.join('\r\n');
}

/**
 * Coordinador global de compartir e intercambio unificado (ADR 046).
 * Montado una sola vez en `App.tsx`.
 */
export const ShareHubHost: React.FC<ShareHubHostProps> = ({
  onShowToast,
  onNavigateTab,
  onOpenBackupImport,
}) => {
  const hub = useShareHub();
  const { subjects } = useSubjects();
  const { slots } = useSchedule();
  const { professors } = useProfessors();
  const { shareDocument } = useSubjectDocuments();
  const { settings } = useAppSettings();
  const localRoom = useLocalRoom();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeSubjects = subjects.filter((s) => !s.isArchived);
  const subjectNameOf = (id: string | undefined) => (id ? subjects.find((s) => s.id === id)?.name : undefined);

  const handlePickSharedFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      onShowToast('El archivo es demasiado grande para importarlo.');
      return;
    }
    try {
      const content = await file.text();
      const parsed = await parseSharedFileContent(content);
      shareHub.setPendingImport(parsed);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'No se pudo abrir el archivo.');
    }
  };

  const buildSchedulePayload = async (): Promise<QuickSharePayload | null> => {
    if (activeSubjects.length === 0) {
      onShowToast('Aún no tienes materias para compartir.');
      return null;
    }
    const { buildScheduleSharePackage } = await import('../../schedule/services/scheduleShareService');
    const pkg = buildScheduleSharePackage(settings.semesterName, activeSubjects, slots, professors);
    const title = settings.semesterName.trim() ? `Horario · ${settings.semesterName.trim()}` : 'Horario completo';
    return {
      kind: 'schedule',
      title,
      subtitle: `${pkg.subjects.length} materias · ${pkg.slots.length} clases`,
      json: JSON.stringify(pkg),
    };
  };

  const buildTargetPayload = async (target: ShareTarget): Promise<QuickSharePayload | null> => {
    switch (target.kind) {
      case 'event': {
        const subName = subjectNameOf(target.event.subjectId);
        return {
          kind: 'agenda_event',
          title: target.event.title,
          subtitle: [target.event.date, subName].filter(Boolean).join(' · '),
          json: buildAgevent(target.event, subName),
        };
      }
      case 'subject': {
        const { buildSubjectSharePackage } = await import('../../subjects/services/subjectShareService');
        const pkg = buildSubjectSharePackage(target.subject, slots, professors);
        return {
          kind: 'subject',
          title: target.subject.name,
          subtitle: [target.subject.code, `${pkg.slots.length} ${pkg.slots.length === 1 ? 'clase' : 'clases'}`]
            .filter(Boolean)
            .join(' · '),
          json: JSON.stringify(pkg),
        };
      }
      case 'professor': {
        const { buildProfessorSharePackage } = await import('../../professors/services/professorShareService');
        const names = professorSubjectNames(target.professor, subjects);
        return {
          kind: 'contact',
          title: target.professor.name,
          subtitle: names.join(', ') || target.professor.email,
          json: JSON.stringify(buildProfessorSharePackage(target.professor, names)),
        };
      }
      case 'note': {
        const { buildNoteSharePackage } = await import('../../notes/services/noteShareService');
        const note = target.overrideHtml !== undefined ? { ...target.note, content: target.overrideHtml } : target.note;
        const subject = subjects.find((s) => s.id === note.subjectId) ?? null;
        const pkg = await buildNoteSharePackage(note, subject);
        return {
          kind: 'note',
          title: note.title.trim() || 'Apunte sin título',
          subtitle: subject?.name ?? 'Personal',
          json: JSON.stringify(pkg),
        };
      }
      case 'document': {
        const doc = target.document;
        const subName = subjectNameOf(doc.subjectId);
        if (doc.isExternalLink) {
          if (!isSafeHttpUrl(doc.externalUrl ?? '')) {
            onShowToast('El enlace no tiene una dirección web válida.');
            return null;
          }
          return {
            kind: 'link',
            title: doc.name,
            subtitle: subName ?? 'Enlace web',
            json: buildAglink(doc, subName),
          };
        }
        return {
          kind: 'document',
          documentId: doc.id,
          title: doc.name,
          subtitle: [subName, doc.sizeBytes ? formatRoomBytes(doc.sizeBytes) : undefined].filter(Boolean).join(' · '),
          fileName: doc.name,
          mimeType: doc.mimeType || 'application/octet-stream',
          subjectName: subName,
          sizeBytes: doc.sizeBytes ?? 0,
        };
      }
    }
  };

  const buildRoomDraft = async (target: ShareTarget): Promise<RoomItemDraft | null> => {
    switch (target.kind) {
      case 'event':
        return buildEventRoomItem(target.event, subjectNameOf(target.event.subjectId), settings.timeFormat);
      case 'subject':
        return buildSubjectRoomItem(target.subject, slots, professors);
      case 'professor':
        return buildContactRoomItem(target.professor, subjects);
      case 'note': {
        const note = target.overrideHtml !== undefined ? { ...target.note, content: target.overrideHtml } : target.note;
        const subject = subjects.find((s) => s.id === note.subjectId);
        return buildNoteRoomItem(note, subject);
      }
      case 'document':
        if (target.document.isExternalLink) {
          onShowToast('Los enlaces externos se comparten por QR o por otra app.');
          return null;
        }
        return buildDocumentRoomItem(target.document, subjectNameOf(target.document.subjectId));
    }
  };

  const sendExternal = async (target: ShareTarget) => {
    try {
      switch (target.kind) {
        case 'event': {
          const json = buildAgevent(target.event, subjectNameOf(target.event.subjectId));
          const res = await deliverSharedFile(json, ageventFileName(target.event.title), AGEVENT_MIME_TYPE);
          if (res.method === 'download') onShowToast(`Se descargó ${res.fileName}.`);
          break;
        }
        case 'subject': {
          const { exportSubjectToAgclass } = await import('../../subjects/services/subjectShareService');
          const res = await exportSubjectToAgclass(target.subject, slots, professors);
          if (res.method === 'download') onShowToast(`Se descargó ${res.fileName}.`);
          break;
        }
        case 'professor': {
          const { exportProfessorToAgcontact } = await import('../../professors/services/professorShareService');
          const names = professorSubjectNames(target.professor, subjects);
          const res = await exportProfessorToAgcontact(target.professor, names);
          if (res.method === 'download') onShowToast(`Se descargó ${res.fileName}.`);
          break;
        }
        case 'note': {
          const { exportNoteToAgnote } = await import('../../notes/services/noteShareService');
          const note = target.overrideHtml !== undefined ? { ...target.note, content: target.overrideHtml } : target.note;
          const subject = subjects.find((s) => s.id === note.subjectId);
          const res = await exportNoteToAgnote(note, subject);
          if (res.method === 'download') onShowToast(`Se descargó ${res.fileName}.`);
          break;
        }
        case 'document': {
          const doc = target.document;
          if (doc.isExternalLink) {
            const url = doc.externalUrl?.trim() ?? '';
            await shareText({ title: doc.name, text: `${doc.name}\n${url}` });
          } else {
            await shareDocument(doc);
          }
          break;
        }
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'No se pudo compartir.');
    }
  };

  const handleQuickShareReceived = (result: QuickShareReceiveResult) => {
    if (result.kind === 'package') {
      shareHub.setPendingImport(result.parsed);
    } else {
      shareHub.setPendingDocumentSave({
        meta: {
          id: crypto.randomUUID(),
          kind: 'document',
          title: result.fileName,
          fileName: result.fileName,
          mimeType: result.mimeType,
          subjectName: result.subjectName,
          sizeBytes: result.sizeBytes,
        },
        blob: result.blob,
      });
    }
  };

  const target = hub.itemTarget;
  const targetSubjectName =
    target?.kind === 'event'
      ? subjectNameOf(target.event.subjectId)
      : target?.kind === 'note'
      ? subjectNameOf(target.note.subjectId)
      : target?.kind === 'document'
      ? subjectNameOf(target.document.subjectId)
      : undefined;
  const targetSlotCount =
    target?.kind === 'subject' ? slots.filter((s) => s.subjectId === target.subject.id).length : 0;
  const targetProfessorSubjects =
    target?.kind === 'professor' ? professorSubjectNames(target.professor, subjects) : [];

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept=".agschedule,.agevent,.agclass,.agcontact,.agnote,application/json"
        onChange={(e) => void handlePickSharedFile(e)}
      />

      {hub.scheduleSheetOpen && (
        <ScheduleShareSheet
          canScan={canScanTransfer()}
          isPc={hostKind() === 'pc'}
          canFullTransfer={canHostTransfer()}
          onScanQr={() => {
            shareHub.closeScheduleMenu();
            shareHub.openScanner();
          }}
          onShareScheduleQr={() => {
            shareHub.closeScheduleMenu();
            void buildSchedulePayload()
              .then((payload) => {
                if (payload) shareHub.openQuickShareSend(payload);
              })
              .catch((err: unknown) => onShowToast(err instanceof Error ? err.message : 'No se pudo preparar el horario.'));
          }}
          onShareScheduleFile={() => {
            shareHub.closeScheduleMenu();
            if (activeSubjects.length === 0) {
              onShowToast('Aún no tienes materias para compartir.');
              return;
            }
            void import('../../schedule/services/scheduleShareService')
              .then(({ exportScheduleToAgschedule }) =>
                exportScheduleToAgschedule(settings.semesterName, activeSubjects, slots, professors)
              )
              .then((res) => {
                if (res.method === 'download') onShowToast(`Se descargó ${res.fileName}.`);
              })
              .catch((err: unknown) => onShowToast(err instanceof Error ? err.message : 'No se pudo compartir el horario.'));
          }}
          onImportSchedule={() => {
            shareHub.closeScheduleMenu();
            fileInputRef.current?.click();
          }}
          onOpenRoom={() => {
            shareHub.closeScheduleMenu();
            setRoomScreenOpen(true);
          }}
          onSendFullTransfer={() => {
            shareHub.closeScheduleMenu();
            shareHub.openFullTransfer('to-phone');
          }}
          onReceiveFullTransfer={() => {
            shareHub.closeScheduleMenu();
            shareHub.openFullTransfer('to-pc');
          }}
          onReceiveItemFromPhone={
            canReceiveQuickShareOnPc()
              ? () => {
                  shareHub.closeScheduleMenu();
                  shareHub.openQuickShareReceive();
                }
              : undefined
          }
          onImportBackup={() => {
            shareHub.closeScheduleMenu();
            onOpenBackupImport();
          }}
          onDismiss={shareHub.closeScheduleMenu}
        />
      )}

      {hub.importRequest && (
        <ImportSheet
          title={hub.importRequest.title}
          fileHint={hub.importRequest.fileHint}
          onScanQr={
            canReadQr()
              ? () => {
                  shareHub.closeImport();
                  shareHub.openScanner();
                }
              : undefined
          }
          onShowQr={
            canReceiveQuickShareOnPc()
              ? () => {
                  shareHub.closeImport();
                  shareHub.openQuickShareReceive();
                }
              : undefined
          }
          onPickFile={() => {
            const pick = hub.importRequest?.onPickFile;
            shareHub.closeImport();
            pick?.();
          }}
          onDismiss={shareHub.closeImport}
        />
      )}

      {target && (
        <ItemShareSheet
          target={target}
          timeFormat={settings.timeFormat}
          subjectName={targetSubjectName}
          slotCount={targetSlotCount}
          professorSubjects={targetProfessorSubjects}
          onShareQr={() => {
            shareHub.closeItemSheet();
            void buildTargetPayload(target)
              .then((payload) => {
                if (payload) shareHub.openQuickShareSend(payload);
              })
              .catch((err: unknown) => onShowToast(err instanceof Error ? err.message : 'No se pudo generar el QR.'));
          }}
          canScanToPc={canScanTransfer()}
          onSendToPcQr={() => {
            shareHub.closeItemSheet();
            void buildTargetPayload(target)
              .then((payload) => {
                if (payload) shareHub.openScannerForUpload(payload);
              })
              .catch((err: unknown) => onShowToast(err instanceof Error ? err.message : 'No se pudo preparar el envío.'));
          }}
          onSendToRoom={() => {
            shareHub.closeItemSheet();
            void buildRoomDraft(target)
              .then((draft) => {
                if (!draft) return;
                if (localRoom.session.phase === 'active') {
                  shareItem(draft, {});
                  onShowToast(`«${draft.title}» enviado a la Sala Local.`);
                } else {
                  setPendingShareDraft(draft);
                  setRoomScreenOpen(true);
                }
              })
              .catch((err: unknown) => onShowToast(err instanceof Error ? err.message : 'No se pudo enviar a la sala.'));
          }}
          onShareExternal={() => {
            shareHub.closeItemSheet();
            void sendExternal(target);
          }}
          onShareAsText={
            target.kind === 'event'
              ? () => {
                  shareHub.closeItemSheet();
                  const text = formatEventAsText(target.event, subjectNameOf(target.event.subjectId), settings.timeFormat);
                  void shareText({ title: target.event.title, text })
                    .then((outcome) => {
                      if (outcome === 'copied') onShowToast('Evento copiado al portapapeles.');
                    })
                    .catch(() => onShowToast('No se pudo compartir como texto.'));
                }
              : target.kind === 'professor'
              ? () => {
                  shareHub.closeItemSheet();
                  const names = professorSubjectNames(target.professor, subjects);
                  void import('../../professors/services/professorShareService')
                    .then(({ shareProfessorContact }) => shareProfessorContact(target.professor, names))
                    .then((outcome) => {
                      if (outcome === 'copied') onShowToast('Contacto copiado al portapapeles.');
                    })
                    .catch(() => onShowToast('No se pudo compartir el contacto.'));
                }
              : undefined
          }
          onShareVCard={
            target.kind === 'professor'
              ? () => {
                  shareHub.closeItemSheet();
                  const p = target.professor;
                  const vcard = buildProfessorVCard(p.name, p.phone, p.email, p.office, targetProfessorSubjects);
                  const fileName = `${shareFileBaseName(p.name, 'docente')}.vcf`;
                  void deliverSharedFile(vcard, fileName, 'text/x-vcard')
                    .then((res) => {
                      if (res.method === 'download') onShowToast(`Se descargó ${res.fileName}.`);
                    })
                    .catch(() => onShowToast('No se pudo generar la tarjeta de contacto.'));
                }
              : undefined
          }
          onExportDocument={
            target.kind === 'note' && target.onExportDocument
              ? () => {
                  shareHub.closeItemSheet();
                  target.onExportDocument?.();
                }
              : undefined
          }
          onDismiss={shareHub.closeItemSheet}
        />
      )}

      {hub.quickShareSend && (
        <Suspense fallback={null}>
          <QuickShareSendModal payload={hub.quickShareSend} onClose={shareHub.closeQuickShareSend} />
        </Suspense>
      )}

      {hub.quickShareReceiveOpen && (
        <Suspense fallback={null}>
          <QuickShareReceiveModal
            onClose={shareHub.closeQuickShareReceive}
            onReceived={(result) => {
              shareHub.closeQuickShareReceive();
              handleQuickShareReceived(result);
            }}
          />
        </Suspense>
      )}

      {hub.universalScannerOpen && (
        <Suspense fallback={null}>
          <UniversalQrScannerModal
            uploadPayload={hub.scannerUploadPayload}
            onClose={shareHub.closeScanner}
            onReceived={(result) => {
              shareHub.closeScanner();
              handleQuickShareReceived(result);
            }}
            onUploaded={(title) => {
              shareHub.closeScanner();
              onShowToast(`«${title}» enviado a tu computadora.`);
            }}
            onOpenUploadInvite={(invite) => {
              shareHub.closeScanner();
              shareHub.setPendingUploadInvite(invite);
            }}
            onOpenRoomInvite={(invite) => {
              shareHub.closeScanner();
              setPendingRoomInvite(invite);
              setRoomScreenOpen(true);
            }}
            onOpenTransferInvite={(invite) => {
              shareHub.closeScanner();
              shareHub.openFullTransfer('scan', invite);
            }}
          />
        </Suspense>
      )}

      {hub.pendingUploadInvite && (
        <Suspense fallback={null}>
          <QuickShareItemPickerModal
            invite={hub.pendingUploadInvite}
            buildSchedulePayload={buildSchedulePayload}
            buildTargetPayload={buildTargetPayload}
            onClose={() => shareHub.setPendingUploadInvite(null)}
            onUploaded={(title) => {
              shareHub.setPendingUploadInvite(null);
              onShowToast(`«${title}» enviado a tu computadora.`);
            }}
          />
        </Suspense>
      )}

      {hub.fullTransferOpen && (
        <Suspense fallback={null}>
          <TransferLauncher
            initialAction={hub.fullTransferOpen.action}
            initialInvite={hub.fullTransferOpen.initialInvite}
            onClose={shareHub.closeFullTransfer}
            onShowToast={onShowToast}
          />
        </Suspense>
      )}

      {hub.pendingDocumentSave && (
        <Suspense fallback={null}>
          <RoomDocumentSaveModal
            item={hub.pendingDocumentSave}
            onClose={() => shareHub.setPendingDocumentSave(null)}
            onSaved={({ subjectName, alreadyHad }) => {
              shareHub.setPendingDocumentSave(null);
              onNavigateTab('documents');
              onShowToast(
                alreadyHad
                  ? `Ya tenías este archivo en ${subjectName}.`
                  : `Archivo guardado en ${subjectName}.`
              );
            }}
          />
        </Suspense>
      )}

      {hub.pendingImport?.kind === 'note' && (
        <Suspense fallback={null}>
          <ImportNoteModal
            sharePackage={hub.pendingImport.sharePackage}
            onClose={() => shareHub.setPendingImport(null)}
            onImported={({ note, subjectName }) => {
              shareHub.setPendingImport(null);
              onNavigateTab('notes');
              onShowToast(`${note.title} se guardó en ${subjectName}.`);
            }}
          />
        </Suspense>
      )}
      {hub.pendingImport?.kind === 'contact' && (
        <Suspense fallback={null}>
          <ImportProfessorModal
            sharePackage={hub.pendingImport.sharePackage}
            onClose={() => shareHub.setPendingImport(null)}
            onImported={(result) => {
              shareHub.setPendingImport(null);
              onNavigateTab('professors');
              onShowToast(professorImportedMessage(result));
            }}
          />
        </Suspense>
      )}
      {hub.pendingImport?.kind === 'subject' && (
        <Suspense fallback={null}>
          <ImportSubjectModal
            sharePackage={hub.pendingImport.sharePackage}
            onClose={() => shareHub.setPendingImport(null)}
            onImported={({ subjectName, summary }) => {
              shareHub.setPendingImport(null);
              onNavigateTab('subjects');
              onShowToast(subjectImportedMessage(subjectName, summary));
            }}
          />
        </Suspense>
      )}
      {hub.pendingImport?.kind === 'schedule' && (
        <Suspense fallback={null}>
          <ImportScheduleModal
            sharePackage={hub.pendingImport.sharePackage}
            onClose={() => shareHub.setPendingImport(null)}
            onImported={({ summary, mode }) => {
              shareHub.setPendingImport(null);
              onNavigateTab('schedule');
              onShowToast(scheduleImportedMessage(summary, mode));
            }}
          />
        </Suspense>
      )}
      {hub.pendingImport?.kind === 'agenda_event' && (
        <Suspense fallback={null}>
          <ImportAgendaEventModal
            sharePackage={hub.pendingImport.sharePackage}
            onClose={() => shareHub.setPendingImport(null)}
            onImported={({ title }) => {
              shareHub.setPendingImport(null);
              onNavigateTab('agenda');
              onShowToast(`«${title}» se agregó a tu agenda.`);
            }}
          />
        </Suspense>
      )}
      {hub.pendingImport?.kind === 'link' && (
        <Suspense fallback={null}>
          <ImportLinkModal
            sharePackage={hub.pendingImport.sharePackage}
            onClose={() => shareHub.setPendingImport(null)}
            onImported={({ name, subjectName }) => {
              shareHub.setPendingImport(null);
              onNavigateTab('documents');
              onShowToast(`«${name}» se guardó en ${subjectName}.`);
            }}
          />
        </Suspense>
      )}
    </>
  );
};
