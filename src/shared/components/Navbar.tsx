import React, { memo, useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  CalendarCheck,
  Clock,
  BookOpen,
  Library,
  Brain,
  Search,
  Wifi,
  WifiOff,
  Settings,
} from 'lucide-react';
import { StudentAvatar } from '../../features/settings/components/StudentAvatar';
import { CUSTOM_STATUS_ICON, findStatusPreset } from '../../features/settings/studentIdentity';
import type { StudentStatusMode } from '../../features/settings/types';
import { useTodayKey } from '../../features/agenda/hooks/useTodayKey';
import { fromDateKey } from '../../features/agenda/utils/agendaDates';
import { useSeason } from '../seasons/useSeason';
import { backAccessory, topAccessory } from '../avatar/accessories';
import { AvatarWithAccessories } from '../avatar/AvatarWithAccessories';
import { NAV_TAB_OF, navTabAccessibleName, type NavTabId, type SectionId } from '../navigation/sections';
import { LocalRoomButton } from '../../features/localRoom/components/LocalRoomButton';
import { AlertCenterButton } from '../../features/alerts/components/AlertCenterButton';
import type { AlertTarget } from '../../features/alerts/utils/alertCenter';
import { NAVBAR_CONTENT_MAX_WIDTH_CLASS } from '../styles/surfaces';
import { handleRovingKeyDown } from '../utils/keyboardNav';

/** Si la barra ya se mostró una vez en esta sesión (para animar solo al volver, no al abrir la app). */
let navbarShownBefore = false;

/** Sección visible (ver navigation/sections.ts). Se conserva el nombre para no tocar todo el código. */
export type TabType = SectionId;

interface NavbarProps {
  activeTab: TabType;
  /** Pestaña de la barra: Horario, Materias (con Profesores) o Biblioteca (Apuntes y Archivos). */
  onNavTabChange: (tab: NavTabId) => void;
  onOpenSettings: () => void;
  /** Buscador general (Ctrl + K). */
  onOpenSearch: () => void;
  /** Tocar la foto del estudiante abre directamente Mi perfil. */
  onOpenProfile?: () => void;
  /** Agenda: vencidas más lo de hoy. Es el único globo: los totales ya se ven en cada sección. */
  agendaDueCount?: number;
  /** Hay una sesión del modo estudio en marcha (punto en la pestaña Estudio). */
  studyActive?: boolean;
  /** Nombre del perfil estudiantil; si existe, el título saluda al estudiante. */
  studentName?: string;
  studentAvatarUrl?: string;
  /** Adornos de la foto (ADR 065). */
  avatarAccessory?: string;
  avatarBackdrop?: string;
  studentStatusMode?: StudentStatusMode;
  studentCustomStatus?: string;
  /** Campana de avisos: pantalla «Avisos» (teléfono), la ficha de un aviso o Ajustes → Notificaciones. */
  onOpenAlertsScreen: () => void;
  onOpenAlertTarget: (target: AlertTarget) => void;
  onOpenNotificationSettings: () => void;
}


const NavbarBase: React.FC<NavbarProps> = ({
  activeTab,
  onNavTabChange,
  onOpenSettings,
  onOpenSearch,
  onOpenProfile,
  agendaDueCount = 0,
  studyActive = false,
  studentName,
  studentAvatarUrl,
  avatarAccessory,
  avatarBackdrop,
  studentStatusMode = 'network',
  studentCustomStatus,
  onOpenAlertsScreen,
  onOpenAlertTarget,
  onOpenNotificationSettings,
}) => {
  // El adorno elegido en Mi perfil o, si no se ha tocado, el de la temporada (se va solo al terminar)
  const topItem = topAccessory(avatarAccessory, useSeason());
  const backItem = backAccessory(avatarBackdrop);
  const todayKey = useTodayKey();
  const firstName = studentName?.trim().split(/\s+/)[0];
  const customStatus = studentStatusMode === 'custom' ? studentCustomStatus?.trim() : undefined;
  const StatusIcon = customStatus ? (findStatusPreset(customStatus)?.icon ?? CUSTOM_STATUS_ICON) : null;
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  // Al volver de Ajustes o de una ficha la barra se monta de nuevo: su contenido llega desde la izquierda,
  // como al volver atrás en iOS. Al abrir la app no se anima.
  const [returning] = useState(() => navbarShownBefore);
  useEffect(() => {
    navbarShownBefore = true;
  }, []);
  const tabsRef = useRef<HTMLElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);

  // Píldora activa compartida que se desliza entre pestañas. Escribe estilos directamente en el DOM
  // (sin estado) y se reubica si cambia el tamaño del dock. Solo anima transform y opacity.
  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const indicator = indicatorRef.current;
    if (!tabs || !indicator) return;

    const place = () => {
      const active = tabs.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!active || active.offsetWidth === 0) {
        indicator.style.opacity = '0';
        return;
      }
      indicator.style.width = `${active.offsetWidth}px`;
      indicator.style.height = `${active.offsetHeight}px`;
      indicator.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
      indicator.style.opacity = '1';
    };

    place();
    // La transición se activa después del primer posicionamiento para no "volar" desde la izquierda
    const frame = requestAnimationFrame(() => {
      indicator.dataset.ready = 'true';
    });
    const observer = new ResizeObserver(place);
    observer.observe(tabs);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [activeTab]);
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Fecha actual formateada en español (cambia sola al pasar la medianoche)
  const today = fromDateKey(todayKey);
  const formattedDate = today.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
  const capitalizedDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
  // Teléfonos de menos de 360 px: el día abreviado («Mié, 16 dic»)
  const shortDate = today.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

  const navItems: { id: NavTabId; label: string; icon: typeof BookOpen }[] = [
    { id: 'schedule', label: 'Horario', icon: Clock },
    { id: 'agenda', label: 'Agenda', icon: CalendarCheck },
    { id: 'courses', label: 'Materias', icon: BookOpen },
    { id: 'library', label: 'Biblioteca', icon: Library },
    { id: 'study', label: 'Estudio', icon: Brain },
  ];
  const activeNavTab = NAV_TAB_OF[activeTab];

  // Solo lleva globo lo que pide atención (vencidas y de hoy en la Agenda)
  const getBadgeCount = (id: NavTabId): number => (id === 'agenda' ? agendaDueCount : 0);

  return (
    // En todos los tamaños, pegada arriba y a todo el ancho, con solo las esquinas de abajo redondeadas
    // (antes, en PC con Suave, flotaba como cápsula y el contenido se asomaba alrededor al desplazarse)
    <header className="app-top-bar sticky top-0 z-40 rounded-b-[24px] bg-[var(--color-md-surface-container)]/95 backdrop-blur-md border-b border-[var(--color-md-outline-variant)]/35 text-[var(--color-md-on-surface)] shadow-[0_1px_2px_rgb(0_0_0/0.05),0_6px_16px_-6px_rgb(0_0_0/0.18)] transition-colors duration-200 md:soft:border-b-0 md:soft:bg-[var(--color-md-card-bg)]/95 md:soft:shadow-[0_1px_2px_rgb(0_0_0/0.06),0_10px_30px_-8px_rgb(0_0_0/0.25)]">
      <div
        // Su contenido se alinea con el de los apartados: el mismo ancho máximo centrado
        className={`w-full mx-auto px-3 sm:px-6 lg:px-8 2xl:px-10 ${NAVBAR_CONTENT_MAX_WIDTH_CLASS} ${returning ? 'top-bar-pop' : ''}`}
        style={{
          paddingLeft: 'max(1rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(1rem, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="flex items-center justify-between gap-2 xl:grid xl:grid-cols-[1fr_auto_1fr] xl:items-center h-14 sm:h-16 lg:h-[76px] xl:h-20 landscape:max-lg:h-14">
          {/* M3 Top App Bar Title & Campus Identity */}
          {/* En el teléfono (sin pestañas arriba) se encoge para dejar sitio a los botones de la derecha */}
          {/* Hasta xl (sin la rejilla de tres columnas iguales) puede encogerse, pero ocupa lo que dejan
              las pestañas y los botones, que en tableta y PC chica van solo con ícono */}
          <div className="flex items-center gap-2 min-[400px]:gap-2.5 sm:gap-3 lg:gap-3.5 min-w-0 max-md:shrink md:shrink-0 md:max-xl:shrink">
            {/* Avatar del estudiante: abre Mi perfil. El punto indica la conexión aunque el estado
                muestre una frase personalizada. */}
            <button
              type="button"
              onClick={onOpenProfile ?? onOpenSettings}
              title="Mi perfil"
              aria-label={`Abrir mi perfil (${isOnline ? 'en línea' : 'sin conexión'})`}
              className="hit-44 shrink-0 rounded-2xl transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] focus-visible:ring-offset-2"
            >
              {/* Con adorno, la foto se encoge un poco para que el sombrero o las alas quepan en la barra */}
              <AvatarWithAccessories top={topItem} back={backItem} className={`${topItem || backItem ? 'origin-bottom translate-y-0.5 scale-[0.84]' : ''} ${backItem ? 'mr-1.5' : ''}`}>
                <StudentAvatar
                  avatarUrl={studentAvatarUrl}
                  name={studentName}
                  className="w-9 h-9 sm:w-10 sm:h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 rounded-2xl shadow-xs ring-1 ring-[var(--color-md-outline-variant)]/50 dark:ring-white/10 text-sm lg:text-base"
                />
              </AvatarWithAccessories>
              <span
                aria-hidden="true"
                className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 lg:w-4 lg:h-4 rounded-full border-2 border-[var(--color-md-surface-container)] md:soft:border-[var(--color-md-card-bg)] transition-colors duration-200 ${
                  isOnline ? 'bg-[var(--color-md-success)]' : 'bg-[var(--color-md-warning)]'
                }`}
              />
            </button>

            {/* overflow-hidden: en tamaños justos la fecha no se mete debajo de las pestañas */}
            <div className="min-w-0 overflow-hidden">
              <div className="flex items-center gap-2">
                {/* Con la campana, en teléfonos angostos el título se acorta para que quepan los botones:
                    menos de 360 px dice «Agenda» y hasta 400 px va un punto más chico (ADR 044) */}
                <h1 className="max-[399px]:text-13px text-sm sm:text-15px lg:text-lg 2xl:text-xl font-extrabold tracking-tight text-[var(--color-md-on-surface)] leading-tight whitespace-nowrap truncate max-w-[200px] sm:max-w-none">
                  {firstName ? (
                    `Hola, ${firstName}`
                  ) : (
                    <>
                      <span className="max-[359px]:hidden">Agenda Universitaria</span>
                      <span className="min-[360px]:hidden">Agenda</span>
                    </>
                  )}
                </h1>
                {/* Sin la etiqueta «Campus Digital» de los monitores grandes: con la barra alineada al ancho
                    del contenido, recortaba el título */}
              </div>
              <div className="flex landscape:max-lg:hidden items-center gap-1.5 sm:gap-2 mt-0.5 text-11px sm:text-xs lg:text-13px text-[var(--color-md-on-surface-variant)] font-medium whitespace-nowrap">
                <span className="capitalize max-[359px]:hidden">{capitalizedDate}</span>
                <span className="capitalize min-[360px]:hidden">{shortDate}</span>
                <span>•</span>
                {customStatus && StatusIcon ? (
                  <span
                    className="inline-flex min-w-0 max-w-[150px] sm:max-w-[220px] items-center gap-1 rounded-full bg-[var(--color-md-primary-container)] px-2 py-px text-11px lg:text-xs font-semibold text-[var(--color-md-on-primary-container)]"
                    title={customStatus}
                  >
                    <StatusIcon className="w-3 h-3 lg:w-3.5 lg:h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate max-[399px]:sr-only">{customStatus}</span>
                  </span>
                ) : isOnline ? (
                  <span className="inline-flex items-center gap-1 text-[var(--top-online)] text-11px lg:text-xs font-semibold shrink-0">
                    <Wifi className="w-3 h-3 lg:w-3.5 lg:h-3.5" aria-hidden="true" />
                    {/* Menos de 400 px: solo el ícono (el punto de la foto también lo indica) */}
                    <span className="max-[399px]:sr-only">En línea</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[var(--top-offline)] text-11px lg:text-xs font-semibold shrink-0">
                    <WifiOff className="w-3 h-3 lg:w-3.5 lg:h-3.5" aria-hidden="true" />
                    <span className="max-[399px]:sr-only">Offline</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* M3 Primary Tabs (Desktop & Landscape Navigation Dock) */}
          <nav
            ref={tabsRef}
            role="tablist"
            aria-label="Pestañas de navegación de campus M3"
            className="relative hidden md:flex items-center justify-center gap-1 lg:gap-1.5 xl:gap-2 bg-[var(--color-md-surface-container-high)] p-1 lg:p-1.5 rounded-full shrink-0 shadow-inner xl:justify-self-center soft:bg-[var(--color-md-on-surface)]/[0.06] soft:shadow-none"
          >
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-0 rounded-full bg-[var(--top-pill)] opacity-0 shadow-xs data-[ready=true]:transition-[transform,opacity] data-[ready=true]:duration-200 data-[ready=true]:ease-out motion-reduce:transition-none"
            />
            {navItems.map((item, index) => {
              const Icon = item.icon;
              const isActive = activeNavTab === item.id;
              const badgeCount = getBadgeCount(item.id);

              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  aria-label={navTabAccessibleName(item.label, badgeCount, item.id === 'study' && studyActive)}
                  title={item.label}
                  onClick={() => onNavTabChange(item.id)}
                  onKeyDown={(e) =>
                    handleRovingKeyDown(
                      e,
                      index,
                      navItems.length,
                      (nextIndex) => {
                        onNavTabChange(navItems[nextIndex].id);
                        const tabButtons = tabsRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                        tabButtons?.[nextIndex]?.focus();
                      },
                      { vertical: false }
                    )
                  }
                  className={`group flex items-center gap-1.5 lg:gap-2 xl:gap-2.5 md:px-2.5 md:py-1.5 lg:px-3.5 lg:py-2 xl:px-4.5 xl:py-2 2xl:px-6 2xl:py-2.5 rounded-full text-xs lg:text-xs xl:text-sm 2xl:text-15px whitespace-nowrap relative z-10 transition-all duration-200 ease-out active:scale-95 cursor-pointer select-none ${
                    isActive
                      ? // La pestaña activa en la píldora de la barra (--top-pill, index.css), que resalta sobre ella
                        'text-[var(--top-on-pill)] font-bold'
                      : 'text-[var(--color-md-on-surface-variant)] hover:bg-[var(--color-md-on-surface)]/5 font-medium'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 lg:w-4.5 lg:h-4.5 xl:w-5 xl:h-5 shrink-0 transition-all duration-200 ease-out ${
                      isActive ? 'stroke-[2.4] scale-110' : 'stroke-[1.9] group-hover:scale-105 group-active:scale-95'
                    }`}
                  />
                  {/* Hasta xl (tableta y PC chica) solo la activa lleva texto; las demás, ícono, título y
                      su nombre accesible. Así caben el nombre y el estado del estudiante a la izquierda */}
                  <span className={isActive ? '' : 'md:max-xl:hidden'}>{item.label}</span>
                  {item.id === 'study' && studyActive && (
                    <span className="h-2 w-2 motion-safe:animate-pulse rounded-full bg-[var(--color-md-success)]" aria-hidden="true" />
                  )}
                  {badgeCount > 0 && (
                    <span
                      aria-hidden="true"
                      className={`ml-0.5 px-1.5 min-w-[16px] lg:min-w-[20px] h-4 lg:h-5 rounded-full text-11px lg:text-xs font-bold flex items-center justify-center transition-colors ${
                        isActive
                          ? 'bg-[var(--top-on-pill)] text-[var(--top-pill)]'
                          : 'bg-[var(--color-md-outline-variant)] text-[var(--color-md-on-surface)]'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Sala Local + Avisos + Ajustes (botones tonales). En teléfonos angostos, un poco más juntos */}
          <div className="flex items-center justify-end gap-1.5 min-[400px]:gap-2 shrink-0 xl:justify-self-end">
            {/* Tableta y PC: en el teléfono cada apartado tiene su propia búsqueda y aquí no cabe otro botón */}
            <button
              type="button"
              onClick={onOpenSearch}
              title="Buscar en toda la agenda (Ctrl + K)"
              aria-label="Buscar en toda la agenda"
              aria-keyshortcuts="Control+K"
              className="hit-44 hidden h-10 w-10 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--color-md-surface-container-high)] text-[var(--color-md-on-surface)] shadow-2xs transition-all duration-200 hover:bg-[var(--color-md-on-surface)]/20 active:scale-95 md:flex lg:h-11 lg:w-11 xl:h-12 xl:w-12 2xl:w-auto 2xl:px-5"
            >
              <Search className="h-4 w-4 text-[var(--color-md-on-surface-variant)] lg:h-5 lg:w-5" aria-hidden="true" />
              <span className="hidden text-sm font-bold 2xl:inline">Buscar</span>
            </button>
            <LocalRoomButton />
            <AlertCenterButton
              onOpenScreen={onOpenAlertsScreen}
              onOpenTarget={onOpenAlertTarget}
              onOpenNotificationSettings={onOpenNotificationSettings}
            />
            <button
              onClick={onOpenSettings}
              title="Ajustes y Personalización de la Agenda"
              aria-label="Abrir Ajustes"
              className="hit-44 flex items-center justify-center gap-2 w-10 h-10 lg:w-11 lg:h-11 xl:w-12 xl:h-12 2xl:w-auto 2xl:px-5 rounded-full bg-[var(--color-md-surface-container-high)] hover:bg-[var(--color-md-on-surface)]/20 text-[var(--color-md-on-surface)] transition-all duration-200 active:scale-95 cursor-pointer shadow-2xs group"
            >
              <div className="w-5 h-5 flex items-center justify-center text-[var(--color-md-on-surface-variant)] group-hover:rotate-90 transition-transform duration-300">
                <Settings className="w-4 h-4 lg:w-5 lg:h-5" />
              </div>
              {/* El texto, desde 2xl: con la campana, en 1280 px recortaba el título */}
              <span className="text-sm font-bold hidden 2xl:inline">
                Ajustes
              </span>
            </button>
          </div>

        </div>
      </div>
    </header>
  );
};

/** Memorizada: solo se vuelve a dibujar cuando cambian sus datos, no con cada cambio de App (decisión 58). */
export const Navbar = memo(NavbarBase);
