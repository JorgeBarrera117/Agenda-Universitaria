import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import Dexie from 'dexie';
import { db } from '../../../shared/db/AppDatabase';
import { CampusSync } from '../../../shared/plugins/campusSync';
import { WidgetBridge } from '../../../shared/plugins/widgetBridge';
import { clearAllDocumentsDatabase } from '../../subjects/services/documentStorage';
import { SKIP_DEMO_SEED_KEY } from './freshInstall';

/**
 * Restablece la aplicación a un estado limpio (como recién instalada, sin datos de ejemplo) en
 * navegador web/PWA, Windows (Electron) y Android (Capacitor).
 *
 * Borra:
 * - Todas las tablas de AgendaUniversitariaDB (materias, docentes, horario, agenda, apuntes,
 *   imágenes, notas de voz, sesiones de estudio, Sala Local y todo lo del Campus virtual).
 * - La base AgendaDocsCacheDB con los binarios de Archivos.
 * - Todo localStorage y sessionStorage (ajustes, tema, perfil, papel tapiz propio, bloqueo PIN).
 * - En Android: revisión en segundo plano del Campus (WorkManager), avisos locales, temporizador
 *   y widgets de pantalla de inicio.
 * - En Windows (Electron): recordatorios en memoria, servidor MCP, Sala Local y permisos locales.
 *
 * Las copias de seguridad exportadas fuera de la app (Descargas / Documentos) NO se tocan.
 */
export async function resetAllAppData(): Promise<void> {
  // 1. Limpieza de servicios y preferencias nativas por plataforma (best-effort)
  if (Capacitor.isNativePlatform()) {
    try {
      await CampusSync.configure({ url: null });
    } catch {
      // Puede no haber estado configurado
    }
    try {
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({ notifications: pending.notifications });
      }
    } catch {
      // Sin permiso o sin avisos pendientes
    }
    try {
      await WidgetBridge.resetAppData();
    } catch {
      // Continuamos igualmente con el borrado de IndexedDB y localStorage
    }
  }

  if (window.electronAPI?.resetAppData) {
    try {
      await window.electronAPI.resetAppData();
    } catch {
      // Continuamos igualmente con el borrado local
    }
  }

  // 2. Vaciar y eliminar AgendaUniversitariaDB (vaciar primero garantiza borrado aunque otra pestaña bloquee delete)
  try {
    await db.transaction('rw', db.tables, async () => {
      await Promise.all(db.tables.map((table) => table.clear()));
    });
  } catch {
    // Si la base ya estaba cerrada o corrupta, pasamos directo a eliminarla
  }
  db.close();
  try {
    await Dexie.delete('AgendaUniversitariaDB');
  } catch {
    // Ya quedó vacía en el paso anterior
  }

  // 3. Vaciar y eliminar AgendaDocsCacheDB (binarios de la sección Archivos)
  await clearAllDocumentsDatabase();

  // 4. Limpiar almacenamiento del navegador y marcar que no se re-siembren datos de muestra
  try {
    localStorage.clear();
    localStorage.setItem(SKIP_DEMO_SEED_KEY, '1');
  } catch {
    // Entornos sin localStorage
  }
  try {
    sessionStorage.clear();
  } catch {
    // Entornos sin sessionStorage
  }

  // 5. Recargar la app limpia para reconstruir estado en memoria y tema de fábrica
  window.location.reload();
}
