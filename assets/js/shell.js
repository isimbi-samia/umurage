/* Umurage Hub: the frame around every page. Draws the menu on the left, the bar at the top, the bar at the
   bottom of a phone, the search window and the column on the right. */
const Shell = (() => {
  /* The menu. To add a page: make mypage.html, then add a line here. */
  const NAV = [
    { title: 'Discover', items: [
      { name: 'Home', page: 'index.html', icon: 'house', also: ['post.html'] }, { name: 'Library', page: 'library.html', icon: 'book-open' }, { name: 'Stories', page: 'stories.html', icon: 'clapperboard' },
      { name: 'Oral History', page: 'oral-history.html', icon: 'mic' }, { name: 'Heritage Archive', page: 'heritage-archive.html', icon: 'landmark' }, { name: 'Cultural Map', page: 'cultural-map.html', icon: 'map' }, { name: 'AI Cultural Guide', page: 'ai-guide.html', icon: 'sparkles' }] },
    { title: 'Community', items: [
      { name: 'Messages', page: 'messages.html', icon: 'message-circle', count: 'messages' }, { name: 'Discussions', page: 'discussions.html', icon: 'messages-square' }, { name: 'Events', page: 'cultural-events.html', icon: 'calendar-days' },
      { name: 'Marketplace', page: 'marketplace.html', icon: 'shopping-bag' }, { name: 'Courses', page: 'courses.html', icon: 'graduation-cap' }] },
    { title: 'You', items: [{ name: 'My Heritage', page: 'my-heritage.html', icon: 'heart-handshake' }, { name: 'Settings', page: 'settings.html', icon: 'settings' }, { name: 'Review', page: 'review.html', icon: 'shield-check', admin: true }] },
  ];
  const here = App.page, seen = i => !i.admin || (App.user && App.user.is_admin), on = i => i.page === here || (i.also || []).includes(here);
  const pages = () => NAV.flatMap(g => g.items).filter(seen);
  const brand = html`<a class="brand" href="index.html" aria-label="Umurage Hub, home"><img src="assets/img/logo-128.webp" alt="" width="38" height="38"><span><b>Umurage Hub</b><small>Preserve. Connect. Celebrate.</small></span></a>`;
  const languages = (cls = '') => html`<label class="lang-pick ${cls}"><span class="offscreen">Language</span><select data-language>${I18n.LANGS.map(l => html`<option value="${l.code}" title="${l.name}" ${l.code === I18n.lang ? new Html('selected') : ''}>${l.short}</option>`)}</select>${icon('chevron-down', 'i-12')}</label>`;
  const lookButton = () => { const dark = Theme.shown === 'dark'; return html`<button type="button" class="btn-icon" data-act="look" aria-label="${dark ? 'Use the light look' : 'Use the dark look'}">${icon(dark ? 'sun' : 'moon')}</button>`; };

  /* What the menu and the top bar show about me. They are only drawn again when this changes, so an open menu stays open. */
  let drawn = ''; const about = u => JSON.stringify(u && [u.full_name, u.username, u.avatar_url, u.verified, u.is_admin]);
  function draw() {
    const me = App.user, more = Live.now || {}; drawn = about(me);
    show('#sidebar', html`<div class="side-top">${brand}<button type="button" class="btn-icon only-small" data-act="menu" aria-label="Close the menu">${icon('x')}</button></div><div class="weave"></div>
      <nav class="side-nav" aria-label="Main menu">${NAV.map(g => html`<p data-i18n>${g.title}</p>${g.items.filter(seen).map(i => html`<a href="${i.page}" class="${on(i) ? 'on' : ''}" ${on(i) ? new Html('aria-current="page"') : ''}>${icon(i.icon)}<span class="grow cut" data-i18n>${i.name}</span>${i.count && html`<b class="pill" data-count="${i.count}" hidden></b>`}</a>`)}`)}</nav>
      <div class="side-foot"><a class="btn wide" href="upload.html">${icon('plus')} <span data-i18n>Upload</span></a><button type="button" class="btn btn-quiet wide" data-act="install" ${window.installPrompt ? '' : new Html('hidden')}>${icon('download')} Install the app</button></div>`);
    show('#topbar', html`<button type="button" class="btn-icon only-small" data-act="menu" aria-label="Open the menu">${icon('menu')}</button><a class="brand-word only-small" href="index.html">Umurage</a>
      <button type="button" class="top-search" data-act="search">${icon('search')}<span class="grow cut" data-i18n>Search culture, stories, books, videos...</span><kbd>/</kbd></button>
      <div class="top-end"><button type="button" class="btn-icon only-phone" data-act="search" data-i18n-label="Search">${icon('search')}</button>${languages('not-phone')}<span id="lookSpot">${lookButton()}</span>
        <div class="drop-spot"><button type="button" class="btn-icon" data-act="bell" aria-expanded="false" data-i18n-label="Notifications">${icon('bell')}<b class="pill pill-corner" data-count="notifications" hidden></b></button><div class="panel panel-bell" id="bellPanel" hidden></div></div>
        <div class="drop-spot"><button type="button" class="me-btn" data-act="me" aria-expanded="false" aria-label="Your menu">${avatar(me, 'sm')}${icon('chevron-down', 'i-14 not-phone')}</button>
          <div class="panel" id="mePanel" hidden><div class="me-top"><b class="cut">${nameOf(me)}</b><small class="cut">@${me ? me.username : ''}</small></div>
            <a class="item" href="profile.html">${icon('user-round')} <span data-i18n>Profile</span></a><a class="item" href="edit-profile.html">${icon('pencil')} Edit profile</a>${me && !me.verified && html`<a class="item" href="verification.html">${icon('shield-check')} <span data-i18n>Get Verified</span></a>`}
            <div class="only-phone">${languages()}</div><button type="button" class="item bad" data-act="logout">${icon('log-out')} <span data-i18n>Log Out</span></button></div></div></div>`);
    const tab = (page, sign, name, n) => html`<a href="${page}" class="${here === page ? 'on' : ''}" ${here === page ? new Html('aria-current="page"') : ''}><span class="tab-sign">${icon(sign, 'i-21')}${n && html`<b class="pill pill-corner" data-count="${n}" hidden></b>`}</span><span class="cut" data-i18n>${name}</span></a>`;
    show('#bottomNav', html`${tab('index.html', 'house', 'Home')}${tab('library.html', 'book-open', 'Library')}<a class="plain add" href="upload.html" data-i18n-label="Upload">${icon('plus', 'i-24')}</a>${tab('messages.html', 'message-circle', 'Messages', 'messages')}<button type="button" data-act="menu">${icon('menu', 'i-21')}<span class="cut" data-i18n>More</span></button>`);
    counts(more);
  }
  /** The small numbers on the bell and on Messages. */
  function counts(now) {
    $$('[data-count]').forEach(b => { const n = (now || {})[b.dataset.count] || 0, most = b.classList.contains('pill-corner') ? 9 : 99; b.hidden = !n; b.textContent = n > most ? most + '+' : n; });
  }

  /* The menu on a phone, and the two small panels at the top */
  function menu(open) { document.body.classList.toggle('menu-on', open); if (open) $('#sidebar a').focus({ preventScroll: true }); }
  function panel(id, button) {
    const p = $('#' + id), open = p.hidden; closePanels();
    if (open) { p.hidden = false; button.setAttribute('aria-expanded', 'true'); }
    return open;
  }
  const closePanels = () => $$('.panel').forEach(p => { if (!p.hidden) { p.hidden = true; p.previousElementSibling.setAttribute('aria-expanded', 'false'); } });
  Object.assign(Actions, {
    menu: () => menu(!document.body.classList.contains('menu-on')),
    me: b => panel('mePanel', b),
    bell: b => { if (innerWidth < 640) { location.href = 'notifications.html'; return; } if (panel('bellPanel', b)) Notices.draw('#bellPanel', true); },
    look: b => Theme.set(Theme.shown === 'dark' ? 'light' : 'dark', b),
    search: () => Search.open(),
    install: async b => { const p = window.installPrompt; if (!p) return; p.prompt(); await p.userChoice; window.installPrompt = null; b.hidden = true; },
  });
  document.addEventListener('pointerdown', e => { if (e.target.id === 'shade') menu(false); if (!e.target.closest('.drop-spot')) closePanels(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { menu(false); closePanels(); }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '') || e.target.isContentEditable;
    if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !Modal.any)) { e.preventDefault(); Search.open(); }
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-language]')) { I18n.set(e.target.value); $$('[data-language]').forEach(s => { s.value = I18n.lang; }); } });
  document.addEventListener('themechange', () => { if ($('#lookSpot')) show('#lookSpot', lookButton()); });
  document.addEventListener('userchange', () => { if (App.user && $('#sidebar') && about(App.user) !== drawn) draw(); });
  document.addEventListener('live', e => counts(e.detail.now));
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.installPrompt = e; const b = $('[data-act="install"]'); if (b) b.hidden = false; });

  /* Start loading a page when you point at its link, so it is there when the click comes. */
  const asked = new Set([here]);
  function early(e) {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.origin !== location.origin || a.target) return;
    const file = a.pathname.split('/').pop(); if (!/^[a-z-]+\.html$/.test(file) || asked.has(file)) return; asked.add(file);
    for (const href of [file, 'assets/js/pages/' + file.replace('.html', '.js')]) document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href }));
  }
  document.addEventListener('pointerover', early, { passive: true }); document.addEventListener('focusin', early); document.addEventListener('touchstart', early, { passive: true });

  return { draw, pages, brand, languages, lookButton };
})();

/* ── Notifications: used by the bell and by notifications.html ── */
const Notices = (() => {
  const SIGNS = { like: ['heart', 'red'], follow: ['user-plus', 'blue'], comment: ['message-circle', 'gold'], reply: ['message-circle', 'green'], invite: ['at-sign', 'purple'], post: ['book-open', 'gold'], event: ['calendar-days', 'green'], order: ['package', 'green'], verification: ['shield-check', 'purple'], place: ['map-pin', 'green'] };
  /** The page a notification is about. */
  const link = n => (n.post_id ? 'post.html?id=' + n.post_id : n.topic_id ? 'discussions.html?topic=' + n.topic_id : n.type === 'follow' && n.actor_id ? profileLink(n.actor_id)
    : n.type === 'event' ? 'cultural-events.html' + (n.reference_id ? '?id=' + n.reference_id : '') : n.type === 'order' ? 'marketplace.html?view=orders' : n.type === 'verification' ? 'verification.html' : n.type === 'place' ? 'cultural-map.html' : '');
  let list = null, where = null, small = false;
  const key = () => 'notices:' + (small ? 8 : 60);
  async function draw(at, compact = false) {
    where = at; small = compact;
    if (!list) show(at, compact ? waitingRows(4) : waitingRows(7));
    await remembered(key(), async () => withAuthors(await db.from('notifications').select().order('created_at', { ascending: false }).limit(small ? 8 : 60), 'actor_id'), l => { list = l; paint(); }, e => show(at, failed(e, 'retryNotices')));
  }
  function row(n, i) {
    const [sign, tone] = SIGNS[n.type] || ['bell', 'gold'], day = dayLabel(n.created_at);
    return html`${!small && (i === 0 || dayLabel(list[i - 1].created_at) !== day) && html`<li class="day">${day}</li>`}
      <li class="notice ${n.read ? '' : 'new'}"><button type="button" data-act="openNotice" data-id="${n.id}"><span class="notice-face">${avatar(n.actor_id ? n.author : { full_name: 'Umurage Hub' })}<i class="tone-${tone}">${icon(sign, 'i-10')}</i></span><span class="grow"><span class="clamp-2">${n.message}</span><small>${timeAgo(n.created_at)}</small></span>${!n.read && html`<span class="dot" aria-label="New"></span>`}</button>
        ${!small && html`<button type="button" class="btn-icon quiet-bad" data-act="dropNotice" data-id="${n.id}" aria-label="Remove">${icon('trash-2')}</button>`}</li>`;
  }
  function paint() {
    const fresh = list.some(n => !n.read), all = $('#readAll'); if (all) all.hidden = !fresh;
    show(where, html`${small && html`<div class="row between panel-head"><h2 data-i18n>Notifications</h2>${fresh && html`<button type="button" class="btn btn-quiet btn-small" data-act="readAll">${icon('check-check')} <span data-i18n>Mark all as read</span></button>`}</div>`}
      ${list.length ? html`<ul class="notices">${list.map(row)}</ul>` : small ? html`<p class="none" data-i18n>No notifications yet</p>` : empty({ sign: 'bell', title: 'You\'re all caught up', text: 'Likes, comments, follows and replies will show here.' })}
      ${small && html`<a class="panel-all" href="notifications.html">See all</a>`}`);
  }
  async function change(l, run) { const was = list; list = l; paint(); try { await run(); Store.drop('notices:'); Live.ask(); } catch (e) { list = was; paint(); throw e; } }
  Object.assign(Actions, {
    retryNotices: () => draw(where, small),
    readAll: () => change(list.map(n => ({ ...n, read: true })), () => db.from('notifications').update({ read: true }).eq('read', false)),
    dropNotice: b => change(list.filter(n => n.id !== b.dataset.id), () => db.from('notifications').delete().eq('id', b.dataset.id)),
    openNotice: async b => { const n = list.find(x => x.id === b.dataset.id), to = link(n); if (!n.read) { const p = change(list.map(x => (x === n ? { ...x, read: true } : x)), () => db.from('notifications').update({ read: true }).eq('id', n.id)).catch(() => {}); if (to) await Promise.race([p, new Promise(r => setTimeout(r, 400))]); } if (to) location.href = to; },
  });
  document.addEventListener('live', e => { const { now, was } = e.detail; if (where && $(where) && !$(where).hidden && was && now.notifications_at !== was.notifications_at) draw(where, small); });
  return { draw, link };
})();

/* ── Search everything from anywhere: press / or Ctrl K ── */
const Search = (() => {
  const KINDS = {
    page: ['Pages', 'arrow-right', h => h.id], person: ['People', 'user-round', h => profileLink(h.id)], post: ['Posts', 'book-open', h => 'post.html?id=' + h.id], place: ['Places', 'map-pin', h => 'cultural-map.html?place=' + h.id], event: ['Events', 'calendar-days', h => 'cultural-events.html?id=' + h.id],
    topic: ['Discussions', 'messages-square', h => 'discussions.html?topic=' + h.id], product: ['Marketplace', 'shopping-bag', h => 'marketplace.html?product=' + h.id], course: ['Courses', 'graduation-cap', h => 'courses.html?id=' + h.id],
  };
  let box = null, hits = [], found = [], at = 0, asked = 0, words = '', before = null, waiting = false, error = '';
  const pages = () => { const all = Shell.pages().map(p => ({ kind: 'page', id: p.page, title: t(p.name), sign: p.icon })), w = words.toLowerCase(); return w ? all.filter(p => p.title.toLowerCase().includes(w)).slice(0, 3) : all.slice(0, 7); };
  function paint() {
    hits = [...pages(), ...(words.length >= 2 ? found : [])]; at = Math.min(at, Math.max(0, hits.length - 1));
    show($('.find-list', box), html`${hits.map((h, i) => { const [label, sign] = KINDS[h.kind]; return html`${(!i || hits[i - 1].kind !== h.kind) && html`<p>${label}</p>`}<button type="button" role="option" aria-selected="${i === at ? 'true' : 'false'}" data-i="${i}" class="${i === at ? 'here' : ''}"><span class="find-sign ${h.kind === 'person' ? 'round' : ''}">${safeUrl(h.image) ? html`<img src="${safeUrl(h.image)}" alt="" data-hide>` : icon(h.sign || sign)}</span><span class="grow"><b class="cut">${h.title}</b>${h.detail && html`<small class="cut">${h.detail}</small>`}</span></button>`; })}
      ${error && words.length >= 2 && html`<div class="none">${error}</div>`}${!hits.length && words.length >= 2 && !waiting && !error && html`<div class="none">Nothing matches "${words}". Try another word.</div>`}`);
    $('.find-top', box).classList.toggle('waiting', waiting);
  }
  let timer, stop;
  function look() {
    words = $('input', box).value.trim(); at = 0; error = ''; clearTimeout(timer); if (stop) stop.abort();
    if (words.length < 2) { found = []; waiting = false; paint(); return; }
    waiting = true; paint(); const n = ++asked;
    timer = setTimeout(async () => { stop = new AbortController(); try { const r = await api('search.php?q=' + encodeURIComponent(words), undefined, stop.signal); if (n !== asked) return; found = r.results; } catch (e) { if (n !== asked || e.name === 'AbortError') return; found = []; error = e.message; } waiting = false; if (box) paint(); }, 180);
  }
  const go = i => { const h = hits[i]; if (h) { location.href = KINDS[h.kind][2](h); close(); } };
  function open() {
    if (box) return; before = document.activeElement; found = []; words = ''; at = 0; error = '';
    box = make(html`<div class="find-back"><div class="find" role="dialog" aria-modal="true" aria-label="Search"><div class="find-top">${icon('search', 'find-glass')}${icon('loader-circle', 'spin gold')}<input type="text" data-i18n-placeholder="Search culture, stories, books, videos..." role="combobox" aria-expanded="true" aria-controls="findList" autocomplete="off" spellcheck="false"><button type="button" class="btn btn-quiet btn-small">Close</button></div><div class="find-list" id="findList" role="listbox"></div></div></div>`);
    document.body.append(box); document.body.classList.add('modal-on');
    const input = $('input', box); input.addEventListener('input', look); input.focus();
    $('.find-top button', box).addEventListener('click', close);
    box.addEventListener('mousedown', e => { if (e.target === box) close(); });
    $('.find-list', box).addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); });
    $('.find-list', box).addEventListener('pointermove', e => { const b = e.target.closest('button'); if (b && +b.dataset.i !== at) mark(+b.dataset.i); });
    box.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) { mark((at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length); const b = $('.here', box); if (b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); } }
      else if (e.key === 'Enter') { e.preventDefault(); go(at); }
      else if (e.key === 'Tab') e.preventDefault();
    });
    paint();
  }
  function mark(i) { at = i; $$('.find-list button', box).forEach((b, n) => { b.classList.toggle('here', n === i); b.setAttribute('aria-selected', n === i); }); }
  function close() { if (!box) return; asked++; clearTimeout(timer); box.remove(); box = null; if (!Modal.any) document.body.classList.remove('modal-on'); if (before && before.focus) before.focus(); }
  return { open, close };
})();

/* ── The column on the right of some pages: <aside class="side-col" id="sideCol"></aside>. Only loaded when there is room for it. ── */
const SideColumn = (() => {
  const boxOf = (id, sign, title, more) => html`<section class="card pad-4"><div class="row between"><h2>${icon(sign, 'gold')} ${title}</h2>${more && html`<a class="link small" href="${more}">See all</a>`}</div><div id="${id}">${waitingRows(3)}</div></section>`;
  const none = x => html`<p class="none-left">${x}</p>`;
  function draw() {
    const col = $('#sideCol'); if (!col || !matchMedia('(min-width: 1280px)').matches || col.firstElementChild) return;
    show(col, html`${boxOf('sidePopular', 'flame', 'Popular now', 'index.html?tab=popular')}${boxOf('sidePeople', 'users', 'People to follow')}${boxOf('sideEvents', 'calendar-days', 'Coming up', 'cultural-events.html')}<p class="tiny subtle">Umurage Hub © ${new Date().getFullYear()}</p>`);
    const no = id => () => show(id, none('This didn\'t load.'));
    remembered('side:popular', async () => (await api('feed.php?tab=popular&limit=5')).posts.slice(0, 4), l => show('#sidePopular', l.length ? l.map((p, i) => html`<a class="side-row" href="post.html?id=${p.id}"><span class="side-n">${i + 1}</span><span class="grow"><b class="clamp-2">${p.title || p.description || 'Post'}</b><small>${plural(p.views_count, 'view')} · ${plural(p.likes_count, 'like')}</small></span>${picture(p.thumbnail_url || (p.type === 'image' ? p.media_url : ''), '', 'side-pic', true)}</a>`) : none('The most read posts will show here.')), no('#sidePopular'));
    remembered('side:people', suggestedPeople, l => show('#sidePeople', l.length ? l.map(p => html`<div class="side-row"><a class="row gap-3 grow" href="${profileLink(p.id)}">${avatar(p, 'sm')}<span class="grow"><b class="row gap-1"><span class="cut">${nameOf(p)}</span>${badge(p)}</b><small>${plural(p.followers_count || 0, 'follower')}</small></span></a>${Follow.button(p.id)}</div>`) : none('New members will show here.')), no('#sidePeople'));
    remembered('side:events', () => db.from('cultural_events').select().gte('start_date', new Date(Date.now() - 6 * 3600e3).toISOString()).order('start_date').limit(3), l => show('#sideEvents', l.length ? l.map(e => { const d = new Date(e.start_date); return html`<a class="side-row" href="cultural-events.html?id=${e.id}"><span class="date-tile date-small"><b>${d.getDate()}</b><small>${d.toLocaleDateString(undefined, { month: 'short' })}</small></span><span class="grow"><b class="cut">${e.title}</b>${e.location && html`<small class="cut">${e.location}</small>`}</span></a>`; }) : none('No events are planned yet.')), no('#sideEvents'));
  }
  window.addEventListener('resize', draw);
  return { draw };
})();

if ($('#sidebar')) {
  if (App.user) Shell.draw(); else document.addEventListener('userchange', () => Shell.draw(), { once: true });
  document.addEventListener('DOMContentLoaded', () => { document.body.append(make(html`<div id="shade" class="shade"></div>`)); const col = () => { if (App.user) SideColumn.draw(); }; col(); document.addEventListener('userchange', col); });
}
/* The pages for signing in have a small bar instead: <div id="authBar"></div> */
if ($('#authBar')) show('#authBar', html`${Shell.brand}<div class="row">${Shell.languages()}<span id="lookSpot">${Shell.lookButton()}</span></div>`);
