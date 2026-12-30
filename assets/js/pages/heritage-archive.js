App.start(() => {
  let all = [], find = '', kind = 'All';
  function draw() {
    const l = all.filter(r => (kind === 'All' || r.category === kind) && (!find || [r.title, r.description, r.elder_name, r.region, r.language, r.transcript].some(v => v && v.toLowerCase().includes(find))));
    const many = f => new Set(all.map(f).filter(Boolean)).size;
    $('#numbers').hidden = !all.length;
    show('#numbers', [[all.length, 'Stories kept'], [many(r => r.elder_name || r.storyteller_name), 'Storytellers'], [many(r => r.language), 'Languages'], [many(r => r.user_id), 'Contributors']].map(([n, x]) => html`<div><dd>${count(n)}</dd><dt>${x}</dt></div>`));
    if (l.length) { if (!$('#list > .grid-2')) show('#list', html`<div class="grid-2"></div>`); showList('#list > .grid-2', l, Recordings.card); }
    else show('#list', all.length ? empty({ sign: 'search-x', title: 'Nothing here matches', action: html`<button type="button" class="btn btn-line" data-act="all">Show everything</button>` }) : empty({ sign: 'landmark', title: 'The archive is waiting for its first story', text: 'Record a voice, upload a file, or write down a proverb.', action: html`<button type="button" class="btn" data-act="keep">${icon('plus')} Add to the archive</button>` }));
  }
  const load = () => { if (!all.length) show('#list', waitingPosts(2)); return remembered('recordings:all', () => Recordings.load(), l => { all = l; draw(); }, e => show('#list', failed(e))); };
  const box = searchBox('#find', v => { find = v.toLowerCase(); draw(); }, 120), chips = tabs('#kind', kind, v => { kind = v; draw(); });
  Object.assign(Actions, { retry: load, keep: () => Recordings.keep('write'), all: () => { box.set(''); chips.set('All'); find = ''; kind = 'All'; draw(); } });
  document.addEventListener('recordings', load); load();
});
