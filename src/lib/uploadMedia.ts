import { mediaUrl, sendFile } from './api';
import type { FileCategory } from './fileValidation';

export interface MediaProcessingResult { thumbnailBlob: Blob | null; thumbnailUrl: string | null; duration: string | null }

const late = <T,>(p: Promise<T>, ms: number, otherwise: T) => Promise.race([p, new Promise<T>(r => setTimeout(() => r(otherwise), ms))]);

/** A still picture from a video, for its cover. Null when this browser can't open the video. */
export function generateVideoThumbnail(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  const work = new Promise<Blob | null>(done => {
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadedmetadata = () => { v.currentTime = Math.min(2, (v.duration || 0) * 0.25); };
    v.onseeked = () => {
      try {
        const k = Math.min(1, 1280 / (v.videoWidth || 1280)), c = document.createElement('canvas');
        c.width = Math.round((v.videoWidth || 640) * k); c.height = Math.round((v.videoHeight || 360) * k);
        c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height); c.toBlob(done, 'image/jpeg', 0.82);
      } catch { done(null); }
    };
    v.onerror = () => done(null); v.src = url;
  });
  return late(work, 12000, null).finally(() => { v.removeAttribute('src'); URL.revokeObjectURL(url); });
}

/** How long a video or sound is, as "3:07". */
export function getMediaDuration(file: Blob, kind: 'video' | 'audio'): Promise<string | null> {
  const url = URL.createObjectURL(file), el = document.createElement(kind);
  const work = new Promise<string | null>(done => {
    el.preload = 'metadata'; el.onerror = () => done(null);
    el.onloadedmetadata = () => { const d = el.duration; done(d && isFinite(d) ? `${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, '0')}` : null); };
    el.src = url;
  });
  return late(work, 8000, null).finally(() => URL.revokeObjectURL(url));
}

export async function processMediaFile(file: File, category: FileCategory): Promise<MediaProcessingResult> {
  const kind = file.type.startsWith('video/') || category === 'video' ? 'video' : category === 'audio' ? 'audio' : null;
  const [thumb, duration] = await Promise.all([kind === 'video' ? generateVideoThumbnail(file) : null, kind ? getMediaDuration(file, kind) : null]);
  return { thumbnailBlob: thumb, thumbnailUrl: thumb ? URL.createObjectURL(thumb) : null, duration };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0)} MB`;
}

/** Make large photos smaller before sending: a phone photo of 6 MB becomes about 300 KB and looks the same on the page. */
export async function shrinkPicture(file: File, max = 1920): Promise<File> {
  if (!/^image\/(jpeg|png|webp|bmp)$/.test(file.type) || file.size < 350 * 1024 || typeof createImageBitmap === 'undefined') return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    const type = file.type === 'image/jpeg' || file.type === 'image/bmp' ? 'image/jpeg' : 'image/webp';   // webp keeps see-through parts
    const blob = await new Promise<Blob | null>(r => c.toBlob(r, type, 0.84));
    if (!blob || blob.type !== type || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + (type === 'image/jpeg' ? '.jpg' : '.webp'), { type });
  } catch { return file; }
}

/** Save a file and get the address to keep with a post, profile or message. */
export async function uploadFile(file: File, onProgress?: (pct: number) => void): Promise<string> {
  const f = file.type.startsWith('image/') ? await shrinkPicture(file) : file;
  return mediaUrl((await sendFile(f, f.name || 'file', onProgress)).path);
}
