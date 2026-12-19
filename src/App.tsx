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
import { ContextualToast } from './shared/components/ContextualToast';
import { AppWallpaper } from './shared/components/AppWallpaper';
import { TopScrollShield } from './shared/components/TopScrollShield';
import { CONTENT_MAX_WIDTH_CLASS } from './shared/styles/surfaces';
import { SeasonalEffects } from './shared/seasons/SeasonalEffects';
import { BackgroundSyncManager } from './shared/components/BackgroundSyncManager';
import { ViewSkeleton } from './shared/components/ViewSkeleton';
import { ScheduleView as ScheduleViewComponent } from './features/schedule/components/ScheduleView';
import { seedInitialDataIfEmpty } from './shared/db/AppDatabase';
import { useAppSettings } from './features/settings/hooks/useAppSettings';
import { useAppLock } from './features/security/hooks/useAppLock';
import { AppLockScreen } from './features/security/components/AppLockScreen';
import { applyAreaTones } from './shared/utils/areaTones';
import { applyTheme, applyCardSurface, applyNavBarColor, applyPerformanceMode, applyTopBarColor, applyTextScale, paletteLightPrimary, setupSystemThemeListener } from './shared/utils/theme';
import { useBackButton, BACK_PRIORITY } from './shared/hooks/useBackButton';
import { useSwipeNavigation } from './shared/hooks/useSwipeNavigation';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { syncCampusNow, useCampusAutoSync } from './features/campus/hooks/useCampusAutoSync';
import { useCampusInbox } from './features/campus/hooks/useCampusInbox';
import { useYearlyRollover } from './features/agenda/hooks/useYearlyRollover';
import { campusEventIdOfUid } from './features/campus/services/campusBackgroundWatch';
import { CampusSync } from './shared/plugins/campusSync';
import { startSystemBarColorSync } from './shared/plugins/systemBarColors';
import { useTabCounts } from './shared/hooks/useTabCounts';
import { useScrolledAttribute } from './shared/hooks/useScrolledAttribute';
import { isPerformanceModeOn } from './shared/utils/deviceProfile';
import { backButtonManager } from './shared/services/backButtonManager';
import { useLocalRoom } from './features/localRoom/hooks/useLocalRoom';
import { setRoomScreenOpen } from './features/localRoom/services/roomStore';
import { useIncomingSharedFile } from './shared/hooks/useIncomingSharedFile';
import { useWidgetOpen } from './shared/hooks/useWidgetOpen';
import { DETAIL_TAB, type DetailRequest, type DetailReturn, type DetailTarget } from './shared/navigation/detailNavigation';
import { AlertCenterView } from './features/alerts/components/AlertCenterView';
import type { AlertTarget } from './features/alerts/utils/alertCenter';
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
import { professorImportedMessage } from './features/professors/utils/importMessage';
import { scheduleImportedMessage, subjectImportedMessage } from './features/schedule/utils/importMessages';
import type { UpdateInfo } from './shared/services/updateService';
import type { ChangelogEntry } from './shared/constants/changelog';
import type { SettingsCategory } from './features/settings/components/SettingsView';
import type { AgendaFocusRequest } from './features/agenda/components/AgendaView';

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
  // La bandeja del campus es parte de la Agenda
  campus: 'agenda',
  subjects: 'materias',
  professors: 'docentes',
  notes: 'biblioteca',
  documents: 'archivos',
  study: 'estudio',
};

// El Horario es la vista crítica de arranque y se importa de forma estática.
// Las demás se cargan bajo demanda y se precargan cuando el navegador queda ocioso.
const loadAgendaView = () => import('./features/agenda/components/AgendaView');
const loadCampusView = () => import('./features/campus/components/CampusView');
const loadSubjectsView = () => import('./features/subjects/components/SubjectsView');
const loadProfessorsView = () => import('./features/professors/components/ProfessorsView');
import type { NotesIntent, NotesRequest } from './features/notes/types/notesRequest';
import { readOpenNote } from './features/notes/utils/openNoteMemory';
import { startMcpBridge } from './features/mcp/services/mcpBridgeService';
import { registerMcpUi, type McpSection } from './features/mcp/state/mcpUiBridge';
import { McpApprovalHost } from './features/mcp/components/McpApprovalHost';
import { useNavState } from './shared/hooks/useNavState';

/** Una sola revisión por arranque del apunte que quedó abierto (ver el efecto en App). */
let openNoteResumeChecked = false;
const loadNotesView = () => import('./features/notes/components/NotesView');
const loadDocumentsView = () => import('./features/documents/components/DocumentsView');
const loadStudyView = () => import('./features/study/components/StudyView');
const loadSettingsView = () => import('./features/settings/components/SettingsView');

/*
 * Las pestañas van memorizadas (memo): al cambiar de pestaña solo se vuelven a dibujar la que se
 * oculta y la que se muestra (cambia su isActive), no las cinco. Sus callbacks son estables
 * (useCallback), así que la memorización funciona.
 */
const ScheduleView = memo(ScheduleViewComponent);
const AgendaView = lazy(() => loadAgendaView().then((m) => ({ default: memo(m.AgendaView) })));
const CampusView = lazy(() => loadCampusView().then((m) => ({ default: memo(m.CampusView) })));
const SubjectsView = lazy(() => loadSubjectsView().then((m) => ({ default: memo(m.SubjectsView) })));
const ProfessorsView = lazy(() => loadProfessorsView().then((m) => ({ default: memo(m.ProfessorsView) })));
const NotesView = lazy(() => loadNotesView().then((m) => ({ default: memo(m.NotesView) })));
// Solo se carga si hay una versión nueva que anunciar
// Solo se carga si hay novedades sin ver tras actualizar
const BackupReminderModal = lazy(() =>
  import('./shared/components/BackupReminderModal').then((m) => ({ default: m.BackupReminderModal }))
);
const PermissionsIntroModal = lazy(() =>
  import('./features/settings/components/PermissionsIntroModal').then((m) => ({ default: m.PermissionsIntroModal }))
);
const WhatsNewModal = lazy(() =>
  import('./shared/components/WhatsNewModal').then((m) => ({ default: m.WhatsNewModal }))
);
const UpdateModal = lazy(() =>
  import('./shared/components/UpdateModal').then((m) => ({ default: m.UpdateModal }))
);
// Solo se carga cuando llega un apunte compartido (.agnote) desde otra app
const ImportNoteModal = lazy(() =>
  import('./features/notes/components/ImportNoteModal').then((m) => ({ default: m.ImportNoteModal }))
);
// Solo se carga cuando llega un contacto de catedrático compartido (.agcontact)
const ImportProfessorModal = lazy(() =>
  import('./features/professors/components/ImportProfessorModal').then((m) => ({ default: m.ImportProfessorModal }))
);
// Solo se cargan cuando llega una materia (.agclass) o un horario completo (.agschedule)
const ImportSubjectModal = lazy(() =>
  import('./features/subjects/components/ImportSubjectModal').then((m) => ({ default: m.ImportSubjectModal }))
);
const ImportScheduleModal = lazy(() =>
  import('./features/schedule/components/ImportScheduleModal').then((m) => ({ default: m.ImportScheduleModal }))
);
const ImportAgendaEventModal = lazy(() =>
  import('./features/share/components/ImportAgendaEventModal').then((m) => ({ default: m.ImportAgendaEventModal }))
);
const ImportLinkModal = lazy(() =>
  import('./features/share/components/ImportLinkModal').then((m) => ({ default: m.ImportLinkModal }))
);
const ShareHubHost = lazy(() =>
  import('./features/share/components/ShareHubHost').then((m) => ({ default: m.ShareHubHost }))
);
const LocalRoomScreen = lazy(() =>
  import('./features/localRoom/components/LocalRoomScreen').then((m) => ({ default: m.LocalRoomScreen }))
);
const DocumentsView = lazy(() => loadDocumentsView().then((m) => ({ default: memo(m.DocumentsView) })));
const StudyView = lazy(() => loadStudyView().then((m) => ({ default: memo(m.StudyView) })));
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
];

/** Pide el código de todas las pestañas; import() lo guarda, así repetirlo no cuesta nada. */
function preloadSecondaryViews(): void {
  for (const load of SECONDARY_VIEW_LOADERS) {
    load().catch(() => undefined);
  }
}

/**
 * Precarga en cuanto el Horario ya se pintó y hay un respiro (como mucho 800 ms; antes hasta 4 s), para
 * que la primera visita a cada pestaña no espere su código (decisión 58).
 */
function preloadSecondaryViewsWhenIdle(): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(preloadSecondaryViews, { timeout: 800 });
    return () => window.cancelIdleCallback(handle);
  }
  const timer = setTimeout(preloadSecondaryViews, 300);
  return () => clearTimeout(timer);
}

export function App() {
  const [activeTab, setActiveTab] = useNavState<TabType>('schedule', { style: 'fade' });
  const [tabDirection, setTabDirection] = useState<'right' | 'left'>('right');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useNavState(false);
  // Pantalla «Avisos» de la campana (teléfono, ADR 044): ocupa el lugar de los apartados, como Ajustes
  const [isAlertsOpen, setIsAlertsOpen] = useNavState(false);
  const isScreenOpen = isSettingsOpen || isAlertsOpen;
  const [notesRequest, setNotesRequest] = useNavState<NotesRequest | null>(null);
  // Apartados con una ficha, formulario o editor a pantalla completa. Es un conjunto (no un solo apartado):
  // las pestañas se conservan montadas, así que una ficha de Materias sigue abierta si «Apuntes» o «Estudiar»
  // llevan a otro apartado, y al volver debe seguir sin la barra de la app (antes salían las dos barras).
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

  const handleScheduleEditorChange = useCallback(
    (active: boolean) => handleEditorActiveChange('schedule', active),
    [handleEditorActiveChange]
  );
  const handleSubjectsEditorChange = useCallback(
    (active: boolean) => handleEditorActiveChange('subjects', active),
    [handleEditorActiveChange]
  );
  const handleProfessorsEditorChange = useCallback(
    (active: boolean) => handleEditorActiveChange('professors', active),
    [handleEditorActiveChange]
  );
  const handleDocumentsEditorChange = useCallback(
    (active: boolean) => handleEditorActiveChange('documents', active),
    [handleEditorActiveChange]
  );

  const handleAgendaEditorChange = useCallback(
    (active: boolean) => handleEditorActiveChange('agenda', active),
    [handleEditorActiveChange]
  );

  const handleNotesEditorChange = useCallback(
    (active: boolean) => handleEditorActiveChange('notes', active),
    [handleEditorActiveChange]
  );

  const isAnyEditorActive = editorTabs.has(activeTab);

  // Pestañas ya visitadas: se montan la primera vez que se abren y luego se conservan
  // ocultas (patrón Keep-Alive) para no perder su estado al cambiar de pestaña.
  const [mountedTabs, setMountedTabs] = useState<ReadonlySet<TabType>>(() => new Set<TabType>(['schedule']));
  if (!mountedTabs.has(activeTab)) {
    setMountedTabs(new Set(mountedTabs).add(activeTab));
  }

  const { subjectCount, professorsCount, notesCount, documentsCount, agendaDueCount } = useTabCounts();
  // Campus virtual: con él, la Agenda se divide en Agenda | Campus (ADR 048)
  const { hasCampus, unread: campusUnread } = useCampusInbox();
  const { settings } = useAppSettings();
  // Sala de Intercambio Local: su pantalla se abre desde la barra superior o desde «Pasar datos»
  const localRoom = useLocalRoom();
  // Bloqueo con PIN o huella (Ajustes → Bloqueo de la app): tapa la app hasta desbloquear
  const appLock = useAppLock();

  useEffect(() => preloadSecondaryViewsWhenIdle(), []);

  // Asistentes de IA (MCP, solo en Windows y si se activó en Ajustes): la ventana responde sus consultas.
  // El bloqueo se lee de una ref para no volver a suscribirse cada vez que cambia
  const appLockedRef = useRef(appLock.locked);
  useEffect(() => {
    appLockedRef.current = appLock.locked;
  }, [appLock.locked]);
  useEffect(() => startMcpBridge(() => appLockedRef.current), []);

  // Sincronizar tema de apariencia (claro, oscuro o sistema) y paleta dinámica Material You
  useEffect(() => {
    applyTheme(settings.theme, settings.colorPalette, settings.customPalette);
    return setupSystemThemeListener(settings.theme, settings.colorPalette, undefined, settings.customPalette);
  }, [settings.theme, settings.colorPalette, settings.customPalette]);

  // Acabado de tarjetas antes del primer pintado para que no parpadeen de sólido a cristal
  useLayoutEffect(() => {
    applyCardSurface(settings.cardSurfaceStyle);
  }, [settings.cardSurfaceStyle]);

  // Color propio de la barra de abajo (o el de la paleta si no hay)
  useLayoutEffect(() => {
    applyNavBarColor(settings.navBarColor);
  }, [settings.navBarColor]);

  // Color propio de la barra superior (o el tono automático que resalta sobre la paleta)
  useLayoutEffect(() => {
    applyTopBarColor(settings.topBarColor);
  }, [settings.topBarColor]);

  // Tonos de los apartados: los del perfil (ADR 039) o los de la paleta (ADR 041)
  useLayoutEffect(() => {
    applyAreaTones(settings.areaTones, paletteLightPrimary(settings.colorPalette || 'default', settings.customPalette));
  }, [settings.areaTones, settings.colorPalette, settings.customPalette]);

  // Una sola marca de desplazamiento para toda la app (variante CSS scrolled:)
  useScrolledAttribute();
  // Android: las franjas de la hora y de los gestos toman el color de la barra de arriba y del borde de abajo
  useEffect(() => startSystemBarColorSync(), []);

  // Plataforma en :root (p. ej. menos efectos costosos en Android, ver index.css)
  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-platform', Capacitor.getPlatform());
  }, []);

  // Tamaño del texto (accesibilidad), antes del primer pintado
  useLayoutEffect(() => {
    applyTextScale(settings.textScale);
  }, [settings.textScale]);

  // Modo Ultra Fluidez, también antes del primer pintado
  useLayoutEffect(() => {
    // Activado de fábrica en equipos modestos mientras el estudiante no elija otra cosa
    applyPerformanceMode(isPerformanceModeOn(settings));
  }, [settings]);

  const showToast = useCallback((message: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(message);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    // Si la base de datos local está vacía, sembrar ejemplos universitarios
    seedInitialDataIfEmpty().catch(console.error);

    // Solicitar persistencia duradera del almacenamiento al navegador
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().then((isPersisted) => {
        if (isPersisted) {
          console.log('Almacenamiento persistente concedido por el navegador.');
        }
      });
    }

    // Inicializar gestor centralizado del botón de retroceso (Android y Web)
    backButtonManager.init({
      onExitPrompt: () => {
        showToast('Presiona de nuevo para salir de la aplicación');
      },
    });
  }, [showToast]);

  // Al estar en cualquier pestaña secundaria (Materias, Profesores o Apuntes),
  // presionar "Atrás" regresa al Horario principal en lugar de cerrar la app.
  useBackButton(() => {
    if (activeTab !== 'schedule') {
      setTabDirection('left');
      setActiveTab('schedule');
      return true;
    }
    return false;
  }, BACK_PRIORITY.TAB, activeTab !== 'schedule' && !isScreenOpen);

  // Apunte, contacto, materia u horario compartido abierto desde WhatsApp u otra app (Android):
  // se ofrece importarlo con su modal
  const { incoming, clearIncoming } = useIncomingSharedFile(showToast);

  // Aviso "Lo nuevo" tras actualizar: una sola vez por versión. El historial y el servicio se
  // cargan poco después del arranque y solo se monta el modal si hay algo que contar
  const [whatsNew, setWhatsNew] = useState<ChangelogEntry[]>([]);
  const [settingsInitialView, setSettingsInitialView] = useState<SettingsCategory | undefined>(undefined);
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void import('./shared/services/whatsNewService').then(({ getUnseenChangelog }) => {
        const entries = getUnseenChangelog();
        if (!cancelled && entries.length > 0) setWhatsNew(entries);
      });
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  const closeWhatsNew = useCallback(() => setWhatsNew([]), []);

  // Primer inicio: ventana con los permisos (notificaciones, micrófono, cámara…). Va antes que
  // "Lo nuevo"; si se cierra, los permisos siguen en Ajustes → Permisos
  const [showPermissionsIntro, setShowPermissionsIntro] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void import('./features/settings/services/appPermissions').then(({ shouldOfferPermissionsIntro }) => {
        if (!cancelled && shouldOfferPermissionsIntro()) setShowPermissionsIntro(true);
      });
    }, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  const closePermissionsIntro = useCallback(() => {
    setShowPermissionsIntro(false);
    void import('./features/settings/services/appPermissions').then(({ markPermissionsIntroDone }) => markPermissionsIntroDone());
  }, []);
  const openChangelogFromWhatsNew = useCallback(() => {
    setWhatsNew([]);
    setSettingsInitialView('changelog');
    setIsSettingsOpen(true);
  }, [setIsSettingsOpen]);

  // Aviso de nueva versión: 3 s después de abrir (sin competir con el arranque), solo con
  // conexión y si el usuario no lo pospuso hoy para esa misma versión. El servicio se carga
  // de forma diferida para no sumar peso al arranque.
  const [pendingUpdate, setPendingUpdate] = useState<UpdateInfo | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!navigator.onLine) return;
      void import('./shared/services/updateService').then(async (updates) => {
        const result = await updates.checkForUpdates();
        if (
          result.status === 'available' &&
          updates.updateUrlFor(result.info) &&
          !updates.isUpdateDismissedToday(result.info.latestVersion)
        ) {
          setPendingUpdate(result.info);
        }
      });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, []);

  // Copias de seguridad: 6 s después de abrir, la copia automática semanal si está activa (Android
  // y Windows); si no, un recordatorio cuando pasan 14 días sin copia. El servicio se carga diferido.
  const [backupReminder, setBackupReminder] = useState<{ daysWithoutBackup: number | null } | null>(null);
  const backupSettingsRef = useRef(settings);
  useEffect(() => {
    backupSettingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void import('./shared/services/backupScheduleService').then(async (backup) => {
        const current = backupSettingsRef.current;
        try {
          const saved = await backup.runAutoBackupIfDue(current);
          if (saved) {
            showToast(`Copia de seguridad semanal guardada en ${saved.location}.`);
            return;
          }
        } catch (err) {
          console.warn('No se pudo hacer la copia automática:', err);
        }
        const reminder = await backup.getBackupReminder(current);
        if (reminder) setBackupReminder(reminder);
      });
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [showToast]);
  const closeBackupReminder = useCallback(() => {
    void import('./shared/services/backupScheduleService').then((backup) => backup.markBackupReminderShown());
    setBackupReminder(null);
  }, []);
  const openBackupFromReminder = useCallback(() => {
    closeBackupReminder();
    setSettingsInitialView('backup');
    setIsSettingsOpen(true);
  }, [setIsSettingsOpen, closeBackupReminder]);

  const closeUpdateForToday = useCallback(() => {
    if (pendingUpdate) {
      const version = pendingUpdate.latestVersion;
      void import('./shared/services/updateService').then((updates) => updates.dismissUpdateForToday(version));
    }
    setPendingUpdate(null);
  }, [pendingUpdate]);

  const downloadPendingUpdate = useCallback(() => {
    if (!pendingUpdate) return;
    const info = pendingUpdate;
    // Tras abrir la descarga tampoco se insiste hoy: el usuario puede estar instalándola
    closeUpdateForToday();
    void import('./shared/services/updateService').then(async (updates) => {
      const url = updates.updateUrlFor(info);
      if (!url) return;
      try {
        await updates.openDownloadUrl(url);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'No se pudo abrir la descarga.');
      }
    });
  }, [pendingUpdate, closeUpdateForToday, showToast]);

  // Sección que se vio por última vez en cada pestaña de la barra (Materias → Materias o
  // Profesores; Biblioteca → Apuntes o Archivos): al volver a esa pestaña se abre la misma
  const lastSectionsRef = useRef<LastSections | null>(null);
  const rememberSection = useCallback((section: TabType) => {
    const last = (lastSectionsRef.current ??= loadLastSections());
    const navTab = NAV_TAB_OF[section];
    if (last[navTab] === section) return;
    lastSectionsRef.current = { ...last, [navTab]: section };
    saveLastSections(lastSectionsRef.current);
  }, []);

  const handleTabChange = useCallback((tab: TabType) => {
    rememberSection(tab);
    setActiveTab((prevTab) => {
      const prevIndex = TAB_ORDER.indexOf(prevTab);
      const nextIndex = TAB_ORDER.indexOf(tab);
      setTabDirection(nextIndex >= prevIndex ? 'right' : 'left');
      return tab;
    });
    setIsSettingsOpen(false);
  }, [setIsSettingsOpen, setActiveTab, rememberSection]);

  // Números de los selectores. En Campus, lo que falta por leer (sin nada pendiente, ningún número)
  const sectionCounts = useMemo(
    () => ({ campus: campusUnread || undefined, subjects: subjectCount, professors: professorsCount, notes: notesCount, documents: documentsCount }),
    [campusUnread, subjectCount, professorsCount, notesCount, documentsCount]
  );
  // Las dos secciones del apartado, para que su cabecera las encaje (Suave, tableta y PC; ADR 021).
  // Como el selector, no se ofrecen en fichas, formularios ni editores.
  const sectionTabsData = useMemo(
    () =>
      isAnyEditorActive
        ? null
        : buildSectionTabs(activeTab, sectionCounts, hasCampus),
    [isAnyEditorActive, activeTab, sectionCounts, hasCampus]
  );
  const sectionTabs = useMemo(
    () => (sectionTabsData ? { ...sectionTabsData, onChange: handleTabChange } : null),
    [sectionTabsData, handleTabChange]
  );

  // Asistentes de IA (MCP): navegar_apartado y estado_app. El estado se lee de una ref para
  // registrarse una sola vez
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
          // No se cierra un apunte o formulario a medias: el estudiante decide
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
      // La última fue Campus y ya no hay campus (p. ej. se restauró una copia): la Agenda
      const section = last[navTab];
      handleTabChange(visibleSections(navTab, hasCampus).includes(section) ? section : NAV_TAB_SECTIONS[navTab][0]);
    },
    [handleTabChange, hasCampus]
  );

  // Fichas de detalle entre pestañas (Horario → materia → catedrático → …). La petición lleva
  // a dónde volver; la pestaña destino la atiende y, al cerrar la ficha, llama a returnFromDetail
  const [detailRequest, setDetailRequest] = useNavState<DetailRequest | null>(null);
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
      // Si se venía de otra ficha, se reabre (con su propio "volver"); si no, solo la pestaña.
      // Desde la pantalla Avisos se vuelve a ella, como en la versión nativa
      if (to.alerts) {
        handleTabChange(to.tab);
        setIsAlertsOpen(true);
      } else if (to.request) openDetail({ kind: to.request.kind, id: to.request.id }, to.request.returnTo);
      else handleTabChange(to.tab);
    },
    [setIsAlertsOpen, openDetail, handleTabChange]
  );
  const openSubjectDetail = useCallback(
    (subjectId: string, from?: DetailReturn) => openDetail({ kind: 'subject', id: subjectId }, from),
    [openDetail]
  );
  const openProfessorDetail = useCallback(
    (professorId: string, from?: DetailReturn) => openDetail({ kind: 'professor', id: professorId }, from),
    [openDetail]
  );
  const openSubjectDetailFromSchedule = useCallback(
    (subjectId: string) => openDetail({ kind: 'subject', id: subjectId }, { tab: 'schedule' }),
    [openDetail]
  );

  // "Próximos en tu agenda" (Horario): abre la Agenda en ese día
  const [agendaFocus, setAgendaFocus] = useNavState<AgendaFocusRequest | null>(null);
  const openAgendaDay = useCallback(
    (day: string) => {
      setAgendaFocus((prev) => ({ day, nonce: (prev?.nonce ?? 0) + 1 }));
      handleTabChange('agenda');
    },
    [setAgendaFocus, handleTabChange]
  );
  const openAgenda = useCallback(() => handleTabChange('agenda'), [handleTabChange]);
  // Tocar un evento de «Próximos en tu agenda»: su ficha completa, y Atrás regresa al Horario.
  // Si se abrió desde la pantalla Avisos, Atrás regresa a Avisos
  const agendaBackRef = useRef<'schedule' | 'alerts' | 'campus'>('schedule');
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
    } else handleTabChange('schedule');
  }, [setIsAlertsOpen, handleTabChange]);
  // Tocar una novedad del campus: la ficha de su evento, y Atrás regresa a la bandeja
  const openAgendaEventFromCampus = useCallback(
    (eventId: string) => {
      agendaBackRef.current = 'campus';
      setAgendaFocus((prev) => ({ eventId, backToSchedule: true, nonce: (prev?.nonce ?? 0) + 1 }));
      handleTabChange('agenda');
    },
    [setAgendaFocus, handleTabChange]
  );
  // Tocar el aviso de un evento (Android o Windows): su ficha en la Agenda
  const openAgendaEvent = useCallback(
    (eventId: string) => {
      setIsSettingsOpen(false);
      setAgendaFocus((prev) => ({ eventId, nonce: (prev?.nonce ?? 0) + 1 }));
      handleTabChange('agenda');
    },
    [setAgendaFocus, setIsSettingsOpen, handleTabChange]
  );
  // Tocar la notificación de un evento: su ficha, con Avisos debajo (Atrás vuelve a Avisos), como la nativa
  const openAgendaEventFromNotification = useCallback(
    (eventId: string) => {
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
  // Cumpleaños y recordatorios de cada año: pasan solos al año siguiente (ADR 043)
  useYearlyRollover();
  // Android: se tocó el aviso de una actividad nueva del campus (la app pudo estar cerrada). Se
  // importa primero y luego se abre su ficha; si no se encuentra, la Agenda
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

  // Modo estudio: «Estudiar» en una ficha pide abrir la pestaña Estudio; el punto verde de la
  // barra indica que hay una sesión empezada
  const studyTimerState = useStudyTimer();
  const studyActive = studyTimerState.running || studyTimerState.focusStartedAt !== null;
  useEffect(() => {
    const openStudy = () => handleTabChange('study');
    window.addEventListener(STUDY_OPEN_EVENT, openStudy);
    return () => window.removeEventListener(STUDY_OPEN_EVENT, openStudy);
  }, [handleTabChange]);
  const openSubjectDetailFromAgenda = useCallback(
    (subjectId: string) => openDetail({ kind: 'subject', id: subjectId }, { tab: 'agenda' }),
    [openDetail]
  );

  // «Tomar apunte» (abre el editor con la materia elegida), «Ver apuntes» (lista filtrada) o
  // reabrir un apunte (noteId) que quedó abierto
  const handleNavigateToNotesFromSchedule = useCallback((subjectId?: string, intent: NotesIntent = 'browse', noteId?: string, returnTo?: DetailReturn) => {
    rememberSection('notes');
    setNotesRequest((prev) => ({ subjectId, intent, noteId, returnTo, nonce: (prev?.nonce ?? 0) + 1 }));
    setActiveTab((prevTab) => {
      const prevIndex = TAB_ORDER.indexOf(prevTab);
      const nextIndex = TAB_ORDER.indexOf('notes');
      setTabDirection(nextIndex >= prevIndex ? 'right' : 'left');
      return 'notes';
    });
    setIsSettingsOpen(false);
  }, [setNotesRequest, setIsSettingsOpen, setActiveTab, rememberSection]);

  // «Tomar apunte» desde el Horario: al cerrar el editor se vuelve al Horario
  const notesFromSchedule = useCallback(
    (subjectId?: string, intent: NotesIntent = 'browse', noteId?: string) =>
      handleNavigateToNotesFromSchedule(subjectId, intent, noteId, intent === 'compose' ? { tab: 'schedule' } : undefined),
    [handleNavigateToNotesFromSchedule]
  );

  // Android: se tocó un widget. Una fila de la Agenda abre la ficha de ese evento; una de Apuntes,
  // ese apunte; lo demás, su pestaña
  useWidgetOpen((section, id) => {
    setIsSettingsOpen(false);
    if (section === 'agenda' && id) openAgendaEvent(id);
    else if (section === 'notes' && id) handleNavigateToNotesFromSchedule(undefined, 'resume', id);
    else handleTabChange(section);
  });

  // Asistentes de IA (MCP): estado y acciones que lee registerMcpUi (ver arriba)
  useEffect(() => {
    mcpUiStateRef.current = {
      activeTab,
      isSettingsOpen,
      isAnyEditorActive,
      handleTabChange,
      // Igual que reabrir el apunte que quedó abierto: Biblioteca y el editor con ese apunte
      openNote: (noteId) => {
        setIsSettingsOpen(false);
        handleNavigateToNotesFromSchedule(undefined, 'resume', noteId);
      },
    };
  });

  // Si el sistema cerró la app con un apunte abierto (Android lo hace en segundo plano), al
  // volver se reabre ese apunte en vez de quedar en el inicio. El autoguardado ya lo guardó.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (openNoteResumeChecked) return;
      openNoteResumeChecked = true;
      const noteId = readOpenNote();
      if (noteId) handleNavigateToNotesFromSchedule(undefined, 'resume', noteId);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [handleNavigateToNotesFromSchedule]);

  // Estables, para que la barra superior (memorizada) no se vuelva a dibujar con cada cambio de App
  // Desde la rueda de Avisos: al salir de Ajustes se vuelve a Avisos
  const settingsBackToAlertsRef = useRef(false);
  const openSettings = useCallback(() => {
    settingsBackToAlertsRef.current = false;
    setIsAlertsOpen(false);
    setIsSettingsOpen(true);
  }, [setIsAlertsOpen, setIsSettingsOpen]);
  const openProfileSettings = useCallback(() => {
    setSettingsInitialView('profile');
    setIsSettingsOpen(true);
  }, [setIsSettingsOpen]);
  // Campana de avisos (ADR 044): pantalla «Avisos» en el teléfono y, al tocar un aviso, su ficha
  const openNotificationSettings = useCallback(() => {
    settingsBackToAlertsRef.current = true;
    setIsAlertsOpen(false);
    setSettingsInitialView('notifications');
    setIsSettingsOpen(true);
  }, [setIsAlertsOpen, setIsSettingsOpen]);
  const openCampusSettings = useCallback(() => {
    settingsBackToAlertsRef.current = false;
    setSettingsInitialView('campus');
    setIsSettingsOpen(true);
  }, [setIsSettingsOpen]);
  const openAlertsScreen = useCallback(() => setIsAlertsOpen(true), [setIsAlertsOpen]);
  const closeAlertsScreen = useCallback(() => setIsAlertsOpen(false), [setIsAlertsOpen]);
  const openAlertTarget = useCallback(
    (target: AlertTarget) => {
      setIsAlertsOpen(false);
      if (target.kind === 'event') openAgendaEvent(target.id);
      else if (target.kind === 'subject') openSubjectDetailFromSchedule(target.id);
      else handleTabChange(target.kind);
    },
    [setIsAlertsOpen, openAgendaEvent, openSubjectDetailFromSchedule, handleTabChange]
  );
  // Desde la pantalla Avisos (teléfono): la ficha se abre encima y su «volver» regresa a Avisos
  const openAlertTargetFromScreen = useCallback(
    (target: AlertTarget) => {
      setIsAlertsOpen(false);
      if (target.kind === 'event') {
        agendaBackRef.current = 'alerts';
        setAgendaFocus((prev) => ({ eventId: target.id, backToSchedule: true, nonce: (prev?.nonce ?? 0) + 1 }));
        handleTabChange('agenda');
      } else if (target.kind === 'subject') openDetail({ kind: 'subject', id: target.id }, { tab: 'schedule', alerts: true });
      else handleTabChange(target.kind);
    },
    [setAgendaFocus, setIsAlertsOpen, openDetail, handleTabChange]
  );

  // La pestaña visible, para el botón flotante, el botón Atrás y el reloj de Estudio (decisión 58).
  // Antes de pintar: lo que depende de ella cambia en el mismo cuadro que la pestaña
  useLayoutEffect(() => setVisibleTab(activeTab), [activeTab]);

  const tabEnterClass = tabDirection === 'right' ? 'block m3-tab-enter-right' : 'block m3-tab-enter-left';

  // Navegación por deslizamiento táctil horizontal estilo WhatsApp (ViewPager2)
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
      {/* Papel Tapiz Adaptativo al Tema (Fijo en GPU, z-0) */}
      <AppWallpaper />
      <SeasonalEffects />
      {/* Tapa el contenido que, al desplazarse, se asomaría por encima y a los lados de la barra de arriba */}
      <TopScrollShield />

      {/* Sincronización de notificaciones y widget Android, aislada del árbol visual */}
      <BackgroundSyncManager />

      {/* Barra de navegación superior de Campus (Oculta al crear apuntes, formularios o en Ajustes) */}
      {!isAnyEditorActive && !isScreenOpen && (
        <Navbar
          activeTab={activeTab}
          onNavTabChange={handleNavTabChange}
          onOpenSettings={openSettings}
          onOpenProfile={openProfileSettings}
          studentName={settings.studentName}
          studentAvatarUrl={settings.studentAvatarUrl}
          studentStatusMode={settings.studentStatusMode}
          studentCustomStatus={settings.studentCustomStatus}
          agendaDueCount={agendaDueCount}
          studyActive={studyActive}
          onOpenAlertsScreen={openAlertsScreen}
          onOpenAlertTarget={openAlertTarget}
          onOpenNotificationSettings={openNotificationSettings}
        />
      )}

      {/* Modo estudio: vigila el temporizador aunque su pantalla esté cerrada */}
      <StudyTimerHost />

      {showPermissionsIntro && !incoming && !appLock.locked && (
        <Suspense fallback={null}>
          <PermissionsIntroModal onClose={closePermissionsIntro} />
        </Suspense>
      )}

      {whatsNew.length > 0 && !incoming && !showPermissionsIntro && (
        <Suspense fallback={null}>
          <WhatsNewModal entries={whatsNew} onClose={closeWhatsNew} onOpenAll={openChangelogFromWhatsNew} />
        </Suspense>
      )}

      {/* El aviso de nueva versión espera a que se cierre "Lo nuevo" */}
      {pendingUpdate && !incoming && whatsNew.length === 0 && !showPermissionsIntro && (
        <Suspense fallback={null}>
          <UpdateModal info={pendingUpdate} onDownload={downloadPendingUpdate} onLater={closeUpdateForToday} />
        </Suspense>
      )}

      {/* El recordatorio de copia espera a que no haya otro aviso abierto */}
      {backupReminder && !incoming && whatsNew.length === 0 && !pendingUpdate && !showPermissionsIntro && (
        <Suspense fallback={null}>
          <BackupReminderModal
            daysWithoutBackup={backupReminder.daysWithoutBackup}
            onBackupNow={openBackupFromReminder}
            onLater={closeBackupReminder}
          />
        </Suspense>
      )}

      {incoming?.kind === 'note' && (
        <Suspense fallback={null}>
          <ImportNoteModal
            key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.note.title}`}
            sharePackage={incoming.sharePackage}
            onClose={clearIncoming}
            onImported={({ title, subjectName }) => {
              clearIncoming();
              handleTabChange('notes');
              showToast(`${title} se guardó en ${subjectName}.`);
            }}
          />
        </Suspense>
      )}

      {incoming?.kind === 'contact' && (
        <Suspense fallback={null}>
          <ImportProfessorModal
            key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.professor.name}`}
            sharePackage={incoming.sharePackage}
            onClose={clearIncoming}
            onImported={(result) => {
              clearIncoming();
              handleTabChange('professors');
              showToast(professorImportedMessage(result));
            }}
          />
        </Suspense>
      )}

      {incoming?.kind === 'subject' && (
        <Suspense fallback={null}>
          <ImportSubjectModal
            key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.subject.name}`}
            sharePackage={incoming.sharePackage}
            onClose={clearIncoming}
            onImported={({ subjectName, summary }) => {
              clearIncoming();
              handleTabChange('subjects');
              showToast(subjectImportedMessage(subjectName, summary));
            }}
          />
        </Suspense>
      )}

      {incoming?.kind === 'schedule' && (
        <Suspense fallback={null}>
          <ImportScheduleModal
            key={incoming.sharePackage.exportedAt}
            sharePackage={incoming.sharePackage}
            onClose={clearIncoming}
            onImported={({ summary, mode }) => {
              clearIncoming();
              handleTabChange('schedule');
              showToast(scheduleImportedMessage(summary, mode));
            }}
          />
        </Suspense>
      )}

      {incoming?.kind === 'agenda_event' && (
        <Suspense fallback={null}>
          <ImportAgendaEventModal
            key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.payload.title}`}
            sharePackage={incoming.sharePackage}
            onClose={clearIncoming}
            onImported={({ title }) => {
              clearIncoming();
              handleTabChange('agenda');
              showToast(`«${title}» se agregó a tu agenda.`);
            }}
          />
        </Suspense>
      )}

      {incoming?.kind === 'link' && (
        <Suspense fallback={null}>
          <ImportLinkModal
            key={`${incoming.sharePackage.exportedAt}-${incoming.sharePackage.url}`}
            sharePackage={incoming.sharePackage}
            onClose={clearIncoming}
            onImported={({ name, subjectName }) => {
              clearIncoming();
              handleTabChange('documents');
              showToast(`«${name}» se guardó en ${subjectName}.`);
            }}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <ShareHubHost
          onShowToast={showToast}
          onNavigateTab={handleTabChange}
          onOpenBackupImport={() => {
            setSettingsInitialView('backup');
            setIsSettingsOpen(true);
          }}
        />
      </Suspense>

      {localRoom.screenOpen && (
        <Suspense fallback={null}>
          <LocalRoomScreen
            studentName={settings.studentName}
            studentPhoto={settings.studentAvatarUrl}
            onShowToast={showToast}
            onOpenProfile={() => {
              // Desde la sala (antes de entrar a una): se cierra su pantalla y se abre Mi perfil
              setRoomScreenOpen(false);
              setSettingsInitialView('profile');
              setIsSettingsOpen(true);
            }}
          />
        </Suspense>
      )}

      {/* Asistentes de IA (solo Windows): pregunta de aprobación para cada cambio que pidan */}
      {window.electronAPI?.onMcpRequest && <McpApprovalHost />}

      {appLock.locked && <AppLockScreen onUnlock={appLock.unlock} />}

      {/* Notificación Toast Contextual Centrada y Translúcida */}
      <ContextualToast
        message={toastMessage}
        bottomOffset={isAnyEditorActive || isScreenOpen ? 'compact' : 'nav'}
        onClose={() => setToastMessage(null)}
      />

      {/* Contenedor Principal (100% del ancho y alto útil disponible en PC y Móvil) */}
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
        // overflow-x-clip (no hidden): recorta el desborde horizontal sin crear un contenedor de
        // scroll, que anularía el position: sticky de las barras de búsqueda (StickyToolbar)
        className={`app-main relative z-10 flex-1 flex flex-col w-full mx-auto overflow-x-clip touch-pan-y ${
          isAnyEditorActive && activeTab === 'notes'
            ? 'p-0'
            : isAnyEditorActive || isScreenOpen
              ? // En PC sin aire arriba: la barra de la pantalla (PageHeader) va pegada arriba, como el Navbar
                'px-3 sm:px-6 lg:px-8 2xl:px-10 pt-1 sm:pt-3 lg:pt-0'
              : 'px-3 sm:px-6 lg:px-8 2xl:px-10 pt-3 sm:pt-5 pb-36 sm:pb-32 md:pb-8'
        }`}
      >
        {isSettingsOpen ? (
          <div className="m3-view-enter flex-1">
            <Suspense fallback={<ViewSkeleton />}>
              <SettingsView
                initialSubView={settingsInitialView}
                onBack={() => {
                  setIsSettingsOpen(false);
                  setSettingsInitialView(undefined);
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
          // En monitores anchos el contenido se detiene en un ancho centrado (CONTENT_MAX_WIDTH_CLASS),
          // con el mismo margen a cada lado. El editor de apuntes (PC, como Word) sí ocupa toda la ventana
          <div className={`mx-auto w-full min-w-0 flex-1 ${isAnyEditorActive && activeTab === 'notes' ? 'wide:max-w-none' : CONTENT_MAX_WIDTH_CLASS}`}>
            {/* Agenda | Campus, Materias | Profesores y Apuntes | Archivos: se oculta en fichas, formularios y editores */}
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
                  <CampusView onOpenEvent={openAgendaEventFromCampus} onOpenSettings={openCampusSettings} />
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
                  <DocumentsView
                    onEditorActiveChange={handleDocumentsEditorChange}
                  />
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

      {/* Barra de navegación inferior ergonómica para teléfono (Oculta al crear apuntes, formularios o en Ajustes) */}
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
