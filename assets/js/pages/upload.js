App.start(() => {
  const DOCS = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.epub,.txt,.rtf';
  const KINDS = { image: ['image/*', 'a picture', 'Picture'], video: ['video/*', 'a video', 'Video'], audio: ['audio/*', 'a sound file', 'Audio'], article: ['', '', 'Writing'], book: [DOCS, 'a book (PDF or EPUB)', 'Book'], document: [DOCS, 'a document', 'Document'], story: ['image/*,video/*', 'a picture or a short video', 'Story, 24 hours'] };
  const kindOf = f => (/^image\//.test(f.type) ? 'image' : /^video\//.test(f.type) ? 'video' : /^audio\//.test(f.type) ? 'audio' : /\.(pdf|docx?|pptx?|xlsx?|epub|txt|rtf)$/i.test(f.name) ? 'document' : null);
  const fits = (k, f) => { const is = kindOf(f); return k === is || (k === 'book' && is === 'document') || (k === 'story' && (is === 'image' || is === 'video')); };
  let kind = KINDS[param('type')] ? param('type') : 'image', duration = null, song = null, mute = false, sent = false, turn = 0;
  const form = $('#shareForm'), text = form.elements.description, title = form.elements.title;
  const file = filePick('#file', { accept: 'image/*', label: '', onPick: pick }), cover = filePick('#cover', { accept: 'image/*', label: 'Choose a cover', wrong: 'A cover has to be a picture.' });
  const off = needs(form, [], () => kind === 'story' || !!title.value.trim());

  function setup() {
    const [accept, say] = KINDS[kind], story = kind === 'story', writing = kind === 'article';
    $('#file').hidden = !accept; file.setup({ accept: accept || 'image/*', label: `Choose ${say}, or drop it here`, hint: App.uploadMax ? 'Up to ' + fileSize(App.uploadMax) : '' });
    $('#titleBox').hidden = $('#postOnly').hidden = story; title.required = !story; $('#textLabel').textContent = story ? 'Caption' : writing ? 'Your text' : 'About it';
    text.rows = writing ? 12 : 4; text.maxLength = story ? 300 : 50000; text.placeholder = story ? 'Say something about it' : writing ? '' : 'What it shows, where it comes from, why it matters';
    $('#coverBox').hidden = kind === 'image'; $('#coverLabel').textContent = 'Cover picture' + (kind === 'video' ? ' (taken from the video, change it if you like)' : ' (optional)'); $('#shareButton').textContent = story ? 'Post story' : 'Share'; drawSong(); off();
  }
  async function pick(f) {
    formError(form, ''); duration = null; const n = ++turn; if (!f) { cover.clear(); file.set(null); drawSong(); return; }
    if (!fits(kind, f)) { const is = kindOf(f); if (!is) { formError(form, 'That kind of file can\'t be shared here.'); return; } kind = is; kinds.set(is); setup(); toast.info(`That's ${KINDS[is][1]}, so it's set to ${KINDS[is][2]}.`); }
    if (f.type.startsWith('image/')) f = await shrinkPicture(f);
    if (App.uploadMax && f.size > App.uploadMax) { formError(form, `That file is ${fileSize(f.size)}. This site takes files up to ${fileSize(App.uploadMax)}.`); return; }
    if (n !== turn) return; file.set(f); drawSong();
    if (kind === 'video' || kind === 'audio') { const k = kind, [d, still] = await Promise.all([mediaLength(f, k), k === 'video' ? videoCover(f) : null]); if (n !== turn) return; duration = d; if (still && !cover.file) cover.set(new File([still], 'cover.jpg', { type: 'image/jpeg' })); }
  }
  const kinds = tabs('#kind', kind, v => { kind = v; formError(form, ''); if (file.file && !fits(v, file.file)) { file.set(null); cover.clear(); duration = null; turn++; } setup(); });

  /* ── Music ── */
  function drawSong() {
    const box = $('#songBox'); box.hidden = !['story', 'image', 'video'].includes(kind); const video = kind === 'video' || (file.file && file.file.type.startsWith('video/'));
    show(box, html`<div class="row gap-3">${icon('music', 'gold')}<span class="grow cut">${song ? song.title + (song.artist ? ', ' + song.artist : '') : 'Music'}</span><button type="button" class="btn btn-line btn-small" data-act="songs">${song ? 'Change' : 'Add music'}</button></div>${song && video && html`<label class="tick mt-3"><input type="checkbox" id="mute" ${mute ? new Html('checked') : ''}> Turn off the video's own sound</label>`}`);
  }
  $('#songBox').addEventListener('change', e => { if (e.target.id === 'mute') mute = e.target.checked; });
  /** Only songs marked as free to use here can be picked. The list is the cultural_music table. */
  Actions.songs = async () => {
    const player = new Audio(); let on = null, list = null, find = '';
    const m = Modal.make({ title: 'Add music', body: html`<div class="search mb-3" hidden><input class="field" type="text" placeholder="Search songs" aria-label="Search songs"></div><div class="songs">${waitingRows(4)}</div>`, foot: song && html`<button type="button" class="btn btn-quiet" data-s="none">Remove the music</button>`, onClose: () => player.pause() });
    const draw = () => { const l = list.filter(s => !find || [s.title, s.artist, s.category].some(v => v && v.toLowerCase().includes(find))); $('.search', m).hidden = list.length < 7; show($('.songs', m), !l.length ? html`<p class="none">${list.length ? 'No song matches.' : 'No music has been added to Umurage Hub yet.'}</p>` : l.map(s => { const u = safeUrl(s.audio_url), free = s.permission_status === 'AVAILABLE_TO_USE' && u, mine = song && song.id === s.id; return html`<div class="song ${mine ? 'mine' : ''}"><button type="button" class="sign-box" data-s="play" data-id="${s.id}" aria-label="${on === s.id ? 'Pause' : 'Play'} ${s.title}" ${u ? '' : new Html('disabled')}>${icon(on === s.id ? 'pause' : u ? 'play' : 'music')}</button><span class="grow"><b class="cut">${s.title}</b><small class="cut">${[s.artist, s.duration].filter(Boolean).join(' · ')}</small>${!free && html`<small>Needs the artist's permission</small>`}</span>${free && html`<button type="button" class="btn btn-small ${mine ? '' : 'btn-line'}" data-s="use" data-id="${s.id}">${mine ? html`${icon('check', 'i-16')} Chosen` : 'Use'}</button>`}</div>`; })); };
    player.onended = () => { on = null; draw(); }; searchBox($('.search', m), v => { find = v.toLowerCase(); draw(); }, 100);
    m.addEventListener('click', e => {
      const b = e.target.closest('[data-s]'); if (!b) return; const s = list && list.find(x => x.id === b.dataset.id);
      if (b.dataset.s === 'none') { song = null; Modal.close(m); drawSong(); } else if (b.dataset.s === 'use') { song = s; Modal.close(m); drawSong(); }
      else if (on === s.id) { player.pause(); on = null; draw(); } else { player.src = safeUrl(s.audio_url); on = s.id; draw(); Promise.resolve(player.play()).catch(() => { on = null; draw(); }); }
    });
    try { list = await db.from('cultural_music').select().order('title'); draw(); } catch (e) { show($('.songs', m), failed(e, '')); }
  };

  onSend(form, async (f, say) => {
    const [accept, what] = KINDS[kind]; if (accept && !file.file) throw problem(`Choose ${what} first.`); if (kind === 'article' && !f.description) throw problem('Write something first.');
    const media_url = accept ? await uploadFile(file.file, p => say(`Uploading ${p}%`)) : undefined; say('Saving');
    if (kind === 'story') { await Stories.add({ media_url, type: file.file.type.startsWith('video/') ? 'video' : 'image', caption: [f.description, song && Posts.packSound(song, mute)].filter(Boolean).join(' ') || null }); sent = true; toast.later('Your story is up for 24 hours.'); location.href = 'stories.html'; return; }
    const thumbnail_url = kind !== 'image' && cover.file ? await uploadFile(cover.file) : undefined, tags = [...new Set(f.tags.split(/[,#]/).map(x => x.trim()).filter(Boolean))].slice(0, 12); if (song && ['image', 'video'].includes(kind)) tags.push(Posts.packSound(song, mute));
    const [p] = await db.from('posts').insert({ published: true, type: kind, title: f.title, description: f.description || null, media_url, thumbnail_url, duration, category: f.category, region: f.region, tags });
    sent = true; Store.drop('feed:'); Store.drop('person:' + App.user.id); toast.later('Shared. Murakoze!'); location.href = 'post.html?id=' + p.id;
  }, 'Starting');
  window.addEventListener('beforeunload', e => { if (!sent && (file.file || title.value || text.value)) e.preventDefault(); });
  document.addEventListener('userchange', setup, { once: true }); setup();
});
