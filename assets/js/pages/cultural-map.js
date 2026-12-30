App.start(() => {
  /* Small letters without accents or apostrophes, so "inyambo" finds "Inyambo" and "kings" finds "King's". */
  const plain = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '');
  const KIND = Object.fromEntries(Lists.places), kindName = k => KIND[k] || 'Other';
  /* The search, the filters and the chosen place live in the address, so they can be shared and survive a refresh. */
  let places = null, id = param('place'), q = param('q'), prov = param('province'), kind = param('category'), lastView = null;
  const pins = new Map(), map = RwandaMap.make($('#map'));

  function found() {
    const words = plain(q).split(/\s+/).filter(Boolean);
    return places.filter(p => (!prov || p.province === prov) && (!kind || p.category === kind) && words.every(w => plain([p.name, p.kinyarwanda_name, ...(p.alternative_names || []), p.district, p.sector, p.cell, p.province, t(kindName(p.category)), kindName(p.category), p.description].join(' ')).includes(w)));
  }
  function drawPins(list, one) {
    const want = new Map([...list, ...(one && !list.includes(one) ? [one] : [])].map(p => [p.id, p]));
    for (const [k, m] of pins) if (!want.has(k) || m._on !== (k === id)) { m.remove(); pins.delete(k); }
    for (const p of want.values()) if (!pins.has(p.id)) {
      const on = p.id === id, m = L.marker([p.latitude, p.longitude], { icon: RwandaMap.pin(on), title: p.name, alt: p.name, zIndexOffset: on ? 1000 : 0 }).addTo(map);
      m.bindTooltip(esc(p.name), { direction: 'top' }); m.on('click', () => choose(p.id)); m._on = on; pins.set(p.id, m);
    }
  }
  /** Move the map to the chosen place, or to everything that matches. */
  function look(list, one) {
    const now = one ? one.id : list.map(p => p.id).join(); if (now === lastView) return; const first = lastView === null; lastView = now;
    const o = RwandaMap.still() || first ? { animate: false } : { duration: 0.9 };
    if (one) map.flyTo([one.latitude, one.longitude], Math.max(map.getZoom(), 12), o);
    else if (!list.length || !(q || prov || kind)) map.flyToBounds(RwandaMap.RWANDA, o);
    else map.flyToBounds(L.latLngBounds(list.map(p => [p.latitude, p.longitude])), { ...o, padding: [50, 50], maxZoom: 13 });
  }
  function draw() {
    if (!places) return;
    const list = found(), one = places.find(p => p.id === id), kinds = Lists.places.filter(([k]) => places.some(p => p.category === k)), pick = $('#kind');
    pick.hidden = kinds.length < 2; show(pick, html`<option value="" data-i18n>All Categories</option>${kinds.map(([k, n]) => html`<option value="${k}" data-i18n>${n}</option>`)}`); pick.value = kind;
    drawPins(list, one); look(list, one);
    if (one) { details(one); return; }
    show('#list', !places.length ? empty({ plain: true, sign: 'map-pin', title: html`<span data-i18n>No verified cultural locations are available yet.</span>`, text: html`<span data-i18n>Verified heritage locations will appear here as they are reviewed and published.</span>` })
      : !list.length ? empty({ plain: true, sign: 'search-x', title: html`<span data-i18n>No cultural locations match your search.</span>`, action: html`<button type="button" class="btn btn-line" data-act="all">Show every place</button>` })
        : html`<p class="map-count" aria-live="polite">${list.length} ${list.length === 1 ? 'verified location' : 'verified locations'}${id && '. The place in this link is no longer on the map.'}</p><div class="pad-2">${list.map(p => html`<button type="button" class="place-row" data-act="place" data-id="${p.id}"><span class="sign-box">${safeUrl(p.image_url) ? html`<img src="${safeUrl(p.image_url)}" alt="" loading="lazy" data-hide>` : icon('map-pin')}</span><span class="grow"><b class="cut">${p.name}</b><small class="cut"><span data-i18n>${kindName(p.category)}</span>${p.district && ' · ' + p.district}</small></span></button>`)}</div>`);
  }
  let shown = null;
  function details(p) {
    if (shown === p.id && $('.place')) return; shown = p.id;
    const where = [p.sector, p.district, p.province && (p.province === 'Kigali' ? 'Kigali City' : p.province + ' ' + t('Province'))].filter(Boolean).join(', ');
    show('#list', html`<div class="place"><button type="button" class="btn btn-quiet" data-act="allPlaces">${icon('arrow-left')} All places</button>${picture(p.image_url, p.name, 'place-pic', true)}<div class="place-text"><span class="badge" data-i18n>${kindName(p.category)}</span><h2>${p.name}</h2>${p.kinyarwanda_name && p.kinyarwanda_name !== p.name && html`<p class="small muted"><i>${p.kinyarwanda_name}</i></p>`}${where && html`<p class="small muted row gap-1">${icon('map-pin', 'i-14')} ${where}</p>`}
      <div class="row wrap mt-4"><a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/directions?to=${p.latitude}%2C${p.longitude}">${icon('navigation')} Directions</a><button type="button" class="btn btn-line" data-act="sharePlace">${icon('share-2')} Share</button></div>
      ${p.description && html`<p class="lines mt-4">${p.description}</p>`}${p.historical_context && html`<p class="lines muted mt-4">${p.historical_context}</p>`}<div id="sources"></div></div></div>`);
    $('#list').scrollTop = 0;
    db.from('public_cultural_place_sources').select().eq('place_id', p.id).then(l => { if (shown !== p.id || !l.length) return; show('#sources', html`<h3>${icon('book-open', 'i-16 gold')} <span data-i18n>Sources & Citations</span></h3><ul>${l.map(s => html`<li>${/^https?:/i.test(s.source_url || '') ? html`<a class="link" href="${s.source_url}" target="_blank" rel="noopener noreferrer">${s.source_title} ${icon('external-link', 'i-12')}</a>` : s.source_title}${s.source_organization && ', ' + s.source_organization}</li>`)}</ul>`); }, e => console.error(e));
  }
  function change(v) { ({ id, q, prov, kind } = { id, q, prov, kind, ...v }); if (!id) shown = null; setParams({ place: id, q, province: prov, category: kind }); draw(); }
  function choose(x) { change({ id: x }); if (innerWidth < 1024) $('#mapCard').scrollIntoView({ behavior: RwandaMap.still() ? 'auto' : 'smooth', block: 'start' }); }

  const find = searchBox('#find', v => change({ q: v, id: '' })); find.set(q);
  const provinces = tabs('#province', prov, v => change({ prov: v, id: '' }));
  $('#kind').addEventListener('change', e => change({ kind: e.target.value, id: '' }));
  const load = () => { if (!places) show('#list', waitingRows(6)); show('#mapError', ''); $('#mapCard').hidden = false; return remembered('places', () => db.from('public_cultural_places').select().order('name').limit(1000), l => { places = l; shown = null; draw(); }, e => { $('#mapCard').hidden = true; show('#mapError', failed(e, 'retry', html`<span data-i18n>We couldn't load cultural locations right now.</span>`)); }); };
  Object.assign(Actions, {
    retry: load, place: b => choose(b.dataset.id), allPlaces: () => change({ id: '' }), all: () => { find.set(''); provinces.set(''); change({ q: '', prov: '', kind: '', id: '' }); },
    sharePlace: () => share('cultural-map.html?place=' + id, places.find(p => p.id === id).name),
  });
  document.addEventListener('langchange', () => { shown = null; draw(); });
  load();

  /* ── Suggest a place ── */
  let small = null, spot = null;
  show('#placeKind', Lists.places.map(([k, n]) => html`<option value="${k}" data-i18n ${k === 'heritage_site' ? new Html('selected') : ''}>${n}</option>`));
  Actions.suggest = () => {
    Modal.open('suggestWindow'); if (small) { small.invalidateSize(); return; }
    small = RwandaMap.make($('#pinMap'), { maxBounds: [[-3.4, 28.3], [-0.5, 31.5]] });
    small.on('click', e => { if (spot) spot.setLatLng(e.latlng); else spot = L.marker(e.latlng, { icon: RwandaMap.pin(true), draggable: true }).addTo(small); });
  };
  onSend('#placeForm', async f => {
    if (!spot) throw problem('Tap the map to mark the spot.');
    const at = spot.getLatLng(); await api('places.php', { ...f, latitude: +at.lat.toFixed(6), longitude: +at.lng.toFixed(6) });
    $('#placeForm').reset(); spot.remove(); spot = null; Modal.close('suggestWindow'); toast.ok('Murakoze! It will show on the map once it has been checked.');
  }, 'Sending');
});
