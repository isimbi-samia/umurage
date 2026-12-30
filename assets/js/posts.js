/* Umurage Hub: posts as cards, with likes, saves, comments and the small menu.
   Used by index.html, post.html, profile.html and library.html (small tiles). */
const Posts = (() => {
  const SIGN = { video: 'video', article: 'file-text', audio: 'mic', book: 'book-open', image: 'image', document: 'file-text', story: 'clapperboard' };
  const known = new Map();          // every post on this page, by id
  const talks = new Map();          // the comments that are loaded, by post id
  const changed = [];               // lists to tell when a post changes
  const typeBadge = type => html`<span class="badge type-${type}">${icon(SIGN[type] || 'file-text', 'i-12')} ${type}</span>`;
  const mine = p => App.user.id === p.user_id || App.user.is_admin;

  /* ── Music kept in a post's tags or a story's caption, as __sound:{...} ── */
  function unpack(json) {
    try { const s = JSON.parse(json); return typeof s.url === 'string' && /^(https?:\/\/|uploads\/)/.test(s.url) ? { ...s, title: String(s.title || 'Music'), artist: String(s.artist || '') } : null; } catch (e) { return null; }
  }
  const packSound = (s, mute) => '__sound:' + JSON.stringify({ id: s.id, title: s.title, artist: s.artist || '', url: s.audio_url || '', muteOriginalAudio: !!mute });
  function soundOf(tags) {
    let sound = null; const clean = [];
    for (const x of Array.isArray(tags) ? tags : []) { if (typeof x !== 'string') continue; if (x.startsWith('__sound:')) sound = unpack(x.slice(8)); else clean.push(x); }
    return { sound, tags: clean };
  }
  function captionOf(raw) { const m = (raw || '').match(/__sound:(\{.*\})/); return m ? { text: raw.replace(m[0], '').trim(), sound: unpack(m[1]) } : { text: raw || '', sound: null }; }

  /* ── The parts of a post ── */
  const head = p => {
    const a = p.author, to = profileLink(p.user_id);
    return html`<div class="post-head"><a href="${to}" tabindex="-1" aria-hidden="true">${avatar(a)}</a>
      <div class="grow"><div class="row gap-1"><a class="post-by cut" href="${to}">${nameOf(a)}</a>${badge(a)}${a.followed_by_me === false && App.user.id !== p.user_id && html`<button type="button" class="link small follow-here" data-act="followAuthor" data-id="${p.user_id}">Follow</button>`}</div>
        <p class="tiny subtle row gap-1"><time datetime="${p.created_at}" title="${new Date(p.created_at).toLocaleString()}">${timeAgo(p.created_at)}</time>${p.region && html`<span>·</span>${icon('map-pin', 'i-12')}<span class="cut">${p.region}</span>`}${!p.published && html`<span class="tag">Only you</span>`}</p></div>
      ${typeBadge(p.type)}<div class="drop-spot"><button type="button" class="btn-icon" data-act="postMenu" aria-label="More" aria-expanded="false">${icon('ellipsis')}</button><div class="panel panel-post" hidden><button type="button" class="item" data-act="postToStory" ${cover(p) ? '' : new Html('disabled')}>${icon('clapperboard')} Add to my story</button>${mine(p) && html`<button type="button" class="item bad" data-act="postDelete">${icon('trash-2')} Delete post</button>`}</div></div></div>`;
  };
  const cover = p => (p.type === 'video' && p.media_url ? p.media_url : p.thumbnail_url || (p.type === 'image' ? p.media_url : null));
  const actions = p => html`<div class="post-acts">
      <button type="button" class="act like" data-act="like" aria-label="Like">${icon('heart', 'i-19')}<span></span></button>
      <button type="button" class="act talk" data-act="talk" aria-label="Comments" aria-expanded="false">${icon('message-circle', 'i-19')}<span></span></button>
      <button type="button" class="act" data-act="sharePost" aria-label="Share">${icon('share-2')}<span class="not-phone">Share</span></button>
      <span class="views" title="Views">${icon('eye', 'i-14')}<span>${count(p.views_count)}</span></span>
      <button type="button" class="act save" data-act="save" aria-label="Save">${icon('bookmark', 'i-19')}</button></div>`;
  function media(p, full) {
    const pic = p.thumbnail_url, u = safeUrl(p.media_url);
    if (p.type === 'video' && u) return full ? html`<video class="post-video" src="${u}" poster="${safeUrl(pic)}" controls playsinline preload="metadata"></video>`
      : html`<button type="button" class="post-play" data-act="play" aria-label="Play ${p.title}">${pic ? picture(pic, p.title, 'ratio-video') : html`<span class="ratio-video weave-fill"></span>`}<span class="play-sign">${icon('play', 'fill i-24')}</span>${p.duration && html`<span class="length">${p.duration}</span>`}</button>`;
    if (p.type === 'audio' && u) return html`${pic && picture(pic, '', full ? 'post-pic-full' : 'ratio-2', true)}<div class="post-audio">${icon('mic', 'gold')}<audio src="${u}" controls preload="none"></audio></div>`;
    const x = p.type === 'image' ? p.media_url || pic : pic;
    return x && (full ? picture(x, p.title, 'post-pic-full') : html`<a href="post.html?id=${p.id}" tabindex="-1" aria-hidden="true">${picture(x, p.title, 'post-pic')}</a>`);
  }
  const openFile = (p, cls) => (p.type === 'book' || p.type === 'document') && safeUrl(p.media_url) && html`<a class="btn wide ${cls}" href="${safeUrl(p.media_url)}" target="_blank" rel="noopener noreferrer">${icon('book-open')} Open the ${p.type}</a>`;
  function tags(p, max = 5) {
    const l = soundOf(p.tags).tags; if (!p.category && !l.length) return '';
    return html`<div class="tags">${p.category && html`<a class="gold" href="library.html?category=${encodeURIComponent(p.category)}">${p.category}</a>`}${l.slice(0, max).map(x => html`<a href="library.html?q=${encodeURIComponent(x)}">#${x}</a>`)}</div>`;
  }
  const card = p => { const { sound } = soundOf(p.tags); return html`<article class="card post" data-post="${p.id}">${head(p)}
      <div class="post-text">${p.title && html`<h2><a href="post.html?id=${p.id}">${p.title}</a></h2>`}${p.description && readMore(p.description)}${sound && html`<p class="sound-line">${icon('music', 'i-14')} <span class="cut">${sound.title}${sound.artist && ', ' + sound.artist}</span></p>`}</div>
      ${media(p)}${openFile(p, 'btn-line post-open')}${tags(p)}${actions(p)}<div class="talk-box" hidden></div><button type="button" class="talk-more" data-act="talk" hidden></button></article>`; };
  /** A post as a small card, for grids. */
  const tile = p => { const pic = p.thumbnail_url || (p.type === 'image' ? p.media_url : null); return html`<a class="card tile" href="post.html?id=${p.id}"><div class="tile-pic">${pic ? picture(pic) : html`<span class="weave-fill">${icon(SIGN[p.type] || 'file-text', 'i-34')}</span>`}${p.type === 'video' && html`<span class="play-sign small">${icon('play', 'fill')}</span>`}${p.duration && html`<span class="length">${p.duration}</span>`}</div>
      <div class="tile-text">${typeBadge(p.type)}<h3 class="clamp-2">${p.title || 'Untitled'}</h3><p class="tiny subtle row gap-3"><span class="grow cut">${nameOf(p.author)}</span><span class="row gap-1">${icon('heart', 'i-12')}${count(p.likes_count)}</span><span class="row gap-1">${icon('eye', 'i-12')}${count(p.views_count)}</span></p></div></a>`; };

  /** Bring the numbers and the pressed buttons of a post up to date, wherever it is on the page. */
  function paint(id) {
    const p = known.get(id); if (!p) return;
    $$(`[data-post="${CSS.escape(id)}"]`).forEach(el => {
      const like = $('.like', el), save = $('.save', el), talk = $('.talk', el); if (!like) return;
      like.setAttribute('aria-pressed', !!p.liked_by_user); like.setAttribute('aria-label', p.liked_by_user ? 'Unlike' : 'Like'); like.lastElementChild.textContent = count(p.likes_count);
      save.setAttribute('aria-pressed', !!p.saved_by_user); save.setAttribute('aria-label', p.saved_by_user ? 'Remove from saved' : 'Save');
      talk.lastElementChild.textContent = count(p.comments_count); $('.views span', el).textContent = count(p.views_count);
      const more = $('.talk-more', el), box = $('.talk-box', el); if (more && box) { more.hidden = !box.hidden || p.comments_count < 3; more.textContent = 'See ' + plural(p.comments_count, 'comment'); }
      const f = $('.follow-here', el); if (f) f.hidden = p.author.followed_by_me !== false;
      const h = $('[data-talk-title]', el.parentElement); if (h) h.textContent = p.comments_count ? plural(p.comments_count, 'comment') : 'Comments';
    });
  }
  function change(id, values) { const p = known.get(id); if (!p) return; Object.assign(p, values); paint(id); changed.forEach(f => f()); }
  const learn = p => { known.set(p.id, p); return p; };
  const postOf = b => known.get(b.closest('[data-post]').dataset.post);

  /** Like or save. The button changes at once; if the server says no, it changes back. */
  async function mark(p, table, flag) {
    const on = !p[flag], put = v => change(p.id, { [flag]: v, ...(table === 'likes' ? { likes_count: Math.max(0, p.likes_count + (v ? 1 : -1)) } : {}) });
    if (p['busy_' + table]) return; p['busy_' + table] = true; put(on);
    try { if (on) await db.from(table).insert({ post_id: p.id }); else await db.from(table).delete().eq('post_id', p.id).eq('user_id', App.user.id); if (table === 'saves') Store.drop('feed:saved'); }
    catch (e) { put(!on); throw e; } finally { delete p['busy_' + table]; }
  }

  /* ── Comments ── */
  async function loadTalk(id) {
    const c = talks.get(id), turn = ++c.turn;
    try { const l = await withAuthors(await db.from('comments').select().eq('post_id', id).order('created_at')); if (turn !== c.turn) return; c.list = l; c.error = null; }   // something was written meanwhile: this answer is old
    catch (e) { if (turn !== c.turn) return; if (!c.list) c.error = e; }
    paintTalk(id);
  }
  function paintTalk(id) {
    const c = talks.get(id), p = known.get(id);
    $$(`.talk-list[data-id="${CSS.escape(id)}"]`).forEach(box => {
      if (!c.list) { show(box, c.error ? failed(c.error, 'retryTalk') : waitingRows(2)); return; }
      if (!c.list.length) { show(box, html`<p class="none-left">No comments yet. Be the first.</p>`); return; }
      if (!box.querySelector('ul')) show(box, html`<ul class="talk-rows"></ul>`);
      showList(box.firstElementChild, c.list, x => html`<li class="${x.sending ? 'sending' : ''}"><a href="${profileLink(x.user_id)}">${avatar(x.author, 'sm')}</a><div class="grow"><div class="bubble"><a class="row gap-1" href="${profileLink(x.user_id)}"><b>${nameOf(x.author)}</b>${badge(x.author)}</a><p>${x.content}</p></div><p class="tiny subtle row gap-3">${x.sending ? 'Sending' : timeAgo(x.created_at)}${!x.sending && (App.user.id === x.user_id || mine(p)) && html`<button type="button" class="link-quiet" data-act="dropComment" data-id="${x.id}">Delete</button>`}</p></div></li>`);
    });
  }
  /** The comments of a post, with the box to write one. */
  function talk(where, p) {
    show(where, html`<form class="talk-form">${avatar(App.user, 'sm')}<input class="field round" name="content" maxlength="2000" placeholder="Write a comment" aria-label="Write a comment" autocomplete="off"><button class="btn btn-round" aria-label="Send">${icon('send')}</button></form><div class="talk-list" data-id="${p.id}"></div>`);
    const form = $('form', $(where)); needs(form, ['content']);
    form.addEventListener('submit', e => { e.preventDefault(); const v = form.elements.content.value.trim(); if (!v) return; form.reset(); form.dispatchEvent(new Event('input')); say(p.id, v).catch(x => { if (!form.elements.content.value) form.elements.content.value = v; form.dispatchEvent(new Event('input')); toast.error(x.message); }); });
    if (!talks.has(p.id)) talks.set(p.id, { list: null, turn: 0, error: null });
    paintTalk(p.id); loadTalk(p.id);
  }
  async function say(id, content) {
    const c = talks.get(id), tmp = { id: 'new-' + Date.now() + Math.random(), post_id: id, user_id: App.user.id, content, created_at: new Date().toISOString(), author: App.user, sending: true };
    c.turn++; c.list = [...(c.list || []), tmp]; paintTalk(id); change(id, { comments_count: known.get(id).comments_count + 1 });
    try { const [row] = await db.from('comments').insert({ post_id: id, content }); c.list = c.list.map(x => (x.id === tmp.id ? { ...row, author: App.user } : x)); paintTalk(id); loadTalk(id); }
    catch (e) { c.list = c.list.filter(x => x.id !== tmp.id); paintTalk(id); change(id, { comments_count: Math.max(0, known.get(id).comments_count - 1) }); throw e; }
  }

  document.addEventListener('follow', e => { for (const p of known.values()) if (p.user_id === e.detail.id) { p.author.followed_by_me = e.detail.on; paint(p.id); } });
  Object.assign(Actions, {
    like: b => { const p = postOf(b); if (!p.liked_by_user) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } return mark(p, 'likes', 'liked_by_user'); },
    save: b => { const p = postOf(b), on = !p.saved_by_user; const work = mark(p, 'saves', 'saved_by_user'); if (on) work.then(() => toast.ok('Saved. Find it in your profile.'), () => {}); return work; },
    talk: b => { const el = b.closest('[data-post]'), p = postOf(b), box = $('.talk-box', el), input = document.querySelector('#talk input'); if (!box) { if (input) input.focus(); return; } const open = box.hidden; box.hidden = !open; $('.talk', el).setAttribute('aria-expanded', open); if (open) talk(box, p); else box.innerHTML = ''; paint(p.id); },
    sharePost: async b => { const p = postOf(b); if (await share('post.html?id=' + p.id, p.title) !== 'no') api('view.php', { type: 'post', id: p.id, shared: true }).catch(() => {}); },
    play: b => { const p = postOf(b), v = make(html`<video class="post-video" src="${safeUrl(p.media_url)}" poster="${safeUrl(p.thumbnail_url)}" controls playsinline></video>`); b.replaceWith(v); const go = v.play(); if (go) go.catch(() => {}); },
    followAuthor: b => Follow.toggle(b.dataset.id, true),
    postMenu: b => { const m = b.nextElementSibling, open = m.hidden; $$('.panel-post').forEach(x => { x.hidden = true; x.previousElementSibling.setAttribute('aria-expanded', 'false'); }); m.hidden = !open; b.setAttribute('aria-expanded', open); },
    postToStory: async b => { const p = postOf(b), m = cover(p); b.closest('.panel').hidden = true; await Stories.add({ media_url: m, type: p.type === 'video' && m === p.media_url ? 'video' : 'image', caption: p.title }); },
    postDelete: b => { const p = postOf(b); b.closest('.panel').hidden = true; askFirst({ title: 'Delete this post?', text: 'Its likes and comments go too. This can\'t be undone.', run: async () => { const gone = await db.from('posts').delete().eq('id', p.id); if (!gone.length) throw problem('That post couldn\'t be deleted.'); Store.drop('feed:'); Store.drop('side:popular'); known.delete(p.id); document.dispatchEvent(new CustomEvent('postdeleted', { detail: p.id })); toast.ok('Post deleted.'); } }); },
    dropComment: async b => { const id = b.closest('.talk-list').dataset.id, c = talks.get(id); b.disabled = true; try { const gone = await db.from('comments').delete().eq('id', b.dataset.id); if (!gone.length) throw problem('That comment couldn\'t be deleted.'); c.turn++; c.list = c.list.filter(x => x.id !== b.dataset.id); paintTalk(id); change(id, { comments_count: Math.max(0, known.get(id).comments_count - 1) }); } finally { b.disabled = false; } },
    retryTalk: b => { const id = b.closest('.talk-list').dataset.id; talks.get(id).error = null; paintTalk(id); return loadTalk(id); },
  });

  /** A feed that keeps loading as you scroll.
      Posts.list('#feed', { tab: 'recent', type: 'video' }, { empty: html`...`, tiles: false }) */
  function list(where, filter, { empty: nothing, tiles = false, title = 'The posts didn\'t load', onCount } = {}) {
    const box = $(where), q = Object.entries(filter).filter(([, v]) => v).map(([k, v]) => k + '=' + encodeURIComponent(v === true ? 1 : v)).join('&'), key = 'feed:' + (filter.saved ? 'saved' : q);
    let posts = [], next = null, loading = false, gone = false, unwatch = () => {}, first = 0;
    const same = p => [p.title, p.description, p.media_url, p.thumbnail_url, p.type, p.region, p.published, p.author.avatar_url, nameOf(p.author), p.author.verified];
    const keep = () => { if (!gone && first) Store.set(key, { posts: posts.slice(0, first), next: posts.length <= first ? next : 'more' }); };
    const ask = cursor => api('feed.php?' + q + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''));
    const wait = () => (tiles ? waitingCards(8, 'grid-4') : waitingPosts(3));
    function draw() {
      if (gone) return; unwatch(); if (onCount) onCount(posts.length);
      if (!posts.length) { show(box, nothing || ''); return; }
      let rows = $('.feed-rows', box); if (!rows) { show(box, html`<div class="feed-rows ${tiles ? 'grid-4' : 'stack-5'}"></div><div class="feed-end"></div>`); rows = $('.feed-rows', box); }
      if (tiles) showList(rows, posts, tile); else { showList(rows, posts, card, { same }); posts.forEach(p => paint(p.id)); }
      const end = $('.feed-end', box);
      if (next) { show(end, ''); unwatch = nearEnd(end, more); } else show(end, posts.length > 4 && !tiles ? html`<p class="none-left">You've seen everything here. Murakoze!</p>` : '');
    }
    const put = l => { const seen = new Set(posts.map(p => p.id)); posts = [...posts, ...l.filter(p => !seen.has(p.id) && seen.add(p.id)).map(p => { const old = known.get(p.id); return old ? Object.assign(old, p) : learn(p); })]; };
    async function more() {
      if (loading || gone || !next) return; loading = true; const end = $('.feed-end', box); show(end, tiles ? waitingCards(4, 'grid-4') : waitingPosts(1));
      try { const r = await ask(next); if (gone) return; next = r.next; put(r.posts); loading = false; draw(); }
      catch (e) { loading = false; unwatch(); show(end, html`<button type="button" class="btn btn-line wide" data-more>More didn't load. Try again</button>`); $('[data-more]', end).onclick = more; }
    }
    async function start() {
      const old = Store.get(key); if (old) { posts = []; put(old.posts); first = posts.length; next = null; draw(); } else show(box, wait());
      try { const r = await ask(null); if (gone) return; posts = []; put(r.posts); first = posts.length; next = r.next; keep(); draw(); }
      catch (e) { if (gone) return; if (!old) { show(box, failed(e, '', title)); $('.empty', box).append(make(html`<div class="empty-act"><button type="button" class="btn">${icon('refresh-cw')} Try again</button></div>`)); $('.empty-act button', box).onclick = start; } else toast.error(e.message); }
    }
    changed.push(keep);
    const drop = e => { if (posts.some(p => p.id === e.detail)) { posts = posts.filter(p => p.id !== e.detail); keep(); draw(); } }; document.addEventListener('postdeleted', drop);
    start();
    return { stop() { gone = true; unwatch(); const i = changed.indexOf(keep); if (i >= 0) changed.splice(i, 1); document.removeEventListener('postdeleted', drop); }, again: start };
  }
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.drop-spot')) $$('.panel-post').forEach(x => { x.hidden = true; }); });
  return { list, card, tile, head, actions, media, openFile, tags, talk, paint, learn, soundOf, captionOf, packSound, typeBadge };
})();
