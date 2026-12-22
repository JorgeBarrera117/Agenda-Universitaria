import React, { lazy, Suspense } from 'react';
import { AppLockScreen } from '../../features/security/components/AppLockScreen';
import { McpApprovalHost } from '../../features/mcp/components/McpApprovalHost';
import { setRoomScreenOpen } from '../../features/localRoom/services/roomStore';
import { professorImportedMessage } from '../../features/professors/utils/importMessage';
import { scheduleImportedMessage, subjectImportedMessage } from '../../features/schedule/utils/importMessages';
import type { ChangelogEntry } from '../../shared/constants/changelog';
import type { UpdateInfo } from '../../shared/services/updateService';
import type { IncomingSharedFile } from '../../shared/hooks/useIncomingSharedFile';
import type { TabType } from '../../shared/components/Navbar';
import type { AppSettings } from '../../features/settings/types';

const BackupReminderModal = lazy(() =>
  import('../../shared/components/BackupReminderModal').then((m) => ({ default: m.BackupReminderModal }))
);
const PermissionsIntroModal = lazy(() =>
  import('../../features/settings/components/PermissionsIntroModal').then((m) => ({ default: m.PermissionsIntroModal }))
);
const WhatsNewModal = lazy(() =>
  import('../../shared/components/WhatsNewModal').then((m) => ({ default: m.WhatsNewModal }))
);
const UpdateModal = lazy(() =>
  import('../../shared/components/UpdateModal').then((m) => ({ default: m.UpdateModal }))
);
const ImportNoteModal = lazy(() =>
  import('../../features/notes/components/ImportNoteModal').then((m) => ({ default: m.ImportNoteModal }))
);
const ImportProfessorModal = lazy(() =>
  import('../../features/professors/components/ImportProfessorModal').then((m) => ({ default: m.ImportProfessorModal }))
);
const ImportSubjectModal = lazy(() =>
  import('../../features/subjects/components/ImportSubjectModal').then((m) => ({ default: m.ImportSubjectModal }))
);
const ImportScheduleModal = lazy(() =>
  import('../../features/schedule/components/ImportScheduleModal').then((m) => ({ default: m.ImportScheduleModal }))
);
const ImportAgendaEventModal = lazy(() =>
  import('../../features/share/components/ImportAgendaEventModal').then((m) => ({ default: m.ImportAgendaEventModal }))
);
const ImportLinkModal = lazy(() =>
  import('../../features/share/components/ImportLinkModal').then((m) => ({ default: m.ImportLinkModal }))
);
const ShareHubHost = lazy(() =>
  import('../../features/share/components/ShareHubHost').then((m) => ({ default: m.ShareHubHost }))
);
const LocalRoomScreen = lazy(() =>
  import('../../features/localRoom/components/LocalRoomScreen').then((m) => ({ default: m.LocalRoomScreen }))
);

interface AppGlobalModalsProps {
  showPermissionsIntro: boolean;
  onClosePermissionsIntro: () => void;
  whatsNew: ChangelogEntry[];
  onCloseWhatsNew: () => void;
  onOpenChangelog: () => void;
  pendingUpdate: UpdateInfo | null;
  onDownloadUpdate: () => void;
  onDismissUpdate: () => void;
  backupReminder: { daysWithoutBackup: number | null } | null;
  onBackupNow: () => void;
  onDismissBackupReminder: () => void;
  incoming: IncomingSharedFile | null;
  onClearIncoming: () => void;
  localRoomScreenOpen: boolean;
  settings: AppSettings;
  appLocked: boolean;
  onUnlock: () => void;
  onShowToast: (message: string) => void;
  onNavigateTab: (tab: TabType) => void;
  onOpenBackupImport: () => void;
  onOpenProfile: () => void;
}

/**
 * Capa de modales, asistentes de importación y pantallas globales (Sala Local, MCP, bloqueo).
 * Se cargan bajo demanda para mantener el arranque ligero.
 */
export const AppGlobalModals: React.FC<AppGlobalModalsProps> = ({
  showPermissionsIntro,
  onClosePermissionsIntro,
  whatsNew,
  onCloseWhatsNew,
  onOpenChangelog,
  pendingUpdate,
  onDownloadUpdate,
  onDismissUpdate,
  backupReminder,
  onBackupNow,
  onDismissBackupReminder,
  incoming,
  onClearIncoming,
  localRoomScreenOpen,
  settings,
  appLocked,
  onUnlock,
  onShowToast,
  onNavigateTab,
  onOpenBackupImport,
  onOpenProfile,
}) => (
  <>
    {showPermissionsIntro && !incoming && !appLocked && (
      <Suspense fallback={null}>
        <PermissionsIntroModal onClose={onClosePermissionsIntro} />
      </Suspense>
    )}

    {whatsNew.length > 0 && !incoming && !showPermissionsIntro && (
      <Suspense fallback={null}>
        <WhatsNewModal entries={whatsNew} onClose={onCloseWhatsNew} onOpenAll={onOpenChangelog} />
      </Suspense>
    )}

    {pendingUpdate && !incoming && whatsNew.length === 0 && !showPermissionsIntro && (
      <Suspense fallback={null}>
        <UpdateModal info={pendingUpdate} onDownload={onDownloadUpdate} onLater={onDismissUpdate} />
      </Suspense>
    )}

    {backupReminder && !incoming && whatsNew.length === 0 && !pendingUpdate && !showPermissionsIntro && (
      <Suspense fallback={null}>
        <BackupReminderModal
          daysWithoutBackup={backupReminder.daysWithoutBackup}
          onBackupNow={onBackupNow}
          onLater={onDismissBackupReminder}
        />
      </Suspense>
    )}

    {incoming?.kind === 'note' && (
      <Suspense fallback={null}>
        <ImportNoteModal
          key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.note.title}`}
          sharePackage={incoming.sharePackage}
          onClose={onClearIncoming}
          onImported={({ note, subjectName }) => {
            onClearIncoming();
            onNavigateTab('notes');
            onShowToast(`${note.title} se guardó en ${subjectName}.`);
          }}
        />
      </Suspense>
    )}

    {incoming?.kind === 'contact' && (
      <Suspense fallback={null}>
        <ImportProfessorModal
          key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.professor.name}`}
          sharePackage={incoming.sharePackage}
          onClose={onClearIncoming}
          onImported={(result) => {
            onClearIncoming();
            onNavigateTab('professors');
            onShowToast(professorImportedMessage(result));
          }}
        />
      </Suspense>
    )}

    {incoming?.kind === 'subject' && (
      <Suspense fallback={null}>
        <ImportSubjectModal
          key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.subject.name}`}
          sharePackage={incoming.sharePackage}
          onClose={onClearIncoming}
          onImported={({ subjectName, summary }) => {
            onClearIncoming();
            onNavigateTab('subjects');
            onShowToast(subjectImportedMessage(subjectName, summary));
          }}
        />
      </Suspense>
    )}

    {incoming?.kind === 'schedule' && (
      <Suspense fallback={null}>
        <ImportScheduleModal
          key={incoming.sharePackage.exportedAt}
          sharePackage={incoming.sharePackage}
          onClose={onClearIncoming}
          onImported={({ summary, mode }) => {
            onClearIncoming();
            onNavigateTab('schedule');
            onShowToast(scheduleImportedMessage(summary, mode));
          }}
        />
      </Suspense>
    )}

    {incoming?.kind === 'agenda_event' && (
      <Suspense fallback={null}>
        <ImportAgendaEventModal
          key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.payload.title}`}
          sharePackage={incoming.sharePackage}
          onClose={onClearIncoming}
          onImported={({ title }) => {
            onClearIncoming();
            onNavigateTab('agenda');
            onShowToast(`«${title}» se agregó a tu agenda.`);
          }}
        />
      </Suspense>
    )}

    {incoming?.kind === 'link' && (
      <Suspense fallback={null}>
        <ImportLinkModal
          key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.url}`}
          sharePackage={incoming.sharePackage}
          onClose={onClearIncoming}
          onImported={({ name, subjectName }) => {
            onClearIncoming();
            onNavigateTab('documents');
            onShowToast(`«${name}» se guardó en ${subjectName}.`);
          }}
        />
      </Suspense>
    )}

    <Suspense fallback={null}>
      <ShareHubHost
        onShowToast={onShowToast}
        onNavigateTab={onNavigateTab}
        onOpenBackupImport={onOpenBackupImport}
      />
    </Suspense>

    {localRoomScreenOpen && (
      <Suspense fallback={null}>
        <LocalRoomScreen
          studentName={settings.studentName}
          studentPhoto={settings.studentAvatarUrl}
          onShowToast={onShowToast}
          onOpenProfile={() => {
            setRoomScreenOpen(false);
            onOpenProfile();
          }}
        />
      </Suspense>
    )}

    {window.electronAPI?.onMcpRequest && <McpApprovalHost />}

    {appLocked && <AppLockScreen onUnlock={onUnlock} />}
  </>
);
