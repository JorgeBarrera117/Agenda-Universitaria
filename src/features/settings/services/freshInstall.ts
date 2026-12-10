/**
 * ¿Es la primera vez que se abre la agenda en este dispositivo? (ADR 021, decisión 46)
 *
 * Los ajustes solo se guardan cuando el estudiante cambia algo, así que su ausencia no basta: quien
 * ya usaba la agenda sin tocar Ajustes tampoco los tiene. Se miran además las marcas que deja el uso
 * normal: el aviso «Lo nuevo» cerrado, la pregunta de notificaciones de Windows y la ventana de
 * permisos del primer inicio (que desde la 1.7.11.13 marca también las instalaciones anteriores).
 */
const EARLIER_USE_KEYS = ['agenda_last_seen_version', 'agenda_desktop_notification_asked', 'agenda_permissions_intro_v1'];

/**
 * Marca de que los ajustes guardados los puso la primera instalación (el estilo «Papel y tinta»)
 * y no el estudiante. La ventana de permisos la usa para no confundirla con una instalación anterior.
 */
export const SEEDED_SETTINGS_KEY = 'agenda_settings_seeded_v1';

/**
 * Tras «Restablecer la app», evita volver a sembrar materias y apuntes de ejemplo al recargar:
 * la agenda queda vacía y con el aspecto de instalación nueva (no está en EARLIER_USE_KEYS).
 */
export const SKIP_DEMO_SEED_KEY = 'agenda_skip_demo_seed_v1';

export function isFreshInstall(): boolean {
  try {
    return !EARLIER_USE_KEYS.some((key) => localStorage.getItem(key) !== null);
  } catch {
    // Sin almacenamiento no se puede saber: se trata como instalación anterior (no cambia nada)
    return false;
  }
}
