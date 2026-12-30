/* Umurage Hub: who is signed in, what is new, and starting a page.
   Every page script begins with:

       App.start(user => { ... });

   It runs once we know who is here. People who aren't signed in go to login.html first, and come back. */
const App = (() => {
  const ME = 'umurage-me';
  const PUBLIC = ['login.html', 'register.html', 'forgot-password.html'];   // pages for people who aren't signed in
  const page = location.pathname.split('/').pop() || 'index.html';
  const read = (box, key) => { try { return JSON.parse(box.getItem(key)); } catch (e) { return null; } };
  /* What we knew last time, so the page opens at once. The server is asked again every time. */
  let known = Session.token ? read(localStorage, ME) : null;
  let user = known && known.user, server = { uploadMax: (known && known.uploadMax) || 0, ai: !!(known && known.ai) };

  function keep(u) {
    const before = JSON.stringify(user); user = u;
    try { if (u) localStorage.setItem(ME, JSON.stringify({ user: u, ...server })); else localStorage.removeItem(ME); } catch (e) { /* asked again next time */ }
    if (JSON.stringify(u) !== before) document.dispatchEvent(new Event('userchange'));
  }
  function offline(on) {
    let bar = $('#offline');
    if (!on) { if (bar) bar.remove(); return; }
    if (!bar) document.body.append(make(html`<div id="offline" class="offline-bar" role="status">${icon('wifi-off', 'gold')} No connection to the server</div>`));
  }
  /** Ask the server who is signed in. */
  async function refresh() {
    try {
      const r = await api('auth/me.php'); offline(false);
      server = { uploadMax: r.upload_max_bytes, ai: r.ai };
      if (r.user) keep(r.user); else if (Session.token) forget();
      return user;
    } catch (e) { offline(true); throw e; }   // no connection is not the same as being signed out
  }
  function forget() { Session.set(null); keep(null); Store.clear(); }
  const toLogin = () => location.replace('login.html' + (page === 'index.html' && !location.search ? '' : '?next=' + encodeURIComponent(page + location.search)));
  /** Where to go after signing in: only a page of this site. */
  const next = () => { const n = param('next'); return /^[a-z][a-z-]*\.html(\?[^#]*)?$/.test(n) && !PUBLIC.includes(n.split('?')[0]) ? n : 'index.html'; };

  /** Keep a new sign-in and open the page that was asked for. */
  function enter(answer) { forget(); Session.set(answer.token); keep(answer.user); location.replace(next()); }
  async function logout(everywhere = false) {
    try { await api('auth/logout.php', { everywhere }); } catch (e) { /* signed out on this device anyway */ }
    forget(); location.replace('login.html');
  }

  const begin = run => { const done = run(user); playEarly(); return done; };
  async function start(run) {
    if (document.readyState === 'loading') await new Promise(ok => document.addEventListener('DOMContentLoaded', ok));
    if (location.protocol === 'file:') {   // opened by double-clicking the file
      document.body.innerHTML = html`<main class="main" style="padding:4rem 0">${empty({ title: 'Open this page through XAMPP', text: 'Start Apache and MySQL, then go to http://localhost/umurage/ in your browser.' })}</main>`; return;
    }
    tidy(document.body); toast.shown();
    try {
      if (PUBLIC.includes(page)) {
        if (Session.token && page !== 'forgot-password.html') { await refresh().catch(() => {}); if (user) { location.replace(next()); return; } }
        await begin(run); return;
      }
      if (!Session.token) { toLogin(); return; }
      if (user) refresh().then(u => { if (!u) toLogin(); }).catch(() => {});
      else { await refresh().catch(() => {}); if (!Session.token) { toLogin(); return; } if (!user) { waitForServer(run); return; } }
      Live.begin(); await begin(run);
    } catch (e) {
      console.error(e);
      show('#main', html`<div class="page">${empty({ sign: 'circle-alert', title: 'Something went wrong on this page', text: 'The rest of Umurage Hub still works. Refresh, or open another page.', action: html`<button class="btn" data-act="reload">Refresh</button>` })}</div>`);
    }
  }
  /** The first visit on this device without a connection: try again until the server answers. */
  function waitForServer(run) { const i = setInterval(async () => { try { await refresh(); clearInterval(i); start(run); } catch (e) { /* still no connection */ } }, 5000); }

  /** Change my own profile. */
  async function saveProfile(values) {
    const rows = await db.from('profiles').update(values).eq('id', user.id);
    if (rows[0]) keep({ ...user, ...rows[0] });
    Store.drop('person:' + user.id);
  }

  document.addEventListener('signedout', () => { if (!Session.token) return; forget(); toast.later('Please sign in again.', 'info'); if (!PUBLIC.includes(page)) toLogin(); });
  Session.onOtherTab(() => { Store.clear(); location.reload(); });
  window.addEventListener('online', () => { if (!PUBLIC.includes(page)) refresh().catch(() => {}); });
  // Going back shows the page as it was. If someone signed out meanwhile, it must not.
  window.addEventListener('pageshow', e => { if (e.persisted) { let now = null; try { now = localStorage.getItem('umurage-token'); } catch (x) { /* storage is off */ } if (now !== Session.token) location.reload(); else Live.ask(); } });
  Actions.reload = () => location.reload();
  Actions.logout = () => logout();

  return { start, refresh, enter, logout, forget, saveProfile, page, next, get user() { return user; }, get uploadMax() { return server.uploadMax; }, get ai() { return server.ai; } };
})();

/* ── What is new ──
   Asked for every few seconds while the page is open, and not at all while it is hidden.
   Listen with: document.addEventListener('live', e => e.detail.now.messages ...) */
const Live = (() => {
  let now = Store.get('live'), timer, every = 15000, asking = false;
  async function ask() {
    if (asking || document.hidden || !App.user) return; asking = true;
    try {
      const was = now; now = await api('live.php'); Store.set('live', now);
      document.dispatchEvent(new CustomEvent('live', { detail: { now, was } }));
    } catch (e) { /* tried again in a moment */ }
    asking = false;
  }
  function begin(ms = every) { every = ms; clearInterval(timer); timer = setInterval(ask, every); ask(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && timer) ask(); });
  return { begin, ask, get now() { return now; } };
})();

/* ── Following people ── */
const Follow = (() => {
  let set = null, loading = null, queue = Promise.resolve();
  const load = () => loading || (loading = db.from('follows').select('following_id').eq('follower_id', App.user.id)
    .then(rows => { set = new Set(rows.map(r => r.following_id)); Store.set('following', [...set]); paint(); }, e => { loading = null; console.error(e); }));
  function paint(root = document) {
    if (!App.user) return;
    const all = $$('.follow-btn', root); if (!all.length) return;
    if (!set) { const l = Store.get('following'); if (l) set = new Set(l); }
    if (!loading) load();
    if (set) all.forEach(b => { const on = set.has(b.dataset.id); b.disabled = false; b.setAttribute('aria-pressed', on); b.classList.toggle('btn-line', on); show(b, html`<span data-i18n="${on ? 'Following (button)' : 'Follow'}">${on ? 'Following' : 'Follow'}</span>`); });
  }
  /** The button changes at once, and changes back if the server says no. Quick presses are sent one after the other, so the last one counts. */
  async function toggle(id, on) {
    const flip = v => { if (v) set.add(id); else set.delete(id); Store.set('following', [...set]); paint(); document.dispatchEvent(new CustomEvent('follow', { detail: { id, on: v } })); };
    if (!set) await load(); if (!set) throw problem('That didn\'t work. Please try again.');
    flip(on);
    const mine = queue = queue.catch(() => {}).then(() => (on ? db.from('follows').insert({ following_id: id }) : db.from('follows').delete().eq('follower_id', App.user.id).eq('following_id', id)));
    try { await mine; Store.drop('people:'); Store.drop('person:' + id); }
    catch (e) { if (set.has(id) === on) flip(!on); throw e; }
  }
  onShow(paint);
  Actions.follow = b => toggle(b.dataset.id, !(set && set.has(b.dataset.id)));
  const button = (id, cls = '') => html`<button type="button" class="btn btn-small follow-btn ${cls}" data-act="follow" data-id="${id}" aria-pressed="false" disabled><span data-i18n>Follow</span></button>`;
  return { button, toggle, has: id => !!(set && set.has(id)) };
})();

/** Open the chat with someone (it is made the first time). */
Actions.chat = async b => { const done = busy(b); try { location.href = 'messages.html?chat=' + encodeURIComponent((await api('messages.php', { start: b.dataset.id })).id); } finally { done(); } };
/** Tell the server someone opened this. It counts once per person. */
const countView = (type, id) => { api('view.php', { type, id }).catch(() => {}); };
/** People to meet: verified first, then the most followed. */
const suggestedPeople = () => db.from('public_profiles').select('id,username,full_name,avatar_url,verified,verified_type,followers_count,role').neq('id', App.user.id).order('verified', { ascending: false }).order('followers_count', { ascending: false }).limit(5);
const findPeople = (words, n = 12) => { const x = contains(words.replace(/^@/, '')); return db.from('public_profiles').select('id,username,full_name,avatar_url,verified,verified_type').neq('id', App.user.id).or([['full_name', 'ilike', x], ['username', 'ilike', x]]).limit(n); };

/* The page opens faster next time and shows a friendly message without a connection. */
if ('serviceWorker' in navigator && window.isSecureContext) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
