/* For administrators: everything that waits for a decision. The server checks that the person is one. */
App.start(user => {
  if (!user.is_admin) { show('#admins', empty({ sign: 'lock', title: 'This page is for administrators', action: html`<a class="btn" href="index.html">Back to the feed</a>` })); return; }
  let data = null, kind = 'verification', no = null;
  const fact = (k, v) => v && html`<div><dt>${k}</dt><dd>${v}</dd></div>`, name = r => r.full_name || r.business_name || r.name;
  const out = u => (/^https?:\/\/\S+$/i.test(u) ? html`<a class="link row gap-1" href="${u}" target="_blank" rel="noopener noreferrer">${icon('external-link', 'i-14')} ${u}</a>` : html`<span>${u}</span>`);
  function draw() {
    tabCount('#kind', 'verification', data.verification.length); tabCount('#kind', 'seller', data.sellers.length); tabCount('#kind', 'place', data.places.length);
    const rows = kind === 'verification' ? data.verification : kind === 'seller' ? data.sellers : data.places; if (!rows.length) { show('#list', empty({ sign: 'check-check', title: 'Nothing is waiting' })); return; }
    if (!$('#list > .requests')) show('#list', html`<div class="requests stack-4"></div>`);
    showList('#list > .requests', rows, r => html`<article class="card pad request"><div class="row gap-3">${kind !== 'place' && avatar({ ...r, full_name: name(r) })}<div class="grow"><h2>${name(r)}</h2><small>${r.username ? html`<a href="${profileLink(r.user_id || r.created_by)}">@${r.username}</a>` : 'Starter list'} · ${timeAgo(r.created_at)}</small></div>${r.category && html`<span class="badge">${String(r.category).replace(/_/g, ' ')}</span>`}</div>
      <dl>${fact('About', r.biography || r.description)}${fact('Work', r.evidence_description)}${fact('Awards', r.awards)}${fact('Published', r.published_works)}${Array.isArray(r.evidence_links) && r.evidence_links.length > 0 && fact('Links', r.evidence_links.map(out))}${kind === 'seller' && html`${fact('Phone', r.phone)}${fact('Email', r.email)}${fact('Where', [r.city, r.district].filter(Boolean).join(', '))}`}
        ${kind === 'place' && html`${fact('History', r.historical_context)}${fact('Where', html`<a class="link" target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/?mlat=${Number(r.latitude)}&mlon=${Number(r.longitude)}#map=15/${Number(r.latitude)}/${Number(r.longitude)}">${[r.district, r.province].filter(Boolean).join(', ') || 'See the spot'} (${Number(r.latitude).toFixed(4)}, ${Number(r.longitude).toFixed(4)})</a>`)}${fact('Source', r.sources)}`}</dl>
      <div class="row end"><button type="button" class="btn btn-quiet" data-act="turnDown" data-id="${r.id}" data-name="${name(r)}">Turn down</button><button type="button" class="btn" data-act="approve" data-id="${r.id}">Approve</button></div></article>`, { key: r => kind + r.id });
  }
  const load = async () => { if (!data) show('#list', waitingPosts(2)); try { data = await api('review.php'); draw(); } catch (e) { if (!data) show('#list', failed(e)); else toast.error(e.message); } };
  tabs('#kind', kind, v => { kind = v; if (data) draw(); });
  Object.assign(Actions, {
    retry: load,
    approve: async b => { const done = busy(b); try { await api('review.php', { kind, id: b.dataset.id, approve: true }); toast.ok('Approved.'); if (kind === 'place') Store.drop('places'); } catch (e) { done(); throw e; } finally { await load(); } },
    turnDown: b => { no = b.dataset.id; $('#noForm').reset(); $('#noWindow .modal-title').textContent = `Turn down ${b.dataset.name}?`; Modal.open('noWindow'); },
  });
  onSend('#noForm', async f => { try { await api('review.php', { kind, id: no, approve: false, note: f.note }); toast.ok('Turned down.'); Modal.close('noWindow'); } finally { load(); } }, 'Saving');
  load(); setInterval(() => { if (!document.hidden) load(); }, 60000);
});
