App.start(() => {
  const KINDS = { personal_note: ['Note', 'file-text'], image: ['Photo', 'image', 'image/*'], audio: ['Sound', 'mic', 'audio/*'], video: ['Video', 'video', 'video/*'] }; let items = null;
  function draw(l) {
    items = l; if (!l.length) { show('#list', empty({ sign: 'heart-handshake', title: 'Start your family\'s collection', text: 'Keep a photo, a voice or a note about where you come from.', action: html`<button type="button" class="btn" data-act="open" data-window="keepWindow">${icon('plus')} Add</button>` })); return; }
    if (!$('#list > .grid-3:not([aria-busy])')) show('#list', html`<div class="grid-3 top-items"></div>`);
    showList('#list > .grid-3', l, i => { const d = i.item_data || {}, [name, sign] = KINDS[i.item_type] || KINDS.personal_note, u = safeUrl(d.media_url); return html`<article class="card clip kept">${u && (i.item_type === 'video' ? html`<video src="${u}" controls preload="metadata"></video>` : i.item_type === 'audio' ? html`<audio src="${u}" controls preload="none"></audio>` : picture(u, d.title, 'kept-pic'))}<div class="pad-4"><div class="row top"><h3 class="grow">${d.title || 'No title'}</h3><button type="button" class="btn-icon quiet-bad" data-act="drop" data-id="${i.id}" aria-label="Delete ${d.title || 'this'}">${icon('trash-2')}</button></div>${d.description && readMore(d.description)}<p class="tiny subtle row gap-1 mt-2">${icon(sign, 'i-14')} ${name} · ${timeAgo(i.created_at)}</p></div></article>`; });
  }
  const load = () => { if (!items) show('#list', waitingCards(3)); return remembered('my-heritage', () => db.from('heritage_saves').select().order('created_at', { ascending: false }).limit(300), draw, e => show('#list', failed(e))); };
  Actions.retry = load;
  Actions.drop = b => askFirst({ title: 'Delete this?', text: 'It can\'t be brought back.', run: async () => { await db.from('heritage_saves').delete().eq('id', b.dataset.id); await load(); toast.ok('Deleted.'); } });

  let kind = 'personal_note', file = null; const form = $('#keepForm');
  function setKind(v) { kind = v; const [name, , accept] = KINDS[v], at = $('#fileSpot'), fresh = at.cloneNode(false); at.replaceWith(fresh); file = accept ? filePick(fresh, { accept, label: `Choose a ${name.toLowerCase()} file`, wrong: `That isn't a ${name.toLowerCase()} file.` }) : null; }
  const kinds = tabs('#kind', kind, setKind); needs(form, ['title']);
  onSend(form, async (f, say) => {
    if (file && !file.file) throw problem('Choose a file first.'); const media_url = file ? await uploadFile(file.file, p => say(`Uploading ${p}%`)) : null; say('Saving');
    const item_id = window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'item-' + Date.now(); await db.from('heritage_saves').insert({ item_type: kind, item_id, item_data: { title: f.title, description: f.description, media_url } });
    form.reset(); kinds.set('personal_note'); setKind('personal_note'); Modal.close('keepWindow'); toast.ok('Saved.'); await load();
  }, 'Saving');
  load();
});
