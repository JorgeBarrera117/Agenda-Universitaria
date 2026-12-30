/**
 * ==============================================================================
 * Agenda Universitaria PWA
 * ==============================================================================
 * App desarrollada por Jorge I. Barrera V.
 * Eslogan: "POR Y PARA LOS ESTUDIANTES"
 * ==============================================================================
 */
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, lazy, memo, Suspense } from 'react';
import { setVisibleTab } from './shared/navigation/activeTabStore';
import { StudyTimerHost } from './features/study/components/StudyTimerHost';
import { STUDY_OPEN_EVENT, useStudyTimer } from './features/study/state/studyTimerStore';
import { Navbar, type TabType } from './shared/components/Navbar';
import { BottomNav } from './shared/components/BottomNav';
import { ContextualToast, type ToastAction } from './shared/components/ContextualToast';
import { AppWallpaper } from './shared/components/AppWallpaper';
import { TopScrollShield } from './shared/components/TopScrollShield';
import { CONTENT_MAX_WIDTH_CLASS } from './shared/styles/surfaces';
import { SeasonalEffects } from './shared/seasons/SeasonalEffects';
import { BackgroundSyncManager } from './shared/components/BackgroundSyncManager';
import { ViewSkeleton } from './shared/components/ViewSkeleton';
import { ScheduleView as ScheduleViewComponent } from './features/schedule/components/ScheduleView';
import { useAppSettings } from './features/settings/hooks/useAppSettings';
import { useAppLock } from './features/security/hooks/useAppLock';
import { useBackButton, BACK_PRIORITY } from './shared/hooks/useBackButton';
import { useSwipeNavigation } from './shared/hooks/useSwipeNavigation';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { syncCampusNow, useCampusAutoSync } from './features/campus/hooks/useCampusAutoSync';
import { useCampusInbox } from './features/campus/hooks/useCampusInbox';
import { useYearlyRollover } from './features/agenda/hooks/useYearlyRollover';
import { campusEventIdOfUid } from './features/campus/services/campusBackgroundWatch';
import { CampusSync } from './shared/plugins/campusSync';
import { useTabCounts } from './shared/hooks/useTabCounts';
import { backButtonManager } from './shared/services/backButtonManager';
import { useEscapeBack } from './shared/hooks/useEscapeBack';
import { useLocalRoom } from './features/localRoom/hooks/useLocalRoom';
import { useIncomingSharedFile } from './shared/hooks/useIncomingSharedFile';
import { useWidgetOpen } from './shared/hooks/useWidgetOpen';
import { DETAIL_TAB, type DetailRequest, type DetailReturn, type DetailTarget } from './shared/navigation/detailNavigation';
import { AlertCenterView } from './features/alerts/components/AlertCenterView';
import type { AlertTarget } from './features/alerts/utils/alertCenter';
import { DaySummarySheet } from './features/alerts/components/DaySummarySheet';
import { toDateKey } from './shared/utils/calendarDates';
import { DAY_SUMMARY_LINK } from './shared/services/notificationTexts';
import {
  NAV_TAB_OF,
  SECTION_ORDER,
  loadLastSections,
  NAV_TAB_SECTIONS,
  saveLastSections,
  visibleSections,
  type LastSections,
  type NavTabId,
} from './shared/navigation/sections';
import { SectionSwitcher } from './shared/components/SectionSwitcher';
import { buildSectionTabs, SectionTabsContext } from './shared/components/sectionTabs';
import type { SettingsCategory } from './features/settings/components/SettingsView';
import type { AgendaFocusRequest } from './features/agenda/components/AgendaView';
import type { NotesIntent, NotesRequest } from './features/notes/types/notesRequest';
import { readOpenNote } from './features/notes/utils/openNoteMemory';
import { startMcpBridge } from './features/mcp/services/mcpBridgeService';
import { registerMcpUi, type McpSection } from './features/mcp/state/mcpUiBridge';
import { useAppThemeEffects } from './app/hooks/useAppThemeEffects';
import { useAppStartupPrompts } from './app/hooks/useAppStartupPrompts';
import { useAppShortcuts } from './app/hooks/useAppShortcuts';
import { AppGlobalModals } from './app/components/AppGlobalModals';
import type { SearchTarget } from './features/search/components/GlobalSearchDialog';

const TAB_ORDER = SECTION_ORDER;

/** Apartados con los nombres que usan los asistentes de IA (MCP, navegar_apartado). */
const MCP_SECTION_TAB: Record<Exclude<McpSection, 'ajustes'>, TabType> = {
  horario: 'schedule',
  agenda: 'agenda',
  materias: 'subjects',
  docentes: 'professors',
  biblioteca: 'notes',
  archivos: 'documents',
  estudio: 'study',
};
const TAB_MCP_SECTION: Record<TabType, McpSection> = {
  schedule: 'horario',
  agenda: 'agenda',
  campus: 'agenda',
  subjects: 'materias',
  professors: 'docentes',
  notes: 'biblioteca',
  documents: 'archivos',
  study: 'estudio',
};

const loadAgendaView = () => import('./features/agenda/components/AgendaView');
const loadCampusView = () => import('./features/campus/components/CampusView');
const loadSubjectsView = () => import('./features/subjects/components/SubjectsView');
const loadProfessorsView = () => import('./features/professors/components/ProfessorsView');
const loadNotesView = () => import('./features/notes/components/NotesView');
const loadDocumentsView = () => import('./features/documents/components/DocumentsView');
const loadStudyView = () => import('./features/study/components/StudyView');
const loadGlobalSearch = () => import('./features/search/components/GlobalSearchDialog');
const loadSettingsView = () => import('./features/settings/components/SettingsView');

let openNoteResumeChecked = false;

const ScheduleView = memo(ScheduleViewComponent);
const AgendaView = lazy(() => loadAgendaView().then((m) => ({ default: memo(m.AgendaView) })));
const CampusView = lazy(() => loadCampusView().then((m) => ({ default: memo(m.CampusView) })));
const SubjectsView = lazy(() => loadSubjectsView().then((m) => ({ default: memo(m.SubjectsView) })));
const ProfessorsView = lazy(() => loadProfessorsView().then((m) => ({ default: memo(m.ProfessorsView) })));
const NotesView = lazy(() => loadNotesView().then((m) => ({ default: memo(m.NotesView) })));
const DocumentsView = lazy(() => loadDocumentsView().then((m) => ({ default: memo(m.DocumentsView) })));
const StudyView = lazy(() => loadStudyView().then((m) => ({ default: memo(m.StudyView) })));
const GlobalSearchDialog = lazy(() => loadGlobalSearch().then((m) => ({ default: m.GlobalSearchDialog })));
const SettingsView = lazy(() => loadSettingsView().then((m) => ({ default: m.SettingsView })));

const SECONDARY_VIEW_LOADERS = [
  loadAgendaView,
  loadCampusView,
  loadSubjectsView,
  loadProfessorsView,
  loadNotesView,
  loadDocumentsView,
  loadStudyView,
  loadSettingsView,
  loadGlobalSearch,
];

function preloadSecondaryViews(): void {
  for (const load of SECONDARY_VIEW_LOADERS) {
    load().catch(() => undefined);
  }
}

function preloadSecondaryViewsWhenIdle(): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(preloadSecondaryViews, { timeout: 800 });
    return () => window.cancelIdleCallback(handle);
  }
  const timer = setTimeout(preloadSecondaryViews, 300);
  return () => clearTimeout(timer);
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabType>('schedule');
  const [tabDirection, setTabDirection] = useState<'right' | 'left'>('right');
  const [toast, setToast] = useState<{ message: string; action?: ToastAction } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  /** Día del resumen abierto («Resumen de hoy» de la campana o su notificación); null, cerrado. */
  const [daySummaryKey, setDaySummaryKey] = useState<string | null>(null);
  const isScreenOpen = isSettingsOpen || isAlertsOpen;
  const [notesRequest, setNotesRequest] = useState<NotesRequest | null>(null);
  const [documentRequest, setDocumentRequest] = useState<{ id: string; nonce: number } | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [settingsInitialView, setSettingsInitialView] = useState<SettingsCategory | undefined>(undefined);
  const [editorTabs, setEditorTabs] = useState<ReadonlySet<TabType>>(() => new Set<TabType>());

  const handleEditorActiveChange = useCallback((tab: TabType, isActive: boolean) => {
    setEditorTabs((prev) => {
      if (prev.has(tab) === isActive) return prev;
      const next = new Set(prev);
      if (isActive) next.add(tab);
      else next.delete(tab);
      return next;
    });
  }, []);

  const handleScheduleEditorChange = useCallback((a: boolean) => handleEditorActiveChange('schedule', a), [handleEditorActiveChange]);
  const handleSubjectsEditorChange = useCallback((a: boolean) => handleEditorActiveChange('subjects', a), [handleEditorActiveChange]);
  const handleProfessorsEditorChange = useCallback((a: boolean) => handleEditorActiveChange('professors', a), [handleEditorActiveChange]);
  const handleDocumentsEditorChange = useCallback((a: boolean) => handleEditorActiveChange('documents', a), [handleEditorActiveChange]);
  const handleAgendaEditorChange = useCallback((a: boolean) => handleEditorActiveChange('agenda', a), [handleEditorActiveChange]);
  const handleNotesEditorChange = useCallback((a: boolean) => handleEditorActiveChange('notes', a), [handleEditorActiveChange]);

  const isAnyEditorActive = editorTabs.has(activeTab);

  const [mountedTabs, setMountedTabs] = useState<ReadonlySet<TabType>>(() => new Set<TabType>(['schedule']));
  if (!mountedTabs.has(activeTab)) {
    setMountedTabs(new Set(mountedTabs).add(activeTab));
  }

  const { subjectCount, professorsCount, notesCount, documentsCount, agendaDueCount } = useTabCounts();
  const { hasCampus, unread: campusUnread } = useCampusInbox();
  const { settings } = useAppSettings();
  const localRoom = useLocalRoom();
  const appLock = useAppLock();

  useEffect(() => preloadSecondaryViewsWhenIdle(), []);

  const appLockedRef = useRef(appLock.locked);
  useEffect(() => {
    appLockedRef.current = appLock.locked;
  }, [appLock.locked]);
  useEffect(() => startMcpBridge(() => appLockedRef.current), []);

  useAppThemeEffects(settings);

  const showToast = useCallback((message: string, action?: ToastAction) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, action });
    // Con «Deshacer», el tiempo de leer y alcanzar el botón
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, action ? 7000 : 3500);
  }, []);

  useEffect(() => {
    if (navigator.storage?.persist) {
      navigator.storage.persist().then((isPersisted) => {
        if (isPersisted) console.log('Almacenamiento persistente concedido por el navegador.');
      });
    }
    backButtonManager.init({
      onExitPrompt: () => showToast('Presiona de nuevo para salir de la aplicación'),
    });
  }, [showToast]);

  useBackButton(() => {
    if (activeTab !== 'schedule') {
      setTabDirection('left');
      setActiveTab('schedule');
      return true;
    }
    return false;
  }, BACK_PRIORITY.TAB, activeTab !== 'schedule' && !isScreenOpen);
  useEscapeBack();

  const { incoming, clearIncoming } = useIncomingSharedFile(showToast);

  const openSettingsCategory = useCallback(
    (category: SettingsCategory) => {
      setSettingsInitialView(category);
      setIsSettingsOpen(true);
    },
    [setIsSettingsOpen]
  );

  const startupPrompts = useAppStartupPrompts({ settings, showToast, openSettingsCategory });

  const lastSectionsRef = useRef<LastSections | null>(null);
  const rememberSection = useCallback((section: TabType) => {
    const last = (lastSectionsRef.current ??= loadLastSections());
    const navTab = NAV_TAB_OF[section];
    if (last[navTab] === section) return;
    lastSectionsRef.current = { ...last, [navTab]: section };
    saveLastSections(lastSectionsRef.current);
  }, []);

  const handleTabChange = useCallback(
    (tab: TabType) => {
      rememberSection(tab);
      setActiveTab((prevTab) => {
        const prevIndex = TAB_ORDER.indexOf(prevTab);
        const nextIndex = TAB_ORDER.indexOf(tab);
        setTabDirection(nextIndex >= prevIndex ? 'right' : 'left');
        return tab;
      });
      setIsSettingsOpen(false);
    },
    [setIsSettingsOpen, setActiveTab, rememberSection]
  );

  const sectionCounts = useMemo(
    () => ({ campus: campusUnread || undefined, subjects: subjectCount, professors: professorsCount, notes: notesCount, documents: documentsCount }),
    [campusUnread, subjectCount, professorsCount, notesCount, documentsCount]
  );
  const sectionTabsData = useMemo(
    () => (isAnyEditorActive ? null : buildSectionTabs(activeTab, sectionCounts, hasCampus)),
    [isAnyEditorActive, activeTab, sectionCounts, hasCampus]
  );
  const sectionTabs = useMemo(
    () => (sectionTabsData ? { ...sectionTabsData, onChange: handleTabChange } : null),
    [sectionTabsData, handleTabChange]
  );

  const mcpUiStateRef = useRef<{
    activeTab: TabType;
    isSettingsOpen: boolean;
    isAnyEditorActive: boolean;
    handleTabChange: (tab: TabType) => void;
    openNote: ((noteId: string) => void) | null;
  }>({ activeTab, isSettingsOpen, isAnyEditorActive, handleTabChange, openNote: null });
  useEffect(
    () =>
      registerMcpUi({
        navigate: (section) => {
          const current = mcpUiStateRef.current;
          if (current.isAnyEditorActive) throw new Error('Hay un apunte o un formulario abierto en Agenda Universitaria. Pide al estudiante que lo cierre y vuelve a intentarlo.');
          if (section === 'ajustes') {
            setSettingsInitialView(undefined);
            setIsSettingsOpen(true);
            return;
          }
          current.handleTabChange(MCP_SECTION_TAB[section]);
        },
        openNote: (noteId) => {
          const current = mcpUiStateRef.current;
          if (current.isAnyEditorActive) throw new Error('Hay un apunte o un formulario abierto en Agenda Universitaria. Pide al estudiante que lo cierre y vuelve a intentarlo.');
          if (!current.openNote) throw new Error('La interfaz de Agenda Universitaria aún no está lista. Inténtalo de nuevo en unos segundos.');
          current.openNote(noteId);
        },
        current: () => {
          const current = mcpUiStateRef.current;
          return { apartado: current.isSettingsOpen ? 'ajustes' : TAB_MCP_SECTION[current.activeTab], editorAbierto: current.isAnyEditorActive };
        },
      }),
    [setIsSettingsOpen]
  );

  const handleNavTabChange = useCallback(
    (navTab: NavTabId) => {
      const last = (lastSectionsRef.current ??= loadLastSections());
      const section = last[navTab];
      handleTabChange(visibleSections(navTab, hasCampus).includes(section) ? section : NAV_TAB_SECTIONS[navTab][0]);
    },
    [handleTabChange, hasCampus]
  );

  const [detailRequest, setDetailRequest] = useState<DetailRequest | null>(null);
  const detailNonceRef = useRef(0);
  const openDetail = useCallback(
    (target: DetailTarget, returnTo?: DetailReturn) => {
      detailNonceRef.current += 1;
      setDetailRequest({ ...target, nonce: detailNonceRef.current, returnTo });
      handleTabChange(DETAIL_TAB[target.kind]);
    },
    [setDetailRequest, handleTabChange]
  );
  const returnFromDetail = useCallback(
    (to: DetailReturn) => {
      if (to.alerts) {
        handleTabChange(to.tab);
        setIsAlertsOpen(true);
      } else if (to.request) openDetail({ kind: to.request.kind, id: to.request.id }, to.request.returnTo);
      else handleTabChange(to.tab);
    },
    [setIsAlertsOpen, openDetail, handleTabChange]
  );
  const openSubjectDetail = useCallback((id: string, from?: DetailReturn) => openDetail({ kind: 'subject', id }, from), [openDetail]);
  const openProfessorDetail = useCallback((id: string, from?: DetailReturn) => openDetail({ kind: 'professor', id }, from), [openDetail]);
  const openSubjectDetailFromSchedule = useCallback((id: string) => openDetail({ kind: 'subject', id }, { tab: 'schedule' }), [openDetail]);

  const [agendaFocus, setAgendaFocus] = useState<AgendaFocusRequest | null>(null);

  // Ajustes y Avisos desmontan los apartados. Se olvidan los pedidos ya atendidos: si no, al cerrarlos la
  // ficha que se abrió desde un aviso volvería a abrirse sola
  const [wasScreenOpen, setWasScreenOpen] = useState(isScreenOpen);
  if (isScreenOpen !== wasScreenOpen) {
    setWasScreenOpen(isScreenOpen);
    if (isScreenOpen) {
      setAgendaFocus(null);
      setDetailRequest(null);
      setNotesRequest(null);
      setDocumentRequest(null);
    }
  }

  const openAgendaDay = useCallback(
    (day: string) => {
      setAgendaFocus((prev) => ({ day, nonce: (prev?.nonce ?? 0) + 1 }));
      handleTabChange('agenda');
    },
    [setAgendaFocus, handleTabChange]
  );
  const openAgenda = useCallback(() => handleTabChange('agenda'), [handleTabChange]);
  const agendaBackRef = useRef<'schedule' | 'alerts' | 'campus' | DetailReturn>('schedule');
  const openAgendaEventFromSchedule = useCallback(
    (eventId: string) => {
      agendaBackRef.current = 'schedule';
      setAgendaFocus((prev) => ({ eventId, backToSchedule: true, nonce: (prev?.nonce ?? 0) + 1 }));
      handleTabChange('agenda');
    },
    [setAgendaFocus, handleTabChange]
  );
  const backToSchedule = useCallback(() => {
    if (agendaBackRef.current === 'alerts') {
      agendaBackRef.current = 'schedule';
      setIsAlertsOpen(true);
    } else if (agendaBackRef.current === 'campus') {
      agendaBackRef.current = 'schedule';
      handleTabChange('campus');
    } else if (typeof agendaBackRef.current === 'object') {
      // Se abrió desde la ficha de una materia: se vuelve a ella
      const from = agendaBackRef.current;
      agendaBackRef.current = 'schedule';
      returnFromDetail(from);
    } else handleTabChange('schedule');
  }, [setIsAlertsOpen, returnFromDetail, handleTabChange]);
  const openAgendaEventFromSubject = useCallback(
    (eventId: string, from?: DetailReturn) => {
      agendaBackRef.current = from ?? { tab: 'subjects' };
      setAgendaFocus((prev) => ({ eventId, backToSchedule: true, nonce: (prev?.nonce ?? 0) + 1 }));
      handleTabChange('agenda');
    },
    [setAgendaFocus, handleTabChange]
  );
  const openAgendaEventFromCampus = useCallback(
    (eventId: string) => {
      agendaBackRef.current = 'campus';
      setAgendaFocus((prev) => ({ eventId, backToSchedule: true, nonce: (prev?.nonce ?? 0) + 1 }));
      handleTabChange('agenda');
    },
    [setAgendaFocus, handleTabChange]
  );
  const openAgendaEvent = useCallback(
    (eventId: string) => {
      setIsSettingsOpen(false);
      setAgendaFocus((prev) => ({ eventId, nonce: (prev?.nonce ?? 0) + 1 }));
      handleTabChange('agenda');
    },
    [setAgendaFocus, setIsSettingsOpen, handleTabChange]
  );
  const openAgendaEventFromNotification = useCallback(
    (eventId: string) => {
      if (eventId === DAY_SUMMARY_LINK) {
        setDaySummaryKey(toDateKey(new Date()));
        return;
      }
      setIsSettingsOpen(false);
      setIsAlertsOpen(false);
      agendaBackRef.current = 'alerts';
      setAgendaFocus((prev) => ({ eventId, backToSchedule: true, nonce: (prev?.nonce ?? 0) + 1 }));
      handleTabChange('agenda');
    },
    [setAgendaFocus, setIsSettingsOpen, setIsAlertsOpen, handleTabChange]
  );

  useEffect(() => {
    const desktop = window.electronAPI?.onOpenAgendaEvent?.(openAgendaEventFromNotification);
    let removeNative: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      void LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const eventId: unknown = action.notification.extra?.eventId;
        if (typeof eventId === 'string' && eventId) openAgendaEventFromNotification(eventId);
      }).then((handle) => {
        removeNative = () => void handle.remove();
      });
    }
    return () => {
      desktop?.();
      removeNative?.();
    };
  }, [openAgendaEventFromNotification]);

  useCampusAutoSync({ onToast: showToast });
  useYearlyRollover();

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;
    let remove: (() => void) | undefined;
    let isActive = true;
    void CampusSync.addListener('campusNotificationTap', ({ uid }) => {
      void (async () => {
        await syncCampusNow(true).catch(() => null);
        const eventId = uid ? await campusEventIdOfUid(uid) : undefined;
        if (eventId) openAgendaEvent(eventId);
        else openAgenda();
      })();
    }).then((handle) => {
      if (isActive) remove = () => void handle.remove();
      else void handle.remove();
    });
    return () => {
      isActive = false;
      remove?.();
    };
  }, [openAgendaEvent, openAgenda]);

  const studyTimerState = useStudyTimer();
  const studyActive = studyTimerState.running || studyTimerState.focusStartedAt !== null;
  useEffect(() => {
    const openStudy = () => handleTabChange('study');
    window.addEventListener(STUDY_OPEN_EVENT, openStudy);
    return () => window.removeEventListener(STUDY_OPEN_EVENT, openStudy);
  }, [handleTabChange]);
  const openSubjectDetailFromAgenda = useCallback((id: string) => openDetail({ kind: 'subject', id }, { tab: 'agenda' }), [openDetail]);

  const handleNavigateToNotesFromSchedule = useCallback(
    (subjectId?: string, intent: NotesIntent = 'browse', noteId?: string, returnTo?: DetailReturn) => {
      rememberSection('notes');
      setNotesRequest((prev) => ({ subjectId, intent, noteId, returnTo, nonce: (prev?.nonce ?? 0) + 1 }));
      setActiveTab((prevTab) => {
        const prevIndex = TAB_ORDER.indexOf(prevTab);
        const nextIndex = TAB_ORDER.indexOf('notes');
        setTabDirection(nextIndex >= prevIndex ? 'right' : 'left');
        return 'notes';
      });
      setIsSettingsOpen(false);
    },
    [setNotesRequest, setIsSettingsOpen, setActiveTab, rememberSection]
  );

  const notesFromSchedule = useCallback(
    (subjectId?: string, intent: NotesIntent = 'browse', noteId?: string) =>
      handleNavigateToNotesFromSchedule(subjectId, intent, noteId, intent === 'compose' ? { tab: 'schedule' } : undefined),
    [handleNavigateToNotesFromSchedule]
  );

  useWidgetOpen((section, id) => {
    setIsSettingsOpen(false);
    if (section === 'agenda' && id) openAgendaEvent(id);
    else if (section === 'notes' && id) handleNavigateToNotesFromSchedule(undefined, 'resume', id);
    else handleTabChange(section);
  });

  useEffect(() => {
    mcpUiStateRef.current = {
      activeTab,
      isSettingsOpen,
      isAnyEditorActive,
      handleTabChange,
      openNote: (noteId) => {
        setIsSettingsOpen(false);
        handleNavigateToNotesFromSchedule(undefined, 'resume', noteId);
      },
    };
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (openNoteResumeChecked) return;
      openNoteResumeChecked = true;
      const noteId = readOpenNote();
      if (noteId) handleNavigateToNotesFromSchedule(undefined, 'resume', noteId);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [handleNavigateToNotesFromSchedule]);

  const settingsBackToAlertsRef = useRef(false);
  const openSettings = useCallback(() => {
    settingsBackToAlertsRef.current = false;
    setIsAlertsOpen(false);
    setIsSettingsOpen(true);
  }, [setIsAlertsOpen, setIsSettingsOpen]);
  const openProfileSettings = useCallback(() => openSettingsCategory('profile'), [openSettingsCategory]);
  const openBackupSettings = useCallback(() => openSettingsCategory('backup'), [openSettingsCategory]);
  const openNotificationSettings = useCallback(() => {
    settingsBackToAlertsRef.current = true;
    setIsAlertsOpen(false);
    openSettingsCategory('notifications');
  }, [setIsAlertsOpen, openSettingsCategory]);
  // «Conectar con el enlace» abre Campus virtual ya puesto en el enlace
  const [campusStartsWithLink, setCampusStartsWithLink] = useState(false);
  const openCampusSettings = useCallback(() => {
    settingsBackToAlertsRef.current = false;
    setCampusStartsWithLink(false);
    openSettingsCategory('campus');
  }, [openSettingsCategory]);
  const openCampusLink = useCallback(() => {
    settingsBackToAlertsRef.current = isAlertsOpen;
    setIsAlertsOpen(false);
    setCampusStartsWithLink(true);
    openSettingsCategory('campus');
  }, [isAlertsOpen, setIsAlertsOpen, openSettingsCategory]);
  const openAlertsScreen = useCallback(() => setIsAlertsOpen(true), [setIsAlertsOpen]);
  const closeAlertsScreen = useCallback(() => setIsAlertsOpen(false), [setIsAlertsOpen]);
  const openAlertTarget = useCallback(
    (target: AlertTarget) => {
      // El resumen se abre encima, sin salir de donde se está
      if (target.kind === 'summary') {
        setDaySummaryKey(target.dateKey);
        return;
      }
      if (target.kind === 'campusLink') {
        openCampusLink();
        return;
      }
      setIsAlertsOpen(false);
      if (target.kind === 'event') openAgendaEvent(target.id);
      else if (target.kind === 'subject') openSubjectDetailFromSchedule(target.id);
      else handleTabChange(target.kind);
    },
    [setIsAlertsOpen, openAgendaEvent, openSubjectDetailFromSchedule, handleTabChange, openCampusLink]
  );
  const openAlertTargetFromScreen = useCallback(
    (target: AlertTarget) => {
      // El resumen se abre encima, sin salir de donde se está
      if (target.kind === 'summary') {
        setDaySummaryKey(target.dateKey);
        return;
      }
      if (target.kind === 'campusLink') {
        openCampusLink();
        return;
      }
      setIsAlertsOpen(false);
      if (target.kind === 'event') {
        agendaBackRef.current = 'alerts';
        setAgendaFocus((prev) => ({ eventId: target.id, backToSchedule: true, nonce: (prev?.nonce ?? 0) + 1 }));
        handleTabChange('agenda');
      } else if (target.kind === 'subject') openDetail({ kind: 'subject', id: target.id }, { tab: 'schedule', alerts: true });
      else handleTabChange(target.kind);
    },
    [setAgendaFocus, setIsAlertsOpen, openDetail, handleTabChange, openCampusLink]
  );

  const openTargetFromSummary = useCallback(
    (target: AlertTarget) => {
      setDaySummaryKey(null);
      if (isAlertsOpen) openAlertTargetFromScreen(target);
      else openAlertTarget(target);
    },
    [isAlertsOpen, openAlertTarget, openAlertTargetFromScreen]
  );

  const openSearch = useCallback(() => setIsSearchOpen(true), [setIsSearchOpen]);
  const closeSearch = useCallback(() => setIsSearchOpen(false), [setIsSearchOpen]);
  const openSearchTarget = useCallback(
    (target: SearchTarget) => {
      setIsAlertsOpen(false);
      switch (target.kind) {
        case 'subject':
        case 'professor':
          openDetail({ kind: target.kind, id: target.id });
          break;
        case 'event':
          openAgendaEvent(target.id);
          break;
        case 'note':
          handleNavigateToNotesFromSchedule(undefined, 'resume', target.id);
          break;
        case 'document':
          setDocumentRequest((prev) => ({ id: target.id, nonce: (prev?.nonce ?? 0) + 1 }));
          handleTabChange('documents');
          break;
        case 'create':
          setAgendaFocus((prev) => ({ create: { title: target.title }, nonce: (prev?.nonce ?? 0) + 1 }));
          handleTabChange('agenda');
          break;
        case 'section':
          handleTabChange(target.section);
          break;
        case 'settings':
          if (target.view) openSettingsCategory(target.view);
          else openSettings();
          break;
      }
    },
    [setIsAlertsOpen, setDocumentRequest, setAgendaFocus, openDetail, openAgendaEvent, handleNavigateToNotesFromSchedule, handleTabChange, openSettingsCategory, openSettings]
  );

  useAppShortcuts({
    locked: appLock.locked,
    // Con algo a medio escribir no se cambia de pantalla: primero se guarda o se cierra
    blockedReason: () => {
      if (isSettingsOpen) return 'Cierra Ajustes para buscar o cambiar de apartado.';
      const editor = [...document.querySelectorAll<HTMLElement>('main form, main [contenteditable="true"]')].some((el) => el.offsetParent !== null);
      return isAnyEditorActive && editor ? 'Guarda o cierra lo que estás escribiendo para cambiar de pantalla.' : null;
    },
    onSearch: openSearch,
    onNavTab: (tab) => {
      setIsAlertsOpen(false);
      handleNavTabChange(tab);
    },
    onBlocked: showToast,
  });

  useLayoutEffect(() => setVisibleTab(activeTab), [activeTab]);

  const tabEnterClass = tabDirection === 'right' ? 'block m3-tab-enter-right' : 'block m3-tab-enter-left';
  const swipeOrder = useMemo(() => TAB_ORDER.filter((tab) => tab !== 'campus' || hasCampus), [hasCampus]);
  const swipeContainerRef = useSwipeNavigation({
    activeTab,
    tabOrder: swipeOrder,
    onTabChange: handleTabChange,
    enabled: !isAnyEditorActive && !isScreenOpen,
  });

  return (
    <div
      className={`relative min-h-screen bg-[var(--color-md-surface)] text-[var(--color-md-on-surface)] flex flex-col selection:bg-[var(--color-md-primary-container)] selection:text-[var(--color-md-on-primary-container)] transition-colors duration-200 ${
        isAnyEditorActive && activeTab === 'notes'
          ? 'pb-0'
          : isAnyEditorActive || isScreenOpen
            ? 'pb-4'
            : 'pb-22 md:pb-10'
      }`}
    >
      <AppWallpaper />
      <SeasonalEffects hidden={isAnyEditorActive} />
      <TopScrollShield />
      <BackgroundSyncManager />

      {!isAnyEditorActive && !isScreenOpen && (
        <Navbar
          activeTab={activeTab}
          onNavTabChange={handleNavTabChange}
          onOpenSettings={openSettings}
          onOpenSearch={openSearch}
          onOpenProfile={openProfileSettings}
          studentName={settings.studentName}
          studentAvatarUrl={settings.studentAvatarUrl}
          avatarAccessory={settings.avatarAccessory}
          avatarBackdrop={settings.avatarBackdrop}
          studentStatusMode={settings.studentStatusMode}
          studentCustomStatus={settings.studentCustomStatus}
          agendaDueCount={agendaDueCount}
          studyActive={studyActive}
          onOpenAlertsScreen={openAlertsScreen}
          onOpenAlertTarget={openAlertTarget}
          onOpenNotificationSettings={openNotificationSettings}
        />
      )}

      <StudyTimerHost />
      {isSearchOpen && (
        <Suspense fallback={null}>
          <GlobalSearchDialog onClose={closeSearch} onOpenTarget={openSearchTarget} />
        </Suspense>
      )}
      <DaySummarySheet dateKey={daySummaryKey} onClose={() => setDaySummaryKey(null)} onOpenTarget={openTargetFromSummary} />

      <AppGlobalModals
        showPermissionsIntro={startupPrompts.showPermissionsIntro}
        onClosePermissionsIntro={startupPrompts.closePermissionsIntro}
        whatsNew={startupPrompts.whatsNew}
        onCloseWhatsNew={startupPrompts.closeWhatsNew}
        onOpenChangelog={startupPrompts.openChangelogFromWhatsNew}
        pendingUpdate={startupPrompts.pendingUpdate}
        onDownloadUpdate={startupPrompts.downloadPendingUpdate}
        onDismissUpdate={startupPrompts.closeUpdateForToday}
        backupReminder={startupPrompts.backupReminder}
        onBackupNow={startupPrompts.openBackupFromReminder}
        onDismissBackupReminder={startupPrompts.closeBackupReminder}
        incoming={incoming}
        onClearIncoming={clearIncoming}
        localRoomScreenOpen={localRoom.screenOpen}
        settings={settings}
        appLocked={appLock.locked}
        onUnlock={appLock.unlock}
        onShowToast={showToast}
        onNavigateTab={handleTabChange}
        onOpenBackupImport={openBackupSettings}
        onOpenProfile={openProfileSettings}
      />

      <ContextualToast
        message={toast?.message ?? null}
        action={toast?.action}
        bottomOffset={isAnyEditorActive || isScreenOpen ? 'compact' : 'nav'}
        onClose={() => setToast(null)}
      />

      <main
        ref={swipeContainerRef}
        style={
          isAnyEditorActive && activeTab === 'notes'
            ? undefined
            : {
                paddingLeft: 'max(1rem, env(safe-area-inset-left, 0px))',
                paddingRight: 'max(1rem, env(safe-area-inset-right, 0px))',
              }
        }
        className={`app-main relative z-10 flex-1 flex flex-col w-full mx-auto overflow-x-clip touch-pan-y ${
          isAnyEditorActive && activeTab === 'notes'
            ? 'p-0'
            : isAnyEditorActive || isScreenOpen
              ? 'px-3 sm:px-6 lg:px-8 2xl:px-10 pt-1 sm:pt-3 lg:pt-0'
              : 'px-3 sm:px-6 lg:px-8 2xl:px-10 pt-3 sm:pt-5 pb-36 sm:pb-32 md:pb-8'
        }`}
      >
        {isSettingsOpen ? (
          <div className="m3-view-enter flex-1">
            <Suspense fallback={<ViewSkeleton />}>
              <SettingsView
                initialSubView={settingsInitialView}
                campusStartsWithLink={campusStartsWithLink}
                onBack={() => {
                  setIsSettingsOpen(false);
                  setSettingsInitialView(undefined);
                  setCampusStartsWithLink(false);
                  if (settingsBackToAlertsRef.current) {
                    settingsBackToAlertsRef.current = false;
                    setIsAlertsOpen(true);
                  }
                }}
                onShowToast={showToast}
              />
            </Suspense>
          </div>
        ) : isAlertsOpen ? (
          <div className="m3-view-enter flex-1">
            <AlertCenterView onBack={closeAlertsScreen} onOpenTarget={openAlertTargetFromScreen} onOpenNotificationSettings={openNotificationSettings} />
          </div>
        ) : (
          <div className={`mx-auto w-full min-w-0 flex-1 ${isAnyEditorActive && activeTab === 'notes' ? 'wide:max-w-none' : CONTENT_MAX_WIDTH_CLASS}`}>
            {!isAnyEditorActive && (
              <SectionSwitcher
                activeSection={activeTab}
                onChange={handleTabChange}
                counts={sectionCounts}
                hasCampus={hasCampus}
              />
            )}
            <div className={activeTab === 'schedule' ? tabEnterClass : 'tab-hidden'}>
              <ScheduleView
                onNavigateToNotes={notesFromSchedule}
                onOpenSubjectDetail={openSubjectDetailFromSchedule}
                onEditorActiveChange={handleScheduleEditorChange}
                onOpenAgendaDay={openAgendaDay}
                onOpenAgendaEvent={openAgendaEventFromSchedule}
                onOpenAgenda={openAgenda}
              />
            </div>
            <SectionTabsContext.Provider value={sectionTabs}>
              <div className={activeTab === 'agenda' ? tabEnterClass : 'tab-hidden'}>
                {mountedTabs.has('agenda') && (
                  <Suspense fallback={<ViewSkeleton />}>
                    <AgendaView
                      focusRequest={agendaFocus}
                      onOpenSubjectDetail={openSubjectDetailFromAgenda}
                      onEditorActiveChange={handleAgendaEditorChange}
                      onBackToSchedule={backToSchedule}
                    />
                  </Suspense>
                )}
              </div>
              <div className={activeTab === 'campus' ? tabEnterClass : 'tab-hidden'}>
                {mountedTabs.has('campus') && (
                  <Suspense fallback={<ViewSkeleton />}>
                    <CampusView onOpenEvent={openAgendaEventFromCampus} onOpenSettings={openCampusSettings} onConnectLink={openCampusLink} />
                  </Suspense>
                )}
              </div>
              <div className={activeTab === 'subjects' ? tabEnterClass : 'tab-hidden'}>
                {mountedTabs.has('subjects') && (
                  <Suspense fallback={<ViewSkeleton />}>
                    <SubjectsView
                      onNavigateToNotes={handleNavigateToNotesFromSchedule}
                      detailRequest={detailRequest?.kind === 'subject' ? detailRequest : null}
                      onOpenProfessorDetail={openProfessorDetail}
                      onOpenAgendaEvent={openAgendaEventFromSubject}
                      onReturnFromDetail={returnFromDetail}
                      onEditorActiveChange={handleSubjectsEditorChange}
                    />
                  </Suspense>
                )}
              </div>
              <div className={activeTab === 'professors' ? tabEnterClass : 'tab-hidden'}>
                {mountedTabs.has('professors') && (
                  <Suspense fallback={<ViewSkeleton />}>
                    <ProfessorsView
                      detailRequest={detailRequest?.kind === 'professor' ? detailRequest : null}
                      onOpenSubjectDetail={openSubjectDetail}
                      onReturnFromDetail={returnFromDetail}
                      onEditorActiveChange={handleProfessorsEditorChange}
                    />
                  </Suspense>
                )}
              </div>
              <div className={activeTab === 'notes' ? tabEnterClass : 'tab-hidden'}>
                {mountedTabs.has('notes') && (
                  <Suspense fallback={<ViewSkeleton />}>
                    <NotesView
                      request={notesRequest}
                      onEditorActiveChange={handleNotesEditorChange}
                      onReturn={returnFromDetail}
                    />
                  </Suspense>
                )}
              </div>
              <div className={activeTab === 'documents' ? tabEnterClass : 'tab-hidden'}>
                {mountedTabs.has('documents') && (
                  <Suspense fallback={<ViewSkeleton />}>
                    <DocumentsView onEditorActiveChange={handleDocumentsEditorChange} openRequest={documentRequest} />
                  </Suspense>
                )}
              </div>
            </SectionTabsContext.Provider>
            <div className={activeTab === 'study' ? tabEnterClass : 'tab-hidden'}>
              {mountedTabs.has('study') && (
                <Suspense fallback={<ViewSkeleton />}>
                  <StudyView />
                </Suspense>
              )}
            </div>
          </div>
        )}
      </main>

      {!isAnyEditorActive && !isScreenOpen && (
        <BottomNav
          onNavIntent={preloadSecondaryViews}
          activeTab={activeTab}
          onNavTabChange={handleNavTabChange}
          agendaDueCount={agendaDueCount}
          studyActive={studyActive}
          shape={settings.navBarShape ?? 'capsule'}
          actionInBar={settings.navActionInBar ?? false}
        />
      )}
    </div>
  );
}

export default App;
