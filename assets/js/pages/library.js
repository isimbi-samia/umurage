App.start(() => {
  let feed = null, q = param('q'), category = param('category'), type = param('type'), turn = 0, posts = 0, books = 0;
  const box = $('#subject'); box.append(...Lists.categories.concat(category && !Lists.categories.includes(category) ? [category] : []).map(c => make(html`<option>${c}</option>`))); box.value = category;
  const any = () => q || category || type;
  const nothing = () => (any()
    ? empty({ sign: 'search-x', title: 'Nothing found', text: q ? `Nothing matches "${q}" here.` : 'Nothing has been shared here yet.', action: html`<button type="button" class="btn btn-line" data-act="all">Show everything</button>` })
    : empty({ sign: 'book-open', title: 'The library is empty', text: 'Share the first book, picture or story.', action: html`<a class="btn" href="upload.html">Share something</a>` }));

  /** Books kept by the library itself, above what people shared. */
  async function shelf() {
    const n = ++turn;
    let b = db.from('library_items').select().order('created_at', { ascending: false }).limit(60);
    if (category) b = b.eq('category', category); if (type) b = b.eq('type', type);
    if (q) b = b.or(['title', 'author', 'description'].map(c => [c, 'ilike', contains(q)]));
    let list = []; try { list = await b; } catch (e) { console.error(e); }
    if (n !== turn) return; books = list.length; $('#shelf').hidden = !books; both();
    show('#books', list.map(x => { const url = safeUrl(x.file_url || x.media_url), inside = html`<span class="book-pic">${safeUrl(x.thumbnail_url) ? html`<img src="${safeUrl(x.thumbnail_url)}" alt="" data-hide>` : icon('book-open', 'i-21')}</span><span class="grow"><b class="clamp-2">${x.title}</b><small class="cut">${[x.author, x.year_created].filter(Boolean).join(', ')}</small>${url && html`<small class="gold">${icon('external-link', 'i-12')} Open</small>`}</span>`;
      return url ? html`<a class="card lift book" href="${url}" target="_blank" rel="noopener noreferrer" data-book="${x.id}">${inside}</a>` : html`<div class="card book">${inside}</div>`; }));
  }
  /** When the shelf has something, an empty list under it says nothing. */
  const both = () => { const e = $('#feed > .empty'); if (e && !e.hasAttribute('role')) e.hidden = books > 0 && !posts; };
  function load() {
    setParams({ q, category, type }); if (feed) feed.stop();
    feed = Posts.list('#feed', { tab: q ? '' : 'recent', q, category, type, limit: 18 }, { tiles: true, empty: nothing(), onCount: n => { posts = n; setTimeout(both); } }); shelf();
  }
  const find = searchBox('#find', v => { q = v; load(); }); find.set(q);
  const kind = tabs('#kind', type, v => { type = v; load(); });
  box.addEventListener('change', () => { category = box.value; load(); });
  Actions.all = () => { q = category = type = ''; find.set(''); kind.set(''); box.value = ''; load(); };
  $('#books').addEventListener('click', e => { const b = e.target.closest('[data-book]'); if (b) countView('library', b.dataset.book); });
  load();
});
