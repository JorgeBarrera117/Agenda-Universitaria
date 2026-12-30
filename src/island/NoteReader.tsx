import React, { useEffect, useRef, useState } from 'react';
import { FileDown } from 'lucide-react';
import { SubjectIcon } from '../features/subjects/components/SubjectIcon';
import { DetailAction, DetailActions, DetailChip, DetailHero, DetailIconTile } from '../shared/components/detail/DetailKit';
import { ImageZoomModal } from '../shared/components/ImageZoomModal';
import { imageSrcToPngBlob, type ImageCopyResult } from '../shared/utils/imageClipboard';
import { blobToBase64 } from './blobBase64';
import { listenToNative, postToNative, type IslandReaderInfo } from './bridge';

async function copyReaderImage(src: string): Promise<ImageCopyResult> {
  const isJpeg = /^data:image\/jpe?g;base64,/i.test(src);
  const isPng = /^data:image\/png;base64,/i.test(src);
  try {
    const base64 = isJpeg || isPng
      ? src.slice(src.indexOf(',') + 1)
      : await blobToBase64(await imageSrcToPngBlob(src));
    const requestId = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    return await new Promise(resolve => {
      const stop = listenToNative(message => {
        if (message.type !== 'imageCopied' || message.requestId !== requestId) return;
        window.clearTimeout(timer);
        stop();
        resolve({ ok: message.ok, error: message.error });
      });
      const timer = window.setTimeout(() => {
        stop();
        resolve({ ok: false, error: 'Android no respondió' });
      }, 8000);
      postToNative({ type: 'copyImage', requestId, base64, mimeType: isJpeg ? 'image/jpeg' : 'image/png' });
    });
  } catch {
    return { ok: false, error: 'no se pudo leer la imagen' };
  }
}

interface NoteReaderProps {
  info?: IslandReaderInfo;
  title: string;
  apa: boolean;
  exporting: boolean;
  onExport: () => void;
  children: React.ReactNode;
}

const READER_IMAGE = '.note-image img';

export function NoteReader({ info, title, apa, exporting, onExport, children }: NoteReaderProps) {
  const article = useRef<HTMLElement>(null);
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  useEffect(() => {
    const content = article.current;
    if (!content) return;
    const nameImageButtons = () => content.querySelectorAll<HTMLImageElement>(READER_IMAGE).forEach(image => {
      image.tabIndex = 0;
      image.setAttribute('role', 'button');
      image.setAttribute('aria-label', `Ampliar imagen: ${image.alt || 'Foto del apunte'}`);
    });
    nameImageButtons();
    const observer = new MutationObserver(nameImageButtons);
    observer.observe(content, { childList: true, subtree: true, attributes: true, attributeFilter: ['alt'] });
    return () => observer.disconnect();
  }, []);

  const openImage = (target: EventTarget | null) => {
    if (target instanceof HTMLImageElement && target.matches(READER_IMAGE)) {
      setZoom({ src: target.src, alt: target.alt || 'Foto del apunte' });
    }
  };
  return (
    <main className="mx-auto w-full max-w-3xl space-y-3 px-3 pb-8 pt-2 sm:px-6">
      <DetailHero
        color={info?.color}
        kicker={info?.categoryLabel}
        leading={<DetailIconTile color={info?.color ?? "var(--color-md-primary)"}>
          <SubjectIcon icon={info?.icon} className="h-7 w-7 text-white" />
        </DetailIconTile>}
        title={title || 'Apunte sin título'}
        chips={info && <>
          <span className="text-xs font-semibold text-[var(--color-md-on-surface-variant)]">{info.date}</span>
          {info.tags.map(tag => <DetailChip key={tag} tone="tonal">#{tag}</DetailChip>)}
        </>}
        actions={<DetailActions>
          <div className="inline-flex">
            <DetailAction variant="outlined" icon={<FileDown className="h-4 w-4" aria-hidden="true" />}
              label={exporting ? 'Preparando…' : 'Exportar'} onClick={onExport} busy={exporting} />
          </div>
        </DetailActions>}
      />
      <article
        ref={article}
        className={`${apa ? 'note-apa ' : ''}md-card w-full space-y-4 rounded-3xl border border-[var(--color-md-outline-variant)] bg-[var(--md-card-surface)] p-4 shadow-xs sm:p-8 [&_.note-image_img]:cursor-zoom-in`}
        onClick={event => openImage(event.target)}
        onKeyDown={event => {
          if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof HTMLImageElement && event.target.matches(READER_IMAGE)) {
            event.preventDefault();
            openImage(event.target);
          }
        }}
      >
        {children}
      </article>
      {zoom && <ImageZoomModal src={zoom.src} alt={zoom.alt} onCopy={copyReaderImage} onClose={() => setZoom(null)} />}
    </main>
  );
}
