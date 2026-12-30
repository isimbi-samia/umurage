/* Umurage Hub: lists of people. Ticking people from a search (invitations), and the followers and following pages. */
const People = (() => {
  /** Tick people: const p = People.picker('#box', ids => ...);  p.chosen */
  function picker(where, onChange, max = 20) {
    const self = { chosen: [], clear() { self.chosen = []; paint(); } }; let list = null, turn = 0, suggested = null;
    show(where, html`<div class="search mb-2"><input class="field" type="text" placeholder="Search by name" aria-label="Search by name"></div><div class="pick-rows"></div>`);
    const box = $(where), rows = $('.pick-rows', box);
    const paint = () => show(rows, !list ? waitingRows(3) : !list.length ? html`<p class="none">Nobody found.</p>` : list.map(p => { const on = self.chosen.includes(p.id); return html`<button type="button" class="person" role="checkbox" aria-checked="${on ? 'true' : 'false'}" data-id="${p.id}" ${!on && self.chosen.length >= max ? new Html('disabled') : ''}>${avatar(p)}<span class="grow"><b class="cut">${nameOf(p)}</b><small class="cut">@${p.username}</small></span><i class="check">${on && icon('check', 'i-14')}</i></button>`; }));
    async function find(q) { const n = ++turn; if (!q && suggested) { list = suggested; paint(); return; } list = null; paint(); try { const l = await (q ? findPeople(q) : suggestedPeople()); if (!q) suggested = l; if (n === turn) list = l; } catch (e) { if (n === turn) list = []; toast.error(e.message); } if (n === turn) paint(); }
    searchBox($('.search', box), find);
    rows.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; const id = b.dataset.id; self.chosen = self.chosen.includes(id) ? self.chosen.filter(x => x !== id) : [...self.chosen, id]; paint(); onChange(self.chosen); });
    find(''); return self;
  }
  /** Who follows someone (kind 'followers'), and who they follow ('following'). */
  function page(kind) {
    const id = param('user') || App.user.id, me = id === App.user.id, tail = me ? '' : '?user=' + encodeURIComponent(id); let list = [], find = '';
    const mine = kind === 'followers' ? 'following_id' : 'follower_id', theirs = kind === 'followers' ? 'follower_id' : 'following_id';
    $('#back').href = 'profile.html' + tail;
    if (!me) db.from('public_profiles').select('id,username,full_name').eq('id', id).first().then(p => { $('#back span').textContent = nameOf(p); }, () => {});
    tabs('#which', kind, k => { location.replace(k + '.html' + tail); });
    searchBox('#find', v => { find = v.toLowerCase(); draw(); }, 100);
    function draw() {
      $('#findBox').hidden = list.length < 9; const l = list.filter(p => !find || `${p.full_name} ${p.username}`.toLowerCase().includes(find));
      show('#list', l.length ? html`<ul class="card people">${l.map(p => html`<li><a class="row gap-3 grow" href="${profileLink(p.id)}">${avatar(p, 'lg')}<span class="grow"><b class="row gap-1"><span class="cut">${nameOf(p)}</span>${badge(p)}</b><small class="cut">@${p.username} · ${roleName(p.role)}</small></span></a>${p.id !== App.user.id && Follow.button(p.id)}</li>`)}</ul>`
        : empty({ sign: 'users', title: find ? 'Nobody matches that name' : kind === 'followers' ? 'No followers yet' : 'Not following anyone yet' }));
    }
    const load = () => { if (!list.length) show('#list', waitingRows(6)); return remembered(`people:${kind}:${id}`, async () => (await withAuthors(await db.from('follows').select('id,follower_id,following_id').eq(mine, id).order('created_at', { ascending: false }), theirs)).map(r => r.author).filter(a => a.username), l => { list = l; draw(); }, e => show('#list', failed(e, 'retry'))); };
    Actions.retry = load; return load();
  }
  return { picker, page };
})();
