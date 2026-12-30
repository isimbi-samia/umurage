/** Talks to the PHP side of Umurage Hub (the api/ folder). */

/** The folder the site runs in: "/" on its own domain, "/umurage/" inside XAMPP's htdocs. */
export const BASE = new URL(document.baseURI).pathname.replace(/[^/]*$/, '');

const TOKEN_KEY = 'umurage-token';
let token: string | null = null;
try { token = localStorage.getItem(TOKEN_KEY); } catch { /* storage is switched off: stay signed in until the page closes */ }

export const hasToken = () => !!token;
export function setToken(t: string | null) {
  token = t;
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* see above */ }
}
/** Another tab signed in or out. */
export function onOtherTab(fn: () => void) {
  const h = (e: StorageEvent) => { if (e.key === TOKEN_KEY) { token = e.newValue; fn(); } };
  window.addEventListener('storage', h);
  return () => window.removeEventListener('storage', h);
}

export class ApiError extends Error {
  code: string; status: number;
  constructor(message: string, code: string, status: number) { super(message); this.name = 'ApiError'; this.code = code; this.status = status; }
}

let signedOut: () => void = () => {};
/** What to do when the server says this sign-in has ended. */
export const onSignedOut = (fn: () => void) => { signedOut = fn; };

function readAnswer(status: number, text: string) {
  let data: any = null;
  try { data = JSON.parse(text); } catch { /* handled below */ }
  if (data === null) throw new ApiError(status >= 500 || status === 200 ? 'The server had a problem. Please try again.' : 'That didn\'t work. Please try again.', 'bad_answer', status);
  if (status >= 400) {
    if (status === 401 && data.code === 'signed_out' && token) { setToken(null); signedOut(); }
    throw new ApiError(data.message || 'That didn\'t work. Please try again.', data.code || 'error', status);
  }
  return data;
}

export async function api<T = any>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${BASE}api/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body), signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(navigator.onLine === false ? 'You\'re offline. Check your connection and try again.' : 'The server can\'t be reached. Please try again.', 'offline', 0);
  }
  return readAnswer(r.status, await r.text());
}

/** Send one file. Gives the saved path, e.g. "uploads/image/2026-12/ab12.jpg". */
export function sendFile(file: Blob, name: string, onProgress?: (pct: number) => void): Promise<{ path: string; kind: string }> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${BASE}api/upload.php`);
    if (token) x.setRequestHeader('Authorization', `Bearer ${token}`);
    x.upload.onprogress = e => { if (e.lengthComputable) onProgress?.(Math.min(99, Math.round((e.loaded / e.total) * 100))); };
    x.onload = () => { try { const d = readAnswer(x.status, x.responseText); onProgress?.(100); resolve(d); } catch (e) { reject(e); } };
    x.onerror = () => reject(new ApiError('The upload stopped. Check your connection and try again.', 'offline', 0));
    const f = new FormData();
    f.append('file', file, name);
    x.send(f);
  });
}

/** Uploaded files are saved as "uploads/...", which works in whatever folder the site runs in. */
export const mediaUrl = (u?: string | null): string => (!u ? '' : u.startsWith('uploads/') ? BASE + u : u);

const MEDIA_FIELDS = ['avatar_url', 'cover_image_url', 'thumbnail_url', 'media_url', 'audio_url', 'image_url', 'file_url', 'cover_url'];
/** Give every file address in an answer its full path, so pages can use it as it is. */
export function withMedia<T>(v: T): T {
  if (Array.isArray(v)) { v.forEach(withMedia); return v; }
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v as object)) {
      const x = (v as any)[k];
      if (typeof x === 'string') { if (MEDIA_FIELDS.includes(k) && x.startsWith('uploads/')) (v as any)[k] = BASE + x; }
      else if (x && typeof x === 'object') withMedia(x);
    }
  }
  return v;
}
/** The other way round, before saving. */
export function withoutBase<T>(v: T): T {
  if (Array.isArray(v)) return v.map(withoutBase) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, typeof x === 'string' && MEDIA_FIELDS.includes(k) && x.startsWith(BASE + 'uploads/') ? x.slice(BASE.length) : k === 'item_data' ? withoutBase(x) : x])) as T;
  return v;
}
