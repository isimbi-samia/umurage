/* Umurage Hub: the small parts every page uses to put things on the screen. */

/* ── Safe HTML ──
   Always build HTML with html`...`. Everything put in with ${ } is made harmless first, so words typed by
   people can never run as code on someone else's screen:
       show('#list', html`<p>${post.title}</p>`)
   Pieces made with html`` can be put inside each other, and lists of them too. null and false show nothing. */
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const CODES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };
const esc = v => String(v).replace(/[&<>"'`]/g, c => CODES[c]);
const piece = v => (v === null || v === undefined || v === false || v === true ? '' : v instanceof Html ? v.s : Array.isArray(v) ? v.map(piece).join('') : esc(v));
function html(parts, ...values) { let s = parts[0]; values.forEach((v, i) => { s += piece(v) + parts[i + 1]; }); return new Html(s); }
/** An address from the database, for href and src: only web addresses and our own uploads, never "javascript:". */
const safeUrl = u => (typeof u === 'string' && /^(https?:\/\/|uploads\/|blob:)/i.test(u.trim()) ? u.trim() : '');

const $ = (what, inside = document) => (typeof what === 'string' ? inside.querySelector(what) : what);
const $$ = (what, inside = document) => [...inside.querySelectorAll(what)];
/** Put HTML in an element. */
function show(where, content) { const el = $(where); if (el) { el.innerHTML = piece(content); tidy(el); } return el; }
/** Make one element from HTML. */
function make(content) { const b = document.createElement('template'); b.innerHTML = piece(content).trim(); return b.content.firstElementChild; }

/** Show a list and touch only the rows that changed, so a video keeps playing and an open menu stays open.
    draw(item) gives one element; same(item) is what has to change before the row is drawn again. */
function showList(where, items, draw, { key = x => x.id, same } = {}) {
  const box = $(where); if (!box) return;
  const old = new Map([...box.children].filter(c => c._key !== undefined).map(c => [c._key, c]));
  const now = items.map(x => {
    const k = String(key(x)), before = old.get(k), sig = same ? JSON.stringify(same(x)) : null;
    if (before && same && before._same === sig) return before;
    const code = piece(draw(x));
    if (before && !same && before._same === code) return before;
    const el = make(new Html(code)); el._key = k; el._same = same ? sig : code; el._fresh = true;
    if (before) el.classList.add('still');   // a changed row doesn't fade in again
    return el;
  });
  const keep = new Set(now);
  [...box.children].forEach(c => { if (!keep.has(c)) c.remove(); });
  now.forEach((el, i) => { if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null); if (el._fresh) { el._fresh = false; tidy(el); } });
}

/* Things to do with everything that is put on the page (see "Read more" below and the follow buttons in app.js). */
const tidiers = [];
const onShow = f => tidiers.push(f);
const tidy = el => tidiers.forEach(f => f(el));

/* ── What buttons do ──
   <button data-act="like" data-id="...">   runs   Actions.like(button, event)
   A problem is shown as a message at the top of the screen. */
const Actions = {};
let early = null, pageReady = false;   // a button pressed before the page's own script was ready is pressed again as soon as it is
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-act]');
  if (!pageReady && !(el && Actions[el.dataset.act])) early = e.target.closest && e.target.closest('main button, .modal button');
  if (!el || el.disabled) return;
  const f = Actions[el.dataset.act];
  if (!f) return;
  if (el.tagName === 'A') { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); }
  Promise.resolve().then(() => f(el, e)).catch(x => { console.error(x); toast.error(x.message); });
});
const playEarly = () => { const el = early; early = null; pageReady = true; if (el && el.isConnected) el.click(); };
/* Forms are sent by the scripts, never by the browser itself (it would put what was typed in the address). */
document.addEventListener('submit', e => e.preventDefault());

/* ── Pictures and signs ── */
/** An icon from assets/img/icons.svg. */
const icon = (name, cls = '') => html`<svg class="icon ${cls}" aria-hidden="true"><use href="assets/img/icons.svg#${name}"></use></svg>`;
const spinner = html`<svg class="icon spin" aria-hidden="true"><use href="assets/img/icons.svg#loader-circle"></use></svg>`;

const TONES = ['#8a5b0c', '#7a3b1d', '#4f5d2f', '#2f5d56', '#5b3a6b', '#8c3b3b', '#3a4f7a', '#6b5230'];
/** A picture with someone's initials, drawn here so no name is sent to another website. */
function initials(name) {
  const n = (name || 'U').trim() || 'U';
  const letters = n.split(/[\s_.@-]+/).filter(Boolean).slice(0, 2).map(w => Array.from(w)[0]).join('').toUpperCase().replace(/[<>&"']/g, '') || 'U';
  let h = 0; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${TONES[h % TONES.length]}"/><text x="32" y="33" dy=".34em" text-anchor="middle" font-family="system-ui,sans-serif" font-size="25" font-weight="600" fill="#fff8ea">${letters}</text></svg>`);
}
/** Someone's round picture. size: xs 28, sm 34, md 42, lg 50, xl 72, xxl 96. */
const avatar = (person, size = 'md', online = false) => html`<span class="avatar avatar-${size}"><img src="${safeUrl(person && person.avatar_url) || initials(nameOf(person))}" data-initials="${nameOf(person)}" alt="" loading="lazy" decoding="async">${online && html`<span class="online" title="Online now"></span>`}</span>`;
const badge = p => p && p.verified && html`<span class="verified" title="${p.verified_type ? 'Verified: ' + p.verified_type : 'Verified'}">${icon('badge-check')}</span>`;
/** A picture that fades in, and says so when it can't be shown. hide: leave it out instead. */
const picture = (src, alt = '', cls = '', hide = false) => { const u = safeUrl(src); return u && html`<div class="pic wait ${cls}" ${hide ? new Html('data-hide') : ''}><img src="${u}" alt="${alt || ''}" loading="lazy" decoding="async"></div>`; };
document.addEventListener('load', e => { const p = e.target.closest && e.target.closest('.pic.wait'); if (p) p.classList.remove('wait'); }, true);
document.addEventListener('error', e => {
  const img = e.target; if (!img || img.tagName !== 'IMG') return;
  if (img.dataset.initials !== undefined) { const s = initials(img.dataset.initials); if (img.src !== s) img.src = s; return; }
  const p = img.closest('.pic');
  if (!p) { if (img.hasAttribute('data-hide')) img.remove(); return; }
  if (p.hasAttribute('data-hide')) p.remove();
  else { p.classList.remove('wait'); p.innerHTML = html`<div class="pic-gone">${icon('image-off')}<span>This picture is no longer available</span></div>`; }
}, true);

/* ── Dates, numbers and names, written the same way everywhere ── */
function timeAgo(date) {
  if (!date) return '';
  const s = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  if (s < 7 * 86400) return Math.floor(s / 86400) + 'd ago';
  const d = new Date(date);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
}
function dayLabel(date) {
  const d = new Date(date), now = new Date(), y = new Date(); y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}
const clock = date => new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
function count(n) {
  const x = n || 0;
  if (x < 1000) return String(x);
  if (x < 1e6) return (x / 1000).toFixed(x < 10000 ? 1 : 0).replace(/\.0$/, '') + 'K';
  return (x / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
}
const plural = (n, one, many = one + 's') => count(n) + ' ' + (n === 1 ? one : many);
const money = (n, currency = 'RWF') => Math.round(n).toLocaleString('en-US') + ' ' + currency;
const nameOf = p => (p && (p.full_name || p.username)) || 'Umurage member';
const fileSize = b => (b < 1024 ? b + ' bytes' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB');
const profileLink = id => 'profile.html?user=' + encodeURIComponent(id);

/** Share a page: the phone's own share window, or the link is copied. Gives 'shared', 'copied' or 'no'. */
async function share(page, title) {
  const url = new URL(page, document.baseURI).href;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ title, url }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'no'; }
  }
  const copied = await copyText(url);
  if (copied) toast.ok('Link copied.'); else toast.info(url);
  return copied ? 'copied' : 'no';
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* no clipboard on plain http: use the old way */ }
  const a = document.createElement('textarea'); a.value = text; a.className = 'offscreen'; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* not possible here */ }
  a.remove(); return ok;
}

/* ── The address ── */
const param = name => new URLSearchParams(location.search).get(name) || '';
/** Change the address without loading the page again: setParams({ q: 'inyambo', page: '' }). push: Back returns to the old one. */
function setParams(values, push = false) {
  const u = new URL(location.href);
  for (const [k, v] of Object.entries(values)) if (v) u.searchParams.set(k, v); else u.searchParams.delete(k);
  if (u.href !== location.href) history[push ? 'pushState' : 'replaceState'](null, '', u);
}

/* ── Messages at the top of the screen ── */
const toast = (() => {
  function say(text, kind) {
    let box = $('#toasts');
    if (!box) { box = make(html`<div id="toasts" class="toasts" role="status" aria-live="polite"></div>`); document.body.append(box); }
    const el = make(html`<div class="toast toast-${kind}">${icon(kind === 'ok' ? 'check' : kind === 'error' ? 'circle-alert' : 'info')}<span>${text}</span></div>`);
    box.append(el);
    while (box.children.length > 3) box.firstChild.remove();
    const go = () => { el.classList.add('leaving'); setTimeout(() => el.remove(), 250); };
    el.addEventListener('click', go); setTimeout(go, kind === 'error' ? 6000 : 3500);
  }
  return { ok: m => say(m, 'ok'), error: m => say(m || 'That didn\'t work.', 'error'), info: m => say(m, 'info'),
    /** Shown on the next page that opens. */
    later: (m, kind = 'ok') => { try { sessionStorage.setItem('umurage-say', JSON.stringify([m, kind])); } catch (e) { /* not shown */ } },
    shown: () => { try { const x = JSON.parse(sessionStorage.getItem('umurage-say')); sessionStorage.removeItem('umurage-say'); if (x) say(x[0], x[1]); } catch (e) { /* nothing kept */ } } };
})();

/* ── While waiting, when empty, when it failed ── */
const times = (n, x) => Array.from({ length: n }, () => x);
const bone = cls => html`<span class="bone ${cls}"></span>`;
const waitingPosts = (n = 3) => html`<div class="stack-5" aria-busy="true" aria-label="Loading">${times(n, html`<div class="card pad"><div class="row gap-3">${bone('bone-round')}<div class="grow">${bone('w-40')}${bone('w-25 thin')}</div></div>${bone('w-75 mt-4')}${bone('thin')}${bone('bone-pic')}</div>`)}</div>`;
const waitingRows = (n = 5) => html`<div aria-busy="true" aria-label="Loading">${times(n, html`<div class="row gap-3 pad-3">${bone('bone-round')}<div class="grow">${bone('w-50')}${bone('w-75 thin')}</div></div>`)}</div>`;
const waitingCards = (n = 6, cls = 'grid-3') => html`<div class="${cls}" aria-busy="true" aria-label="Loading">${times(n, html`<div class="card clip">${bone('bone-top')}<div class="pad">${bone('w-75')}${bone('w-50 thin')}</div></div>`)}</div>`;
const empty = ({ sign, title, text, action, plain }) => html`<div class="empty ${plain ? '' : 'card'}"><div class="empty-sign">${icon(sign, 'i-24')}</div><h3>${title}</h3>${text && html`<p>${text}</p>`}${action && html`<div class="empty-act">${action}</div>`}</div>`;
/** Something didn't load. again: the data-act of the button that tries once more. */
const failed = (error, again = 'retry', title = 'This didn\'t load') => html`<div class="empty card" role="alert"><div class="empty-sign bad">${icon('circle-alert', 'i-24')}</div><h3>${title}</h3><p>${(error && error.message) || 'Please try again.'}</p>${again && html`<div class="empty-act"><button class="btn" data-act="${again}">${icon('refresh-cw')} Try again</button></div>`}</div>`;

/* ── Long text, cut after a few lines, with a button to open the rest ── */
const readMore = (text, lines = 4, cls = '') => html`<div class="more"><p class="more-text ${cls}" style="--lines:${lines}">${text}</p><button type="button" class="link" data-act="more" aria-expanded="false" ${String(text).length > 420 ? '' : new Html('hidden')}>Read more</button></div>`;
Actions.more = b => { const box = b.closest('.more'), open = box.classList.toggle('open'); b.textContent = open ? 'Show less' : 'Read more'; b.setAttribute('aria-expanded', open); };
onShow(el => $$('.more:not(.open)', el).forEach(m => { const p = m.firstElementChild; if (p.clientHeight) m.lastElementChild.hidden = p.scrollHeight <= p.clientHeight + 4; }));

/* ── A button that is working ── */
/** const done = busy(button, 'Saving');  ...  done(); */
function busy(button, text) {
  if (!button) return () => {};
  const was = button.innerHTML, off = button.disabled;
  const say = x => { button.innerHTML = html`${spinner} ${x || button.textContent.trim()}`; };
  button.disabled = true; say(text);
  const done = () => { button.innerHTML = was; button.disabled = off; };
  done.say = say;
  return done;
}

/* ── Windows over the page ──
   Written in the page as <div class="modal-back" id="addWindow" hidden><div class="modal">...</div></div>,
   opened with Modal.open('addWindow') or a button with data-act="open" data-window="addWindow".
   A sheet from the bottom on phones, centred on computers. Closes with Escape, the X or a tap outside. */
const Modal = (() => {
  const stack = [];
  const inside = m => $$('button, a[href], input, select, textarea, [tabindex="0"]', m).filter(x => !x.disabled && !x.hidden && x.offsetParent !== null);
  function open(which) {
    const m = typeof which === 'string' ? document.getElementById(which) : which;
    if (!m || stack.some(s => s.m === m)) return m;
    stack.push({ m, before: document.activeElement });
    m.hidden = false; document.body.classList.add('modal-on');
    const box = m.querySelector('.modal'); box.tabIndex = -1; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    const title = m.querySelector('.modal-title'); if (title) box.setAttribute('aria-label', title.textContent);
    ($('[autofocus]', m) || box).focus();
    tidy(m);
    return m;
  }
  function close(which) {
    const m = which === undefined ? (stack[stack.length - 1] || {}).m : typeof which === 'string' ? document.getElementById(which) : which;
    const i = stack.findIndex(s => s.m === m); if (i < 0) return;
    const [s] = stack.splice(i, 1);
    m.hidden = true; if (!stack.length) document.body.classList.remove('modal-on');
    if (s.before && s.before.isConnected && s.before.focus) s.before.focus({ preventScroll: true });
    m.dispatchEvent(new Event('modalclose'));
    if (m._once) m.remove();
  }
  /** The person closed it. A window that is saving stays open. */
  const leave = m => { if (m && !m.classList.contains('working')) close(m); };
  /** Make a window from a script. onClose runs when it closes. */
  function make1({ title, text, body, foot, wide, onClose }) {
    const m = make(html`<div class="modal-back" hidden><div class="modal ${wide ? 'modal-wide' : ''}"><div class="modal-head"><div class="grow">${title && html`<h2 class="modal-title">${title}</h2>`}${text && html`<p class="modal-text">${text}</p>`}</div><button type="button" class="btn-icon" data-act="close" aria-label="Close">${icon('x')}</button></div><div class="modal-body">${body}</div>${foot && html`<div class="modal-foot">${foot}</div>`}</div></div>`);
    m._once = true; if (onClose) m.addEventListener('modalclose', onClose);
    document.body.append(m); return open(m);
  }
  document.addEventListener('mousedown', e => { if (e.target.classList && e.target.classList.contains('modal-back')) leave(e.target); });
  document.addEventListener('keydown', e => {
    const top = stack[stack.length - 1]; if (!top) return;
    if (e.key === 'Escape') { e.preventDefault(); leave(top.m); }
    if (e.key !== 'Tab') return;
    const f = inside(top.m); if (!f.length) return;
    const box = top.m.querySelector('.modal'), at = document.activeElement;
    if (e.shiftKey && (at === f[0] || at === box)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (at === f[f.length - 1] || !top.m.contains(at))) { e.preventDefault(); f[0].focus(); }
  });
  Actions.open = b => open(b.dataset.window);
  Actions.close = b => leave(b.closest('.modal-back'));
  return { open, close, make: make1, get any() { return stack.length > 0; } };
})();

/** Ask before something that can't be undone. run() does it; the window waits for it and closes when it worked. */
function askFirst({ title, text, yes = 'Delete', run }) {
  const m = Modal.make({ title, text, foot: html`<button type="button" class="btn btn-quiet" data-act="close">Cancel</button><button type="button" class="btn btn-danger" data-yes>${yes}</button>` });
  $('.modal-body', m).remove();
  $('[data-yes]', m).addEventListener('click', async e => {
    const done = busy(e.currentTarget); m.classList.add('working');
    try { await run(); m.classList.remove('working'); Modal.close(m); } catch (x) { toast.error(x.message); m.classList.remove('working'); done(); }
  });
}

/* ── Forms ── */
/** What was typed: { title: '...', ... }, with spaces at the ends removed (not in passwords). */
const typed = form => Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, /password/.test(k) ? v : v.trim()]));
/** Send a form: shows that it is working, and what went wrong under the fields.
    onSend(form, { title: 'New song', ... }, say) */
function onSend(form, run, working) {
  form = $(form); if (!form) return;
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (form._busy) return; form._busy = true;
    const button = e.submitter || $('button:not([type="button"])', form) || $(`button[form="${form.id}"]`), back = form.closest('.modal-back');
    formError(form, ''); const done = busy(button, working); if (back) back.classList.add('working');
    try { await run(typed(form), done.say); } catch (x) { if (!(x instanceof ApiError) && !x.plain) console.error(x); formError(form, x.message, x.code); }
    form._busy = false; done(); if (back) back.classList.remove('working');
    form.dispatchEvent(new Event('input'));   // the button may have to stay off (see needs)
  });
}
/** A problem to show as it is: throw problem('Choose a picture first.') */
const problem = (message, code = '') => Object.assign(new Error(message), { plain: true, code });
function formError(form, message, field) {
  $$('.bad-field', form).forEach(x => x.classList.remove('bad-field')); $$('.field-error', form).forEach(x => x.remove());
  let box = $('.form-error', form);
  if (!message) { if (box) box.remove(); return; }
  const input = field && /^[\w-]+$/.test(field) ? $(`input[name="${field}"], select[name="${field}"], textarea[name="${field}"]`, form) : null, label = input && input.closest('.fld');
  if (label) { label.classList.add('bad-field'); label.append(make(html`<span class="field-error" role="alert">${message}</span>`)); input.focus(); return; }
  if (!box) { box = make(html`<p class="form-error" role="alert"></p>`); const last = $('[data-errors]', form); if (last) last.append(box); else form.append(box); }
  box.textContent = message; if (box.scrollIntoView) box.scrollIntoView({ block: 'nearest' });
}
/** Keep the button off until these fields are filled: needs(form, ['title', 'body']) */
function needs(form, names, also = () => true) {
  form = $(form); const button = $('button:not([type="button"])', form) || $(`button[form="${form.id}"]`);
  const check = () => { if (!form._busy) button.disabled = !names.every(n => form.elements[n] && (form.elements[n].type === 'checkbox' ? form.elements[n].checked : form.elements[n].value.trim())) || !also(form); };
  form.addEventListener('input', check); form.addEventListener('change', check); check(); return check;
}
/** Passwords get a button to see what you type. */
onShow(el => $$('input[type="password"]:not([data-eye])', el).forEach(i => {
  i.dataset.eye = '1';
  const box = document.createElement('span'); box.className = 'with-eye'; i.replaceWith(box); box.append(i);
  box.append(make(html`<button type="button" class="btn-icon" data-act="eye" aria-label="Show password">${icon('eye')}</button>`));
}));
Actions.eye = b => { const i = b.previousElementSibling, on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); show(b, icon(on ? 'eye-off' : 'eye')); };
/** How strong a password is, in words, under <input data-strength>. The server has the final say. */
onShow(el => $$('input[data-strength]:not([data-watched])', el).forEach(i => {
  i.dataset.watched = '1'; const bar = make(html`<span class="strength" hidden><i></i><i></i><i></i><b></b></span>`); (i.closest('.with-eye') || i).after(bar);
  i.addEventListener('input', () => {
    const v = i.value, n = v.length < 8 ? 0 : 1 + Number(v.length >= 12) + Number(/[^a-z]/i.test(v) && /[a-z]/i.test(v));
    bar.hidden = !v; bar.dataset.level = n; bar.lastElementChild.textContent = ['At least 8 characters', 'Easy to guess', 'Good', 'Strong'][n];
  });
}));
/** The choices in a list: <select data-options="districts"> takes them from Lists (lists.js). */
const options = (list, chosen) => list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return html`<option value="${v}" ${v === chosen ? new Html('selected') : ''}>${l}</option>`; });
onShow(el => $$('select[data-options]', el).forEach(s => { const l = Lists[s.dataset.options]; if (l && !s.options.length) s.innerHTML = piece(options(l, s.dataset.value)); }));

/** A switch: <button class="switch" role="switch" aria-checked="true">. */
const switchButton = (label, on, data = '') => html`<button type="button" class="switch" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${label}" ${data}><span></span></button>`;

/** A search box that waits until you pause: searchBox('#find', words => ...). In the page: <div class="search" id="find"><input ...></div> */
function searchBox(where, onFind, wait = 250) {
  const box = $(where), input = $('input', box); let timer, last = '';
  if (!$('.icon', box)) box.prepend(make(icon('search')));
  const clear = make(html`<button type="button" class="btn-icon" aria-label="Clear" hidden>${icon('x')}</button>`); box.append(clear);
  const run = () => { const v = input.value.trim(); clear.hidden = !input.value; if (v !== last) { last = v; onFind(v); } };
  input.addEventListener('input', () => { clear.hidden = !input.value; clearTimeout(timer); timer = setTimeout(run, wait); });
  clear.addEventListener('click', () => { input.value = ''; clearTimeout(timer); run(); input.focus(); });
  clear.hidden = !input.value; if (input.value) timer = setTimeout(run, 0);   // typed before the page was ready, or put back by the browser
  return { set(v) { clearTimeout(timer); input.value = v; last = v; clear.hidden = !v; } };
}

/** Tabs: <div class="tabs" id="kind"><button data-value="all">All</button>...</div>
    tabs('#kind', 'all', value => ...). The gold highlight slides by itself (glide.js). */
function tabs(where, value, onPick) {
  const box = $(where); box.setAttribute('role', 'tablist');
  const paint = () => $$('button', box).forEach(b => { b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(b.dataset.value === value)); });
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.dataset.value === value) return;
    value = b.dataset.value; paint(); if (b.scrollIntoView) b.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' }); onPick(value);
  });
  paint();
  return { get value() { return value; }, set(v) { value = v; paint(); }, items(list) { show(box, list.map(([v, l]) => html`<button data-value="${v}">${l}</button>`)); paint(); } };
}
/** The small number on a tab. */
function tabCount(where, value, n) { const b = $(`button[data-value="${value}"]`, $(where)); if (!b) return; let c = $('.count', b); if (!n) { if (c) c.remove(); return; } if (!c) { c = document.createElement('span'); c.className = 'count'; b.append(c); } c.textContent = n; }

/** Choose a file by tapping, or drop one here: <div class="filepick" id="pic"></div>
    const pic = filePick('#pic', { accept: 'image/*', label: 'Choose a picture' });  pic.file */
function filePick(where, { accept, label, hint, onPick, wrong }) {
  const box = $(where), self = { file: null, set, clear: () => set(null), setup(o) { ({ accept, label, hint } = { accept, label, hint, ...o }); draw(); } };
  let url = '';
  const fits = f => accept.split(',').some(a => (a.endsWith('/*') ? f.type.startsWith(a.slice(0, -1)) : a.startsWith('.') ? f.name.toLowerCase().endsWith(a) : f.type === a));
  function set(f) { self.file = f; draw(); }
  function pick(f) { if (!f) return; if (!onPick && !fits(f)) { toast.error(wrong || 'That kind of file doesn\'t fit here.'); return; } if (onPick) onPick(f); else set(f); }
  function draw() {
    if (url) URL.revokeObjectURL(url); url = self.file ? URL.createObjectURL(self.file) : '';
    const f = self.file, kind = f && f.type.split('/')[0];
    show(box, html`<input type="file" accept="${accept}" hidden>${f
      ? html`<div class="picked">${kind === 'image' ? html`<img src="${url}" alt="">` : kind === 'video' ? html`<video src="${url}" controls playsinline></video>` : kind === 'audio' && html`<audio src="${url}" controls></audio>`}<div class="picked-row">${icon('file-text', 'gold')}<span class="grow"><b class="cut">${f.name}</b><small>${fileSize(f.size)}</small></span><button type="button" class="btn btn-quiet" data-choose>Change</button><button type="button" class="btn-icon" data-remove aria-label="Remove the file">${icon('x')}</button></div></div>`
      : html`<button type="button" class="drop" data-choose>${icon('cloud-upload', 'i-28 gold')}<b>${label}</b>${hint && html`<small>${hint}</small>`}</button>`}`);
  }
  box.addEventListener('click', e => { if (e.target.closest('[data-choose]')) $('input', box).click(); else if (e.target.closest('[data-remove]')) { if (onPick) onPick(null); set(null); } });
  box.addEventListener('change', e => { if (e.target.type !== 'file') return; const f = e.target.files[0]; e.target.value = ''; pick(f); });
  box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('over'); });
  box.addEventListener('dragleave', () => box.classList.remove('over'));
  box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('over'); pick(e.dataTransfer.files[0]); });
  draw(); return self;
}

/** Calls f a little before the end of a list comes into view, so the next part is ready when you get there. */
function nearEnd(el, f) { const o = new IntersectionObserver(e => { if (e[0].isIntersecting) f(); }, { rootMargin: '900px' }); o.observe(el); return () => o.disconnect(); }
