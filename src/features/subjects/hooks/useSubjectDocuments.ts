import { useCallback, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Capacitor } from '@capacitor/core';
import { WidgetBridge } from '../../../shared/plugins/widgetBridge';
import { isShareCanceled, shareText, type ShareOutcome } from '../../../shared/utils/shareText';
import {
  DOCUMENTS_CHANGED_EVENT,
  documentRepository,
} from '../repositories/documentRepository';
import type { SubjectDocumentRecord } from '../types/document';
import { extensionOf } from '../../documents/utils/fileNames';
import {
  deleteBlob,
  getBlob,
  saveBlob,
} from '../services/documentStorage';

// Se mantiene la exportación para quienes ya escuchan el evento desde aquí
export { DOCUMENTS_CHANGED_EVENT };

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export interface SubjectDocumentItem extends SubjectDocumentRecord {
  blob?: Blob;
}

/** Resultado de compartir un documento: igual que shareText, más la descarga como último recurso. */
export type DocumentShareOutcome = ShareOutcome | 'downloaded';

/** Nombre con extensión: quien lo recibe (y Android) necesita saber qué tipo de archivo es. */
function shareFileName(doc: SubjectDocumentItem): string {
  const ext = doc.fileExtension?.toLowerCase();
  if (!ext || ext === 'bin' || doc.name.toLowerCase().endsWith(`.${ext}`)) return doc.name;
  return `${doc.name}.${ext}`;
}

/**
 * Deja una dirección web lista para abrir: acepta «drive.google.com/…» sin «https://» y rechaza lo que
 * no es un enlace (espacios, sin dominio, otros protocolos).
 */
export function normalizeWebUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw || /\s/.test(raw)) return null;
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/+/, '')}`;
  try {
    const parsed = new URL(withScheme);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname.includes('.')) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/** Valor mientras llega la primera lectura: así no se confunde «aún no se leyó» con «no hay nada». */
const LOADING: SubjectDocumentItem[] = [];

export function useSubjectDocuments(subjectId?: string) {
  const allDocuments = useLiveQuery(() => documentRepository.queryAll(), [], LOADING);
  const documents = useMemo(
    () => (subjectId ? allDocuments.filter((d) => d.subjectId === subjectId) : allDocuments),
    [allDocuments, subjectId]
  );

  // Compatibilidad con llamadores que invocan reload() manualmente; useLiveQuery ya actualiza solo.
  const loadDocuments = useCallback(() => undefined, []);

  const addLocalDocument = async (
    targetSubjectId: string,
    file: File
  ): Promise<SubjectDocumentItem> => {
    const ext = extensionOf(file.name);
    const newDoc: SubjectDocumentItem = {
      id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      subjectId: targetSubjectId,
      name: file.name,
      fileExtension: ext,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      createdAt: new Date().toISOString(),
    };

    await saveBlob(newDoc.id, file);
    await documentRepository.put(newDoc);
    return newDoc;
  };

  const addExternalLink = async (
    targetSubjectId: string,
    name: string,
    url: string
  ): Promise<SubjectDocumentItem> => {
    const webUrl = normalizeWebUrl(url);
    if (!webUrl) {
      throw new Error('Esa dirección no es un enlace web. Cópiala desde el navegador, por ejemplo: https://drive.google.com/…');
    }
    const newDoc: SubjectDocumentItem = {
      id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      subjectId: targetSubjectId,
      name: name.trim(),
      fileExtension: 'url',
      mimeType: 'text/uri-list',
      createdAt: new Date().toISOString(),
      isExternalLink: true,
      externalUrl: webUrl,
    };

    await documentRepository.put(newDoc);
    return newDoc;
  };

  const openDocument = async (doc: SubjectDocumentItem) => {
    if (doc.isExternalLink && doc.externalUrl) {
      const webUrl = normalizeWebUrl(doc.externalUrl);
      if (!webUrl) throw new Error('Este enlace no tiene una dirección web válida. Elimínalo y vuelve a agregarlo.');
      window.open(webUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    const blob = await getBlob(doc.id);
    if (!blob) {
      throw new Error('Este dispositivo ya no tiene el contenido del archivo. Elimínalo y vuelve a agregarlo.');
    }

    if (Capacitor.isNativePlatform()) {
      const base64Data = await blobToBase64(blob);
      await WidgetBridge.openDocument({
        fileName: doc.name,
        base64Data,
        mimeType: doc.mimeType,
      });
      return;
    }

    if (typeof window !== 'undefined' && window.electronAPI?.openDocument) {
      const base64Data = await blobToBase64(blob);
      const res = await window.electronAPI.openDocument({
        fileName: doc.name,
        base64Data,
        mimeType: doc.mimeType,
      });
      if (res && res.success === false && res.error) {
        throw new Error(res.error);
      }
      return;
    }

    const objectUrl = URL.createObjectURL(blob);
    const tempLink = document.createElement('a');
    tempLink.href = objectUrl;
    tempLink.download = doc.name;
    tempLink.target = '_blank';
    tempLink.rel = 'noopener,noreferrer';
    document.body.appendChild(tempLink);
    tempLink.click();
    document.body.removeChild(tempLink);

    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 60000);
  };

  const shareDocument = async (doc: SubjectDocumentItem): Promise<DocumentShareOutcome> => {
    if (doc.isExternalLink && doc.externalUrl) {
      return shareText({ title: doc.name, text: `${doc.name}\n${doc.externalUrl}` });
    }

    const blob = await getBlob(doc.id);
    if (!blob) {
      throw new Error('Este dispositivo ya no tiene el contenido del archivo. Elimínalo y vuelve a agregarlo.');
    }
    const fileName = shareFileName(doc);
    const mimeType = doc.mimeType || blob.type || 'application/octet-stream';

    if (Capacitor.isNativePlatform()) {
      const base64Data = await blobToBase64(blob);
      await WidgetBridge.shareFile({ fileName, base64Data, mimeType });
      return 'shared';
    }

    const file = new File([blob], fileName, { type: mimeType });
    if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: doc.name });
        return 'shared';
      } catch (err) {
        if (isShareCanceled(err)) return 'canceled';
        console.warn('Web Share API con archivos:', err);
      }
    }

    const objectUrl = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    return 'downloaded';
  };

  /** Elimina el archivo o el enlace. Devuelve cómo deshacerlo (undefined si su contenido no se pudo leer). */
  const deleteDocument = async (docId: string): Promise<(() => Promise<void>) | undefined> => {
    const record = await documentRepository.getById(docId);
    const blob = record?.isExternalLink ? null : await getBlob(docId).catch(() => null);
    await deleteBlob(docId);
    await documentRepository.delete(docId);
    if (!record || (!record.isExternalLink && !blob)) return undefined;
    return async () => {
      if (blob) await saveBlob(docId, blob);
      await documentRepository.put(record);
    };
  };

  const getDocumentCountForSubject = useCallback(
    (subjId: string): number => allDocuments.filter((d) => d.subjectId === subjId).length,
    [allDocuments]
  );

  const reassignSubject = async (docId: string, newSubjectId: string) => {
    await documentRepository.updateSubject(docId, newSubjectId);
  };

  const renameDocument = (docId: string, name: string) => documentRepository.rename(docId, name);

  const getTotalDocumentsCount = useCallback((): number => allDocuments.length, [allDocuments]);

  return {
    documents,
    isLoading: allDocuments === LOADING,
    addLocalDocument,
    addExternalLink,
    openDocument,
    shareDocument,
    deleteDocument,
    reassignSubject,
    renameDocument,
    getDocumentCountForSubject,
    getTotalDocumentsCount,
    reload: loadDocuments,
  };
}
