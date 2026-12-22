import React, { useRef } from 'react';
import { CalendarCheck, Clock, BookOpen, Library, Brain } from 'lucide-react';
import type { TabType } from './Navbar';
import { NAV_TAB_OF, navTabAccessibleName, type NavTabId } from '../navigation/sections';
import type { NavBarShape } from '../../features/settings/types';
import { registerNavActionSlot } from './navActionSlot';
import { handleRovingKeyDown } from '../utils/keyboardNav';

interface BottomNavProps {
  activeTab: TabType;
  /** Pestaña de la barra: Horario, Materias (con Profesores) o Biblioteca (Apuntes y Archivos). */
  onNavTabChange: (tab: NavTabId) => void;
  /** Agenda: vencidas más lo de hoy. Es el único globo: los totales ya se ven en cada sección. */
  agendaDueCount?: number;
  /** Hay una sesión del modo estudio en marcha (punto en la pestaña Estudio). */
  studyActive?: boolean;
  /** Al empezar a tocar la barra: pide el código de las pestañas antes de soltar el dedo (decisión 58). */
  onNavIntent?: () => void;
  /** Cápsula flotante o acoplada abajo (Ajustes → Apariencia). */
  shape?: NavBarShape;
  /** El botón de crear del apartado va dentro de la barra, a la derecha, en vez de flotar. */
  actionInBar?: boolean;
}

/**
 * Colores del acabado Suave (ADR 021). La forma ya no depende del acabado: la elige el usuario
 * (NAV_SHAPE_CLASS), cápsula opaca y con sombra difusa o acoplada abajo. Conserva el nombre de cada pestaña (reconocer en vez de recordar, ADR 020).
 *
 * Es del mismo papel que las tarjetas, así que un contorno fino en tinta y una sombra que también sube
 * la separan del contenido que pasa por debajo (decisión 47).
 *
 * Sus colores salen de la paleta del usuario (`--soft-nav-*`, index.css): fondo de tarjeta y pestaña
 * activa en tinta. Una sombra gris oscura en claro y gris clara en oscuro la separa del contenido
 * (decisión 63). Con un color propio (Ajustes → Apariencia → Barra de abajo, decisión 64), applyNavBarColor
 * fija en línea `--nav-*` (todos los acabados) y `--soft-nav-*` (Suave); sin él, `--nav-*` no existe y
 * cada clase cae en su color de la paleta.
 */
const SOFT_NAV_CLASS =
  'soft:bg-[var(--soft-nav-fill)] soft:ring-[var(--soft-nav-ring)] soft:shadow-[shadow:var(--soft-nav-shadow)]!';

/**
 * Forma de la barra (Ajustes → Apariencia → Barra de abajo):
 * - cápsula: flota con aire alrededor, sobre el velo en degradado;
 * - acoplada: pegada al borde de abajo, a todo el ancho y con solo las esquinas de arriba redondeadas,
 *   en espejo de la barra superior.
 */
const NAV_SHAPE_CLASS: Record<NavBarShape, string> = {
  // Delgada y simétrica: la píldora queda a 7 px del borde arriba, abajo y a los lados
  capsule:
    'inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] rounded-full p-1 ring-1 ring-[var(--color-md-outline-variant)] shadow-lg',
  docked:
    'inset-x-0 bottom-0 rounded-t-[24px] border-t border-[var(--color-md-outline-variant)] px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-xs soft:border-t-0 soft:ring-1',
};

/** Cuánto crece la pestaña elegida respecto de las demás (como la nativa, hasta 2,55 veces). */
const ACTIVE_TAB_GROW = 2.55;

/**
 * Velo bajo la barra flotante: el fondo de la app sube en degradado y el contenido se desvanece antes
 * de llegar a ella, en vez de pasar pegado y confundirse. Va debajo de la barra y de los botones flotantes.
 */
const SOFT_NAV_SCRIM_CLASS =
  'pointer-events-none fixed inset-x-0 bottom-0 z-30 h-[calc(7rem+env(safe-area-inset-bottom))] bg-linear-to-t from-[var(--color-md-surface)] from-35% to-transparent md:hidden';

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onNavTabChange,
  agendaDueCount = 0,
  studyActive = false,
  onNavIntent,
  shape = 'capsule',
  actionInBar = false,
}) => {
  // Cinco pestañas (el máximo que pide Material 3): botones anchos y fáciles de tocar
  const navItems: { id: NavTabId; label: string; icon: typeof BookOpen }[] = [
    { id: 'schedule', label: 'Horario', icon: Clock },
    { id: 'agenda', label: 'Agenda', icon: CalendarCheck },
    { id: 'courses', label: 'Materias', icon: BookOpen },
    { id: 'library', label: 'Biblioteca', icon: Library },
    { id: 'study', label: 'Estudio', icon: Brain },
  ];
  const activeNavTab = NAV_TAB_OF[activeTab];

  // Solo lleva globo lo que pide atención (vencidas y de hoy en la Agenda)
  const getBadgeInfo = (id: NavTabId) => (id === 'agenda' ? { count: agendaDueCount, color: 'bg-[var(--color-md-badge)] text-[var(--color-md-on-badge)]' } : null);

  const tablistRef = useRef<HTMLDivElement>(null);
  return (
    <>
      {shape === 'capsule' && <div aria-hidden="true" className={SOFT_NAV_SCRIM_CLASS} />}
      <nav
        data-nav-layer="bottom"
        onPointerDown={onNavIntent}
        aria-label="Navegación principal móvil M3"
        className={`md:hidden fixed z-40 bg-[var(--nav-fill,var(--color-md-surface-container))] transition-colors duration-200 ${NAV_SHAPE_CLASS[shape]} ${SOFT_NAV_CLASS}`}
      >
        {/* Como la versión nativa: las pestañas en una fila, la elegida crece en una píldora con su
            nombre (las demás, solo el ícono). Si se elige, el botón de crear va a la derecha */}
        <div className="mx-auto flex max-w-[520px] items-center gap-1.5">
          <div ref={tablistRef} className="flex min-w-0 flex-1 items-center" role="tablist">
            {navItems.map((item, index) => {
              const Icon = item.icon;
              const isActive = activeNavTab === item.id;
              const badge = getBadgeInfo(item.id);

              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  aria-label={navTabAccessibleName(item.label, badge?.count ?? 0, item.id === 'study' && studyActive)}
                  onClick={() => onNavTabChange(item.id)}
                  onKeyDown={(e) =>
                    handleRovingKeyDown(
                      e,
                      index,
                      navItems.length,
                      (nextIndex) => {
                        onNavTabChange(navItems[nextIndex].id);
                        const tabButtons = tablistRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
                        tabButtons?.[nextIndex]?.focus();
                      },
                      { vertical: false }
                    )
                  }
                  style={{ flexGrow: isActive ? ACTIVE_TAB_GROW : 1 }}
                  className="group flex h-12 min-w-0 basis-0 cursor-pointer select-none items-center justify-center rounded-full px-[3px] py-[3px] transition-[flex-grow,transform] duration-200 ease-out active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-md-primary)] motion-reduce:transition-none"
                >
                  <span
                    className={`flex h-full w-full min-w-0 items-center justify-center rounded-full px-1 ${
                      // Con globo, el nombre se aparta para que no lo tape
                      badge && badge.count > 0 ? 'gap-3' : 'gap-1'
                    } transition-colors duration-200 ${
                      isActive
                        ? // Como la nativa: relleno tonal de la paleta; con color propio, el de --nav-pill
                          'bg-[var(--nav-pill,var(--color-md-primary-container))]'
                        : 'bg-transparent group-hover:bg-[var(--color-md-on-surface)]/5'
                    }`}
                  >
                    <span className="relative shrink-0">
                      <Icon
                        aria-hidden="true"
                        className={`h-5 w-5 transition-colors duration-200 ${
                          isActive
                            ? 'stroke-[2.2] text-[var(--nav-on-pill,var(--color-md-on-primary-container))]'
                            : 'stroke-[1.9] text-[var(--nav-ink-muted,var(--color-md-on-surface-variant))] soft:text-[var(--soft-nav-ink-muted)]'
                        }`}
                      />
                      {/* Sesión de estudio en marcha: punto verde */}
                      {item.id === 'study' && studyActive && (
                        <span
                          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--nav-fill,var(--color-md-surface-container))] bg-[var(--color-md-success)] motion-safe:animate-pulse soft:border-[var(--soft-nav-fill)]"
                          aria-hidden="true"
                        />
                      )}
                      {badge && badge.count > 0 && (
                        <span
                          aria-hidden="true"
                          className={`absolute -right-2.5 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-11px font-bold shadow-xs ${badge.color}`}
                        >
                          {badge.count}
                        </span>
                      )}
                    </span>
                    {isActive && (
                      <span className="truncate text-xs font-bold text-[var(--nav-on-pill,var(--color-md-on-primary-container))]">
                        {item.label}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          {/* Hueco del botón de crear del apartado (DraggableFAB se dibuja aquí); vacío, un círculo tenue */}
          {actionInBar && (
            <div
              ref={registerNavActionSlot}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full empty:bg-[var(--color-md-on-surface)]/10"
            />
          )}
        </div>
      </nav>
    </>
  );
};
