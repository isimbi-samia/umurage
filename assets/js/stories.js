/* Umurage Hub: stories that stay up for 24 hours. The row of circles on the feed, and the full-screen viewer. */
const Stories = (() => {
  const SEEN = 'umurage-stories-seen', SECONDS = 6;
  const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN)) || []; } catch (e) { return []; } };
  const markSeen = id => { const s = seen(); if (!s.includes(id)) try { localStorage.setItem(SEEN, JSON.stringify([...s, id].slice(-300))); } catch (e) { /* not kept */ } };
  const load = async () => withAuthors(await db.from('stories').select().gt('expires_at', new Date().toISOString()).order('created_at'));
  /** One circle per person: mine first, then the ones I haven't seen. */
  function group(list) {
    const m = new Map(), s = new Set(seen()), last = g => g.stories[g.stories.length - 1].created_at;
    for (const x of list) { if (!m.has(x.user_id)) m.set(x.user_id, { id: x.user_id, author: x.author, stories: [], seen: true }); const g = m.get(x.user_id); g.stories.push(x); if (!s.has(x.id)) g.seen = false; }
    const me = App.user.id; return [...m.values()].sort((a, b) => (b.id === me) - (a.id === me) || a.seen - b.seen || last(b).localeCompare(last(a)));
  }
  async function add(story) { await db.from('stories').insert(story); Store.drop('stories'); toast.ok('Your story is up for 24 hours.'); }

  /** Full screen: tap the sides to move, hold to pause, arrows and Escape on a computer. onClose runs at the end. */
  function view(groups, g, onClose) {
    groups = groups.map(x => ({ ...x, stories: [...x.stories] }));   // stays as it was when opened, even if new ones arrive
    let s = 0, paused = false, held = false, asking = false, downAt = 0; const before = document.activeElement;
    const box = make(html`<div class="viewer" role="dialog" aria-modal="true" aria-label="Stories" tabindex="-1"></div>`); document.body.append(box); document.body.classList.add('modal-on'); box.focus();
    const story = () => groups[g] && groups[g].stories[s];
    function close() { document.removeEventListener('keydown', key); box.remove(); if (!Modal.any) document.body.classList.remove('modal-on'); if (before && before.focus) before.focus(); if (onClose) onClose(); }
    function next() { if (s + 1 < groups[g].stories.length) s++; else { g++; s = 0; } draw(); }
    function prev() { if (s > 0) s--; else if (g > 0) { g--; s = groups[g].stories.length - 1; } draw(); }
    function hold() { const stop = paused || held || asking; box.classList.toggle('stopped', stop); $$('video, audio', box).forEach(m => { if (stop) m.pause(); else { const p = m.play(); if (p) p.catch(() => {}); } }); const b = $('[data-v="pause"]', box); if (b) { b.setAttribute('aria-label', paused ? 'Play' : 'Pause'); show(b, icon(paused ? 'play' : 'pause')); } }
    function run(seconds) { const bar = $('.now i', box); if (bar) { bar.style.animationDuration = seconds + 's'; bar.classList.add('go'); } }
    function draw() {
      const x = story(); if (!x) { close(); return; }
      markSeen(x.id); countView('story', x.id);
      const a = groups[g].author, { text, sound } = Posts.captionOf(x.caption), mine = x.user_id === App.user.id, src = safeUrl(x.media_url), timed = x.type === 'video' || x.type === 'audio';
      show(box, html`${(g > 0 || s > 0) && html`<button type="button" class="viewer-side left" data-v="prev" aria-label="Previous">${icon('chevron-left', 'i-24')}</button>`}<button type="button" class="viewer-side right" data-v="next" aria-label="Next">${icon('chevron-right', 'i-24')}</button>
        <div class="viewer-page">${x.type === 'video' ? html`<video class="main-media" src="${src}" autoplay playsinline ${sound && sound.muteOriginalAudio ? new Html('muted') : ''}></video>` : x.type === 'audio' ? html`<div class="viewer-sound"><span>${icon('music', 'i-44')}</span></div><audio class="main-media" src="${src}" autoplay></audio>` : html`<img src="${src}" alt="${text || 'Story'}">`}
          ${sound && html`<audio src="${safeUrl(sound.url)}" autoplay loop></audio>`}<div class="viewer-fade"></div><button type="button" class="viewer-tap left" data-v="prev" data-tap aria-label="Previous story"></button><button type="button" class="viewer-tap right" data-v="next" data-tap aria-label="Next story"></button>
          <div class="viewer-top"><div class="viewer-bars">${groups[g].stories.map((_, i) => html`<span class="${i < s ? 'full' : i === s ? 'now' : ''}"><i></i></span>`)}</div>
            <div class="row gap-2"><a class="row gap-2 grow" href="${profileLink(groups[g].id)}">${avatar(a, 'sm')}<span class="grow"><b class="cut">${nameOf(a)}</b><small>${timeAgo(x.created_at)}</small></span></a><button type="button" data-v="pause" aria-label="Pause">${icon('pause')}</button>${mine && html`<button type="button" data-v="delete" aria-label="Delete">${icon('trash-2')}</button>`}<button type="button" data-v="close" aria-label="Close">${icon('x')}</button></div></div>
          <div class="viewer-words">${text && html`<p>${text}</p>`}${sound && html`<p class="viewer-song">${icon('music', 'i-12')} <span class="cut">${sound.title}</span></p>`}${mine && html`<p class="viewer-seen">${icon('eye', 'i-14')} ${plural(x.views, 'view')}</p>`}</div></div>`);
      const m = $('.main-media', box);
      if (timed && m) { m.muted = !!(sound && sound.muteOriginalAudio); m.onloadedmetadata = () => run(isFinite(m.duration) ? m.duration : 30); m.onended = next; m.onerror = () => { run(SECONDS); $('.now i', box).onanimationend = next; }; }
      else { $('.now i', box).onanimationend = next; run(SECONDS); }
      hold();
    }
    function remove() {
      asking = true; hold(); const x = story();
      askFirst({ title: 'Delete this story?', run: async () => { const gone = await db.from('stories').delete().eq('id', x.id); if (!gone.length) throw problem('That story couldn\'t be deleted.'); Store.drop('stories'); toast.ok('Story deleted.'); groups[g].stories.splice(s, 1); if (!groups[g].stories.length) { groups.splice(g, 1); s = 0; } else s = Math.min(s, groups[g].stories.length - 1); asking = false; setTimeout(draw); } });
      const w = $$('.modal-back').pop(); w.addEventListener('modalclose', () => { if (asking) { asking = false; hold(); } });
    }
    function key(e) { if (Modal.any) return; const f = { Escape: close, ArrowRight: next, ArrowLeft: prev, ' ': () => { paused = !paused; hold(); } }[e.key]; if (f) { e.preventDefault(); f(); } }
    document.addEventListener('keydown', key);
    box.addEventListener('pointerdown', e => { if (e.target.closest('[data-tap]')) { downAt = Date.now(); held = true; hold(); } });
    for (const x of ['pointerup', 'pointercancel', 'pointerleave']) box.addEventListener(x, () => { if (held) { held = false; hold(); } });
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-v]'); if (!b || (b.hasAttribute('data-tap') && downAt && Date.now() - downAt > 350)) return;
      ({ prev, next, close, delete: remove, pause: () => { paused = !paused; hold(); } })[b.dataset.v]();
    });
    draw();
  }

  /** The row of circles: Stories.row('#stories') */
  function row(where) {
    let list = null;
    const draw = () => { const all = group(list); show(where, html`<div class="story-row"><a class="story" href="upload.html?type=story"><span class="ring add">${avatar(App.user, 'lg')}<i>${icon('plus', 'i-14')}</i></span><span class="cut">Add yours</span></a>
      ${all.map((g, i) => html`<button type="button" class="story" data-i="${i}"><span class="ring ${g.seen ? 'seen' : ''}">${avatar(g.author, 'lg')}</span><span class="cut">${g.id === App.user.id ? 'You' : nameOf(g.author).split(' ')[0]}</span></button>`)}${!all.length && html`<p class="small subtle">No stories right now. They stay up for 24 hours.</p>`}</div>`);
      $(where).onclick = e => { const b = e.target.closest('[data-i]'); if (b) view(all, +b.dataset.i, () => { const l = Store.get('stories'); if (l) { list = l; draw(); } else get(); }); }; };
    const get = () => remembered('stories', load, l => { list = l; draw(); }, () => { list = []; draw(); });
    get(); setInterval(() => { if (!document.hidden && !$('.viewer')) get(); }, 120000);
  }
  return { load, group, add, view, row };
})();
