App.start(user => {
  const id = param('user') || user.id, mine = id === user.id; let p = null, list = null, tab = ['recordings', ...(mine ? ['saved'] : [])].includes(param('tab')) ? param('tab') : 'posts';
  const q = mine ? '' : '?user=' + encodeURIComponent(id);
  const stat = (n, one, many, to) => { const inside = html`<b>${count(n)}</b><small>${n === 1 ? one : many}</small>`; return to ? html`<a href="${to}${q}">${inside}</a>` : html`<span>${inside}</span>`; };
  function draw(now) {
    p = now; if (!p) { show('#person', empty({ sign: 'user-x', title: 'This person isn\'t here any more', action: html`<a class="btn" href="index.html">Back to the feed</a>` })); $('#below').hidden = true; return; }
    if (!mine) document.title = nameOf(p) + ' · Umurage Hub'; $('#below').hidden = false;
    show('#person', html`<div class="card clip mb-5"><div class="cover"><img src="${safeUrl(p.cover_image_url) || 'assets/img/inyambo.webp'}" alt="">${mine && html`<button type="button" class="cover-button" data-act="photo" data-what="cover_image_url">${icon('image-plus', 'i-16')} Change cover</button>`}</div>
      <div class="person-body"><div class="row between person-top"><div class="person-face">${avatar(p, 'xxl')}${mine && html`<button type="button" class="face-button" data-act="photo" data-what="avatar_url" aria-label="Change your photo">${icon('camera', 'i-16')}</button>`}</div>
        <div class="row gap-2">${mine ? html`<a class="btn btn-line" href="edit-profile.html">${icon('pencil', 'i-16')} Edit</a><a class="btn-icon boxed" href="settings.html" aria-label="Settings">${icon('settings')}</a>` : html`<button type="button" class="btn btn-line" data-act="chat" data-id="${id}" aria-label="Message">${icon('message-circle')} <span class="not-phone">Message</span></button>${Follow.button(id, 'follow-big')}`}</div></div>
        <h1 class="row gap-2">${nameOf(p)}${badge(p)}</h1><p class="small muted">@${p.username} · ${p.verified && p.verified_type ? p.verified_type : roleName(p.role)}</p>
        ${p.bio ? html`<p class="lines small mt-3">${p.bio}</p>` : mine && html`<p class="mt-3"><a class="link small" href="edit-profile.html">Say a few words about yourself</a></p>`}
        <p class="facts mt-3">${p.location && html`<span>${icon('map-pin', 'i-14')} ${p.location}</span>`}<span>${icon('calendar-days', 'i-14')} Joined ${new Date(p.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</span></p>
        ${Array.isArray(p.interests) && p.interests.length > 0 && html`<div class="tags mt-3 no-pad">${p.interests.map(i => html`<span>${i}</span>`)}</div>`}
        <div class="stats">${stat(p.posts_count, 'Post', 'Posts')}${stat(p.followers_count, 'Follower', 'Followers', 'followers.html')}${stat(p.following_count, 'Following', 'Following', 'following.html')}</div></div></div>`);
  }
  function open() {
    if (list) list.stop(); list = null; const box = $('#list');
    if (tab === 'posts') list = Posts.list(box, { user: id, tab: 'recent' }, { empty: empty({ sign: 'book-open', title: 'No posts yet', text: mine ? 'What you share will show here.' : 'Nothing has been shared here yet.', action: mine && html`<a class="btn" href="upload.html">Share something</a>` }) });
    else if (tab === 'saved') list = Posts.list(box, { saved: true }, { empty: empty({ sign: 'bookmark', title: 'Nothing saved yet', text: 'Tap the bookmark on a post to keep it here.' }) });
    else { show(box, waitingPosts(1)); return remembered('recordings:' + id, () => Recordings.load(id), l => { if (tab !== 'recordings') return; show(box, l.length ? html`<div class="stack-4">${l.map(Recordings.card)}</div>` : empty({ sign: 'mic', title: 'No recordings yet', text: mine && 'Record a story from an elder, a song or a proverb.', action: mine && html`<a class="btn" href="oral-history.html?record=1">Record one</a>` })); }, e => show(box, failed(e, 'retryList'))); }
  }
  const load = () => { if (!p) show('#person', html`<div class="card clip mb-5" aria-busy="true"><div class="cover bone"></div><div class="person-body"><div class="person-top"><span class="bone bone-face"></span></div>${bone('w-50')}${bone('w-25 thin')}</div></div>`); return remembered('person:' + id, () => db.from('public_profiles').select().eq('id', id).first(), draw, e => show('#person', failed(e))); };
  if (!mine) $('#show [data-value="saved"]').remove();
  tabs('#show', tab, v => { tab = v; setParams({ tab: v === 'posts' ? '' : v }); open(); });
  document.addEventListener('follow', e => { if (e.detail.id === id && p) { draw({ ...p, followers_count: Math.max(0, p.followers_count + (e.detail.on ? 1 : -1)) }); } });
  document.addEventListener('recordings', () => { if (tab === 'recordings') open(); });
  Object.assign(Actions, { retry: load, retryList: open, photo: b => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { const f = i.files[0]; if (!f) return; const done = busy(b, b.dataset.what === 'avatar_url' ? ' ' : 'Saving'); try { await App.saveProfile({ [b.dataset.what]: await uploadFile(f) }); await load(); toast.ok('Your profile is saved.'); } catch (e) { toast.error(e.message); done(); } }; i.click(); } });
  load(); open();
});
