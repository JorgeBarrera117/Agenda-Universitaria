import { Capacitor } from '@capacitor/core';
import { db } from '../db/AppDatabase';
import { WidgetBridge } from '../plugins/widgetBridge';
import { sanitizeNoteHtml } from './sanitizeHtml';
import { blobToDataUrl, dataUrlToBlob } from './dataUrl';
import { parseBackupPayload, type ParsedBackup } from './backupSchema';
import { describeBackup, safetyCopyName, type BackupCounts, type BackupPreview } from './backupSummary';
import { exportDocuments, prepareDocuments, replaceAllDocuments } from '../../features/subjects/services/documentStorage';
import { applySettingsBackup, collectSettingsForBackup, parseSettingsBackup } from '../../features/settings/services/settingsBackup';
import { readStoredSettings } from '../../features/settings/hooks/useAppSettings';
import type { BackupScope } from '../../features/settings/types';

export interface ExportResult {
  method: 'downloads' | 'share' | 'file-picker' | 'clipboard' | 'download';
  canceled?: boolean;
  fileName?: string;
}

export interface BackupOptions {
  /**
   * Incluir la sección Archivos (documentos de cada materia, con su contenido). La usa la
   * transferencia entre dispositivos; la copia completa también la lleva.
   */
  includeDocuments?: boolean;
  /**
   * 'full': además, el perfil (nombre, carrera, foto), los colores, el papel tapiz (con su foto) y
   * las preferencias, y los Archivos de las materias. 'data': solo los datos del semestre. Sin
   * valor: lo elegido en Ajustes → Datos y copias de seguridad (de fábrica, 'full').
   */
  scope?: BackupScope;
}

/** Lo elegido en Ajustes para las copias (de fábrica, la completa). */
export function currentBackupScope(): BackupScope {
  return readStoredSettings().backupScope ?? 'full';
}

/**
 * Genera la cadena JSON y el nombre de archivo con todos los datos del semestre actual.
 */
export async function generateBackupData(options: BackupOptions = {}): Promise<{ jsonString: string; fileName: string }> {
  const subjects = await db.subjects.toArray();
  const professors = await db.professors.toArray();
  const scheduleSlots = await db.scheduleSlots.toArray();
  const notes = await db.notes.toArray();
  const rawImages = await db.noteImages.toArray();
  const rawAudios = await db.noteAudios.toArray();
  const agendaEvents = await db.agendaEvents.toArray();
  const rawSounds = await db.agendaSounds.toArray();
  const studySessions = await db.studySessions.toArray();
  const campusCourses = await db.campusCourses.toArray();
  const campusEvents = await db.campusEvents.toArray();
  const scope = options.scope ?? currentBackupScope();
  const full = scope === 'full';
  const personal = full ? collectSettingsForBackup() : null;

  const serializedImages = await Promise.all(
    rawImages.map(async (img) => ({
      id: img.id,
      noteId: img.noteId,
      name: img.name,
      mimeType: img.mimeType,
      dataUrl: await blobToDataUrl(img.blob),
      createdAt: img.createdAt,
    }))
  );

  const serializedAudios = await Promise.all(
    rawAudios.map(async (audio) => ({
      id: audio.id,
      noteId: audio.noteId,
      name: audio.name,
      mimeType: audio.mimeType,
      durationMs: audio.durationMs,
      dataUrl: await blobToDataUrl(audio.blob),
      createdAt: audio.createdAt,
    }))
  );

  const agendaSounds = await Promise.all(
    rawSounds.map(async (sound) => ({
      id: sound.id,
      name: sound.name,
      mimeType: sound.mimeType,
      durationMs: sound.durationMs,
      createdAt: sound.createdAt,
      dataUrl: await blobToDataUrl(sound.blob),
    }))
  );

  const backupData = {
    version: 2,
    exportedAt: new Date().toISOString(),
    // 'full' = con perfil y personalización (desde 1.7.11.13)
    scope,
    data: {
      subjects,
      professors,
      scheduleSlots,
      notes,
      images: serializedImages,
      // Notas de voz (desde 1.7.10.63); los respaldos anteriores simplemente no traen esta sección
      audios: serializedAudios,
      // Agenda (desde 1.7.10.92); si falta, al restaurar no se toca la agenda actual
      agendaEvents,
      // Grabaciones para los avisos (ADR 051); si falta, al restaurar no se tocan las actuales
      agendaSounds,
      // Modo estudio; si falta (respaldo anterior), al restaurar no se toca el registro actual
      studySessions,
      // Campus virtual: cursos asociados y lo recibido. El enlace (campusConnection) es un secreto y NUNCA va aquí
      campusCourses,
      campusEvents,
      // Archivos de las materias: en la copia completa y en la transferencia. Si falta, al restaurar no se tocan.
      ...(options.includeDocuments || full ? { documents: await exportDocuments() } : {}),
      // Perfil y personalización (copia completa, desde 1.7.11.13). Si falta, al restaurar no se tocan.
      ...(personal ? { settings: personal.settings, ...(personal.wallpaperImage ? { wallpaperImage: personal.wallpaperImage } : {}) } : {}),
    },
  };

  const jsonString = JSON.stringify(backupData, null, 2);
  const fileName = `agenda_universitaria_${full ? 'copia_completa' : 'backup'}_${new Date().toISOString().split('T')[0]}.json`;
  return { jsonString, fileName };
}

/**
 * 1. Guardar directamente en la carpeta de Descargas (Download) de Android
 */
export async function saveBackupToDownloads(): Promise<{ success: boolean; fileName: string }> {
  const { jsonString, fileName } = await generateBackupData();

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await WidgetBridge.saveToDownloads({
        content: jsonString,
        fileName,
      });
      return { success: true, fileName: res.fileName || fileName };
    } catch (e) {
      console.warn('Fallo guardando en MediaStore Downloads:', e);
    }
  }

  // En el navegador, una descarga normal
  downloadJson(jsonString, fileName);
  return { success: true, fileName };
}

/**
 * 2. Compartir respaldo mediante la hoja nativa de Android (WhatsApp, Drive, Gmail, etc.)
 */
export async function shareBackup(): Promise<{ success: boolean; canceled?: boolean; copied?: boolean }> {
  const { jsonString, fileName } = await generateBackupData();

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await WidgetBridge.shareJsonFile({
        content: jsonString,
        fileName,
      });
      return { success: res.success };
    } catch (e) {
      console.warn('Fallo compartiendo archivo nativo:', e);
    }
  }

  // Fallback web: Web Share API si está disponible
  const blob = new Blob([jsonString], { type: 'application/json' });
  if (typeof navigator !== 'undefined' && 'canShare' in navigator) {
    try {
      const file = new File([blob], fileName, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Respaldo Agenda Universitaria',
          text: 'Copia de seguridad en formato JSON de la Agenda Universitaria.',
        });
        return { success: true };
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { success: false, canceled: true };
      }
    }
  }

  // Si no se puede compartir, copiar al portapapeles como respaldo seguro
  return { success: await copyBackupToClipboard(), copied: true };
}

/**
 * 3. Guardar como... eligiendo carpeta con Storage Access Framework (SAF) o File System API
 */
export async function saveBackupWithPicker(): Promise<ExportResult> {
  const { jsonString, fileName } = await generateBackupData();
  const blob = new Blob([jsonString], { type: 'application/json' });

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await WidgetBridge.exportJsonFile({
        content: jsonString,
        fileName,
      });
      if (res && res.canceled) {
        return { method: 'file-picker', canceled: true };
      }
      return { method: 'file-picker', canceled: false };
    } catch (e) {
      console.warn('Fallo en selector SAF:', e);
    }
  }

  if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
    try {
      const handle = await (window as unknown as {
        showSaveFilePicker: (options?: unknown) => Promise<{
          createWritable: () => Promise<{
            write: (data: unknown) => Promise<void>;
            close: () => Promise<void>;
          }>;
        }>;
      }).showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: 'Copia de la agenda',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return { method: 'file-picker', canceled: false };
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return { method: 'file-picker', canceled: true };
      }
    }
  }

  // Fallback si el selector no está disponible
  return saveBackupToDownloads().then((r) => ({
    method: 'downloads',
    fileName: r.fileName,
  }));
}

/**
 * 4. Copiar texto JSON completo al portapapeles (Infalible, cero permisos requeridos)
 */
export async function copyBackupToClipboard(): Promise<boolean> {
  const { jsonString } = await generateBackupData();
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(jsonString);
      return true;
    }
  } catch {
    // Continuar a fallback
  }

  // Fallback clásico con textarea oculto
  try {
    const textArea = document.createElement('textarea');
    textArea.value = jsonString;
    textArea.style.position = 'fixed';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textArea);
    return successful;
  } catch (err) {
    console.error('Error al copiar al portapapeles:', err);
    return false;
  }
}

/**
 * Función compatible retrocompatible: exporta de forma inteligente
 */
export async function exportDatabaseBackup(): Promise<ExportResult> {
  if (Capacitor.isNativePlatform()) {
    // En Android, primero intentar guardar en Descargas directamente
    try {
      const res = await saveBackupToDownloads();
      return { method: 'downloads', fileName: res.fileName };
    } catch {
      return saveBackupWithPicker();
    }
  }
  return saveBackupWithPicker();
}

export interface PreparedRestore {
  /** Qué trae la copia, para confirmarlo antes de reemplazar nada. */
  preview: BackupPreview;
  /** Reemplaza los datos actuales por los de la copia. */
  apply: () => Promise<void>;
}

/** Lo que hay ahora en este dispositivo, para compararlo con una copia. */
export async function countCurrentData(): Promise<BackupCounts> {
  const [subjects, scheduleSlots, notes, professors, agendaEvents, studySessions, documents] = await Promise.all([
    db.subjects.count(),
    db.scheduleSlots.count(),
    db.notes.count(),
    db.professors.count(),
    db.agendaEvents.count(),
    db.studySessions.count(),
    db.subjectDocuments.count(),
  ]);
  return { subjects, scheduleSlots, notes, professors, agendaEvents, studySessions, documents };
}

/** Copia completa de lo actual antes de restaurar otra encima. Devuelve dónde quedó. */
export async function saveSafetyCopy(now = new Date()): Promise<string> {
  const { jsonString } = await generateBackupData({ scope: 'full' });
  const fileName = safetyCopyName(now);
  if (Capacitor.isNativePlatform()) {
    await WidgetBridge.saveToDownloads({ content: jsonString, fileName });
    return 'Descargas';
  }
  if (window.electronAPI?.saveBackupFile) {
    await window.electronAPI.saveBackupFile({ fileName, content: jsonString });
    return 'Documentos › Agenda Universitaria › Respaldos';
  }
  downloadJson(jsonString, fileName);
  return 'Descargas';
}

function downloadJson(jsonString: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([jsonString], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** Restaura de una vez, sin preguntar: solo si quien llama ya lo confirmó. */
export async function restoreFromRawJson(rawText: string): Promise<void> {
  await (await prepareRestore(rawText)).apply();
}

/** Lee y valida la copia sin tocar nada todavía: si está dañada, falla aquí y los datos siguen igual. */
export async function prepareRestore(rawText: string): Promise<PreparedRestore> {
  let cleanText = (rawText || '').trim();

  // Eliminar Byte Order Mark (BOM) UTF-8 si está presente al inicio del archivo
  if (cleanText.charCodeAt(0) === 0xfeff) {
    cleanText = cleanText.slice(1).trim();
  }

  if (!cleanText || cleanText.length === 0) {
    throw new Error(
      'Esa copia está vacía. Revisa que sea el archivo correcto.'
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanText);
  } catch (err: unknown) {
    if (err instanceof SyntaxError) {
      throw new Error(
        'No es una copia de la agenda, o está incompleta. Tus datos no cambiaron. Si la descargaste, comprueba que terminó de bajar.'
      );
    }
    throw err;
  }

  const backup = parseBackupPayload(parsed, { sanitizeHtml: sanitizeNoteHtml, toBlob: dataUrlToBlob });
  // Archivos: se validan y convierten ANTES de borrar nada (si algo falla, no se pierde nada)
  const rawDocuments = (parsed as { data?: { documents?: unknown } }).data?.documents;
  const documents = rawDocuments === undefined ? null : prepareDocuments(rawDocuments);
  const rawData = (parsed as { data?: { settings?: unknown; wallpaperImage?: unknown } }).data;
  const personal = parseSettingsBackup(rawData?.settings, rawData?.wallpaperImage);

  return {
    preview: describeBackup(parsed, backup, documents?.metadata.length ?? null, personal !== null),
    apply: () => replaceAllData(backup, documents, personal),
  };
}

async function replaceAllData(
  backup: ParsedBackup,
  documents: ReturnType<typeof prepareDocuments> | null,
  personal: ReturnType<typeof parseSettingsBackup>
): Promise<void> {
  await db.transaction('rw', [db.subjects, db.professors, db.scheduleSlots, db.notes, db.noteImages, db.noteAudios, db.agendaEvents, db.agendaSounds, db.studySessions, db.campusCourses, db.campusEvents, db.campusNews, db.alertLog], async () => {
    await db.subjects.clear();
    await db.professors.clear();
    await db.scheduleSlots.clear();
    await db.notes.clear();
    await db.noteImages.clear();
    await db.noteAudios.clear();

    if (backup.subjects.length) await db.subjects.bulkAdd(backup.subjects);
    if (backup.professors.length) await db.professors.bulkAdd(backup.professors);
    if (backup.scheduleSlots.length) await db.scheduleSlots.bulkAdd(backup.scheduleSlots);
    if (backup.notes.length) await db.notes.bulkAdd(backup.notes);
    if (backup.images.length) await db.noteImages.bulkAdd(backup.images);
    if (backup.audios.length) await db.noteAudios.bulkAdd(backup.audios);
    // Un respaldo anterior a la Agenda no trae esta sección: la agenda actual se conserva
    if (backup.agendaEvents) {
      await db.agendaEvents.clear();
      if (backup.agendaEvents.length) await db.agendaEvents.bulkAdd(backup.agendaEvents);
      // Lo recibido del campus apunta a los eventos de la agenda: se reemplaza con ella. Un respaldo
      // anterior no lo trae: queda vacío y la próxima importación lo vuelve a enlazar sin duplicar.
      await db.campusEvents.clear();
      if (backup.campusEvents.length) await db.campusEvents.bulkPut(backup.campusEvents);
      // Las novedades hablan de la agenda que se acaba de reemplazar: la bandeja empieza de nuevo
      await db.campusNews.clear();
      // Y el historial de la campana, que apunta a las clases y actividades de antes
      await db.alertLog.clear();
    }
    if (backup.agendaSounds) {
      await db.agendaSounds.clear();
      if (backup.agendaSounds.length) await db.agendaSounds.bulkPut(backup.agendaSounds);
    }
    if (backup.studySessions) {
      await db.studySessions.clear();
      if (backup.studySessions.length) await db.studySessions.bulkAdd(backup.studySessions);
    }
    if (backup.campusCourses) {
      await db.campusCourses.clear();
      if (backup.campusCourses.length) await db.campusCourses.bulkPut(backup.campusCourses);
    }
  });

  if (documents) await replaceAllDocuments(documents);
  if (personal) applySettingsBackup(personal);
}

/** Elige la copia con el selector de Android y devuelve su texto; null si se canceló. */
export async function pickBackupText(): Promise<string | null> {
  const res = await WidgetBridge.pickAndReadJsonFile();
  return res.canceled ? null : (res.content ?? '');
}

/** El texto de una copia elegida como archivo (.json) en el navegador o en Windows. */
export async function readBackupFile(file: File): Promise<string> {
  let text = '';
  try {
    text = await file.text();
  } catch {
    text = '';
  }

  // Si file.text() devolvió vacío en algún WebView, recurrir a FileReader tradicional
  if (!text || text.trim() === '') {
    text = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as string) || '');
      reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
      reader.readAsText(file, 'UTF-8');
    });
  }

  return text;
}
