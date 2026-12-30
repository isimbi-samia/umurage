/* Umurage Hub: talks to the server (the api/ folder).

   api('live.php')                          asks for something
   api('messages.php', { chat, content })   sends something
   db.from('posts').select('id, title').eq('type', 'video').order('created_at', { ascending: false }).limit(10)
                                            reads or changes a table through api/data.php. What each person may
                                            see or change is decided on the server (api/config/tables.php).
   uploadFile(file, pct => ...)             saves a file and gives its address, "uploads/..."

   When something goes wrong these throw an error whose message can be shown to people as it is. */

const Session = (() => {
  const KEY = 'umurage-token';
  let token = null;
  try { token = localStorage.getItem(KEY); } catch (e) { /* storage is off: signed in until the page closes */ }
  return {
    get token() { return token; },
    set(v) { token = v; try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* see above */ } },
    /** Another tab signed in or out. */
    onOtherTab(f) { window.addEventListener('storage', e => { if (e.key === KEY && e.newValue !== token) { token = e.newValue; f(); } }); },
  };
})();

class ApiError extends Error {
  constructor(message, code, status) { super(message); this.name = 'ApiError'; this.code = code; this.status = status; }
}

function readAnswer(status, text) {
  let data = null;
  try { data = JSON.parse(text); } catch (e) { /* handled below */ }
  if (data === null) throw new ApiError(status >= 500 || status === 200 ? 'The server had a problem. Please try again.' : 'That didn\'t work. Please try again.', 'bad_answer', status);
  if (status >= 400) {
    if (status === 401 && data.code === 'signed_out' && Session.token) document.dispatchEvent(new Event('signedout'));
    throw new ApiError(data.message || 'That didn\'t work. Please try again.', data.code || 'error', status);
  }
  return data;
}

async function api(path, body, signal) {
  let r;
  try {
    r = await fetch('api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { ...(Session.token ? { Authorization: 'Bearer ' + Session.token } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body), signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(navigator.onLine === false ? 'You\'re offline. Check your connection and try again.' : 'The server can\'t be reached. Please try again.', 'offline', 0);
  }
  return readAnswer(r.status, await r.text());
}

/* ── Tables ──
   Reads asked for at the same moment travel in one request, so a page with five lists makes one trip. */
const db = (() => {
  let waiting = [];
  const read = query => new Promise((ok, no) => {
    waiting.push({ query, ok, no });
    if (waiting.length === 1) setTimeout(async () => {
      const all = waiting; waiting = [];
      for (let i = 0; i < all.length; i += 30) {
        const some = all.slice(i, i + 30);
        try {
          const r = await api('data.php', { queries: some.map(w => w.query) });
          some.forEach((w, n) => { const a = r.results[n] || { error: { message: 'No answer.', code: 'error' } }; if (a.error) w.no(new ApiError(a.error.message, a.error.code, 400)); else w.ok(a); });
        } catch (e) { some.forEach(w => w.no(e)); }
      }
    }, 0);
  });

  class Query {
    constructor(table) { this.q = { table, op: 'select', select: '*', filters: [], or: [], order: [] }; }
    select(cols = '*') { this.q.select = cols.replace(/\s+/g, ''); return this; }
    insert(values) { this.q.op = 'insert'; this.q.values = values; return this; }
    update(values) { this.q.op = 'update'; this.q.values = values; return this; }
    delete() { this.q.op = 'delete'; return this; }
    where(col, op, value) { this.q.filters.push([col, op, value]); return this; }
    eq(c, v) { return this.where(c, 'eq', v); }
    neq(c, v) { return this.where(c, 'neq', v); }
    gt(c, v) { return this.where(c, 'gt', v); }
    gte(c, v) { return this.where(c, 'gte', v); }
    in(c, v) { return this.where(c, 'in', v); }
    /** One of these must be true: .or([['title', 'ilike', x], ['body', 'ilike', x]]) */
    or(any) { this.q.or.push(any); return this; }
    order(c, o) { this.q.order.push([c, !o || o.ascending !== false]); return this; }
    limit(n) { this.q.limit = n; return this; }
    offset(n) { this.q.offset = n; return this; }
    /** Give the first row (or null) instead of a list. */
    first() { this.one = true; return this; }
    async run() {
      const q = this.q;
      if (this.one && q.op === 'select') q.limit = 1;
      const r = q.op === 'select' ? await read(q) : await api('data.php', { op: q.op, table: q.table, values: q.values, filters: q.filters });
      return this.one ? (r.data && r.data[0]) || null : r.data || [];
    }
    then(ok, no) { return this.run().then(ok, no); }
  }
  return { from: table => new Query(table) };
})();
/** For "contains" searches: puts % around the words and keeps % and _ typed by people as they are. */
const contains = s => '%' + s.replace(/[%_\\]/g, '\\$&') + '%';

/** Give each row its person as row.author, all in one request. */
async function withAuthors(rows, key = 'user_id') {
  const ids = [...new Set(rows.map(r => r[key]).filter(Boolean))];
  const people = ids.length ? await db.from('public_profiles').select('id,username,full_name,avatar_url,verified,verified_type,role').in('id', ids) : [];
  const m = new Map(people.map(p => [p.id, p]));
  return rows.map(r => ({ ...r, author: m.get(r[key]) || { id: r[key], username: null, full_name: null, avatar_url: null, verified: false } }));
}

/* ── Remembered lists ──
   What a page showed last time is drawn at once when you come back, then checked with the server.
   Kept until the browser tab closes, and wiped when you sign out. */
const Store = {
  get(key) { try { return JSON.parse(sessionStorage.getItem('um:' + key)); } catch (e) { return null; } },
  set(key, value) {
    try { sessionStorage.setItem('um:' + key, JSON.stringify(value)); }
    catch (e) { this.clear(); }   // full: start again
  },
  drop(start = '') { try { Object.keys(sessionStorage).filter(k => k.startsWith('um:' + start)).forEach(k => sessionStorage.removeItem(k)); } catch (e) { /* storage is off */ } },
  clear() { this.drop(''); },
};
/** Draw what is remembered, ask the server, and draw again only if something changed.
    draw(data) shows it; fail(error) is only called when there is nothing to show. */
async function remembered(key, ask, draw, fail) {
  const old = Store.get(key), who = Session.token;
  if (old !== null) draw(old);
  try {
    const now = await ask(); if (Session.token !== who) return old;   // signed out while it was on its way
    if (old === null || JSON.stringify(old) !== JSON.stringify(now)) { Store.set(key, now); draw(now); }
    return now;
  } catch (e) {
    if (old === null) { if (fail) fail(e); else throw e; }
    return old;
  }
}

/* ── Files ── */
/** Send one file. Gives { path, kind }. */
function sendFile(file, name, onProgress) {
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', 'api/upload.php');
    if (Session.token) x.setRequestHeader('Authorization', 'Bearer ' + Session.token);
    x.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(Math.min(99, Math.round((e.loaded / e.total) * 100))); };
    x.onload = () => { try { ok(readAnswer(x.status, x.responseText)); } catch (e) { no(e); } };
    x.onerror = () => no(new ApiError('The upload stopped. Check your connection and try again.', 'offline', 0));
    const f = new FormData();
    f.append('file', file, name);
    x.send(f);
  });
}
/** Make large photos smaller first: a phone photo of 6 MB becomes about 300 KB and looks the same on the page. */
async function shrinkPicture(file, max = 1920) {
  if (!/^image\/(jpeg|png|webp|bmp)$/.test(file.type) || file.size < 350 * 1024 || typeof createImageBitmap === 'undefined') return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    const type = file.type === 'image/jpeg' || file.type === 'image/bmp' ? 'image/jpeg' : 'image/webp';   // webp keeps see-through parts
    const blob = await new Promise(r => c.toBlob(r, type, 0.84));
    if (!blob || blob.type !== type || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + (type === 'image/jpeg' ? '.jpg' : '.webp'), { type });
  } catch (e) { return file; }
}
async function uploadFile(file, onProgress) {
  const f = file.type.startsWith('image/') ? await shrinkPicture(file) : file;
  return (await sendFile(f, f.name || 'file', onProgress)).path;
}
const late = (work, ms) => Promise.race([work, new Promise(r => setTimeout(() => r(null), ms))]);
/** How long a video or sound is, as "3:07". */
function mediaLength(file, kind) {
  const url = URL.createObjectURL(file), el = document.createElement(kind);
  return late(new Promise(done => {
    el.preload = 'metadata'; el.onerror = () => done(null);
    el.onloadedmetadata = () => { const d = el.duration; done(d && isFinite(d) ? Math.floor(d / 60) + ':' + String(Math.floor(d % 60)).padStart(2, '0') : null); };
    el.src = url;
  }), 8000).finally(() => URL.revokeObjectURL(url));
}
/** A still picture from a video, for its cover. Null when this browser can't open the video. */
function videoCover(file) {
  const url = URL.createObjectURL(file), v = document.createElement('video');
  return late(new Promise(done => {
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadedmetadata = () => { v.currentTime = Math.min(2, (v.duration || 0) * 0.25); };
    v.onseeked = () => {
      try {
        const k = Math.min(1, 1280 / (v.videoWidth || 1280)), c = document.createElement('canvas');
        c.width = Math.round((v.videoWidth || 640) * k); c.height = Math.round((v.videoHeight || 360) * k);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.toBlob(done, 'image/jpeg', 0.82);
      } catch (e) { done(null); }
    };
    v.onerror = () => done(null); v.src = url;
  }), 12000).finally(() => { v.removeAttribute('src'); URL.revokeObjectURL(url); });
}
