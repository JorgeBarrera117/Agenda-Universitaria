import React from 'react';
import { CalendarCheck, Clock, BookOpen, Library, Brain } from 'lucide-react';
import type { TabType } from './Navbar';
import { NAV_TAB_OF, navTabAccessibleName, type NavTabId } from '../navigation/sections';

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
}

/**
 * Acabado Suave (ADR 021): la barra se despega del borde y flota en cápsula sobre el papel tapiz,
 * opaca y con sombra difusa. Conserva el nombre de cada pestaña (reconocer en vez de recordar, ADR 020).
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
  'soft:border-t-0 soft:bg-[var(--soft-nav-fill)] soft:ring-1 soft:ring-[var(--soft-nav-ring)] soft:shadow-[shadow:var(--soft-nav-shadow)]!';

/**
 * Borrador: el mismo trato que la barra superior, en espejo. Pegada al borde de abajo, a todo el
 * ancho y con solo las esquinas de arriba redondeadas (antes flotaba como cápsula con aire alrededor).
 */
const DOCKED_NAV_CLASS = 'rounded-t-[24px]';

/**
 * Velo bajo la barra flotante: el fondo de la app sube en degradado y el contenido se desvanece antes
 * de llegar a ella, en vez de pasar pegado y confundirse. Va debajo de la barra y de los botones flotantes.
 */
const SOFT_NAV_SCRIM_CLASS =
  'pointer-events-none fixed inset-x-0 bottom-0 z-30 hidden h-[calc(7rem+env(safe-area-inset-bottom))] bg-linear-to-t from-[var(--color-md-surface)] from-35% to-transparent';

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onNavTabChange,
  agendaDueCount = 0,
  studyActive = false,
  onNavIntent,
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
  const getBadgeInfo = (id: NavTabId) => (id === 'agenda' ? { count: agendaDueCount, color: 'bg-[#BA1A1A] text-white' } : null);

  return (
    <>
      <div aria-hidden="true" className={SOFT_NAV_SCRIM_CLASS} />
      <nav
        onPointerDown={onNavIntent}
        aria-label="Navegación principal móvil M3"
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--nav-fill,var(--color-md-surface-container))] border-t border-[var(--color-md-outline-variant)] px-1 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] shadow-xs transition-colors duration-200 ${DOCKED_NAV_CLASS} ${SOFT_NAV_CLASS}`}
      >
        <div className="flex items-center justify-between max-w-lg mx-auto" role="tablist">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeNavTab === item.id;
            const badge = getBadgeInfo(item.id);

            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={navTabAccessibleName(item.label, badge?.count ?? 0, item.id === 'study' && studyActive)}
                onClick={() => onNavTabChange(item.id)}
                className="flex-1 flex flex-col items-center justify-center min-w-0 py-0.5 rounded-2xl transition-transform duration-150 ease-out active:scale-95 cursor-pointer select-none group focus:outline-none"
              >
                {/* M3 Active Indicator Pill (Expansión horizontal elástica desde el centro) */}
                <div className="relative w-13 sm:w-15 h-7 sm:h-8 rounded-full flex items-center justify-center">
                  {/* Capa de Píldora Animada (GPU transform: scaleX + opacity) */}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-0 rounded-full bg-[var(--nav-pill,var(--color-md-accent-container))] soft:bg-[var(--soft-nav-pill)] transition-[transform,opacity] duration-200 ease-out ${
                      isActive
                        ? 'scale-x-100 scale-y-100 opacity-100 shadow-2xs'
                        : 'scale-x-[0.35] scale-y-75 opacity-0 group-hover:opacity-25 group-hover:scale-x-75 group-active:opacity-45 group-active:scale-x-90'
                    }`}
                  />

                  <Icon
                    className={`relative z-10 w-4 h-4 sm:w-5 sm:h-5 transition-all duration-200 ease-out ${
                      isActive
                        ? 'stroke-[2.4] scale-110 -translate-y-[0.5px] text-[var(--nav-on-pill,var(--color-md-on-accent-container))] soft:text-[var(--soft-nav-on-pill)]'
                        : 'stroke-[1.8] scale-100 translate-y-0 text-[var(--nav-ink-muted,var(--color-md-on-surface-variant))] soft:text-[var(--soft-nav-ink-muted)] group-active:scale-95'
                    }`}
                  />

                  {/* Sesión de estudio en marcha: punto verde */}
                  {item.id === 'study' && studyActive && (
                    <span
                      className="absolute -top-0.5 right-1 z-20 h-2.5 w-2.5 motion-safe:animate-pulse rounded-full border-2 border-[var(--nav-fill,var(--color-md-surface-container))] soft:border-[var(--soft-nav-fill)] bg-[#2E7D32]"
                      aria-hidden="true"
                    />
                  )}

                  {/* M3 Badges */}
                  {badge && badge.count > 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute -top-1 -right-0.5 z-20 px-1 min-w-4 h-4 rounded-full text-11px font-bold ${badge.color} flex items-center justify-center shadow-xs transition-transform duration-200 ease-out ${
                        isActive ? 'scale-105' : 'scale-100'
                      }`}
                    >
                      {badge.count}
                    </span>
                  )}
                </div>

                {/* M3 Label text */}
                <span
                  className={`text-11px tracking-[0.1px] mt-0.5 sm:mt-1 transition-all duration-200 ease-out leading-tight truncate max-w-full px-0.5 ${
                    isActive
                      ? 'font-bold text-[var(--nav-ink,var(--color-md-on-surface))] soft:text-[var(--soft-nav-ink)] translate-y-0 opacity-100'
                      : 'font-medium text-[var(--nav-ink-muted,var(--color-md-on-surface-variant))] soft:text-[var(--soft-nav-ink-muted)] opacity-85 group-hover:opacity-100'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
