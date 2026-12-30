App.start(user => {
  const online = p => !!(p && p.last_seen_at) && Date.now() - new Date(p.last_seen_at).getTime() < 3 * 60000;
  let chats = null, open = param('chat'), chat = null;
  Live.begin(4000);

  /* ── The list of chats ── */
  let find = '', people = null, turn = 0;
  function drawList() {
    if (find) {
      show('#chatList', !people ? waitingRows(4) : !people.length ? html`<p class="none">Nobody matches "${find}".</p>` : people.map(p => html`<button type="button" class="chat-row" data-act="chatWith" data-id="${p.id}">${avatar(p, 'lg')}<span class="grow"><b class="row gap-1"><span class="cut">${nameOf(p)}</span>${badge(p)}</b><small class="cut">@${p.username}</small></span></button>`)); return;
    }
    if (!chats) return;
    if (!chats.length) { show('#chatList', html`<p class="none">No chats yet. Find someone above and say muraho.</p>`); return; }
    if (!$('#chatList > .chat-list')) show('#chatList', html`<div class="chat-list"></div>`);
    showList('#chatList > .chat-list', chats, c => { const p = c.other_user, m = c.last_message, on = c.id === open; return html`<button type="button" class="chat-row ${on ? 'on' : ''}" data-act="openChat" data-id="${c.id}">${avatar(p, 'lg', online(p))}<span class="grow"><span class="row gap-1"><b class="cut">${nameOf(p)}</b>${badge(p)}<small class="chat-when">${timeAgo((m && m.created_at) || c.updated_at)}</small></span><span class="row gap-2"><span class="grow cut chat-last ${c.unread_count ? 'new' : ''}">${m ? (m.sender_id === user.id ? 'You: ' : '') + (m.content || 'Photo') : 'Say muraho'}</span>${c.unread_count > 0 && html`<b class="pill">${c.unread_count}</b>`}</span></span></button>`; });
  }
  const loadList = () => remembered('chats', async () => (await api('messages.php')).conversations, l => { chats = l; drawList(); if (chat) chat.person(chats.find(c => c.id === open)); }, e => show('#chatList', html`<p class="none">${e.message} <button type="button" class="link" data-act="retry">Try again</button></p>`));
  const box = searchBox('#find', async v => { find = v; people = null; drawList(); const n = ++turn; if (!v) return; try { const l = await findPeople(v, 15); if (n === turn) people = l; } catch (e) { if (n === turn) people = []; toast.error(e.message); } if (n === turn) drawList(); }, 200);
  Object.assign(Actions, {
    retry: () => { show('#chatList', waitingRows(5)); return loadList(); },
    openChat: b => go(b.dataset.id),
    chatWith: async b => { const done = busy(b.querySelector('small')); try { const r = await api('messages.php', { start: b.dataset.id }); find = ''; box.set(''); chats = chats || []; go(r.id); drawList(); await loadList(); } finally { done(); } },
    closeChat: () => { if (matchMedia('(max-width: 767px)').matches && history.state && history.state.fromList) history.back(); else go(''); },
  });

  /* ── Moving between chats, without loading the page again ── */
  function go(id) { if (id === open) return; const u = new URL(location.href); if (id) u.searchParams.set('chat', id); else u.searchParams.delete('chat'); history.pushState({ fromList: !open }, '', u); place(); }
  function place() {
    open = param('chat'); document.body.classList.toggle('in-chat', !!open); if (chat) chat.stop(); drawList();
    chat = open ? Chat(open) : null; if (chat) chat.person((chats || []).find(c => c.id === open));
    if (!open) show('#chat', html`<div class="chat-none"><span class="empty-sign">${icon('message-circle', 'i-28')}</span>Choose a chat, or find someone to talk to.</div>`);
  }
  window.addEventListener('popstate', place);
  document.addEventListener('live', e => { const { now, was } = e.detail; if (!was || now.messages_at !== was.messages_at || now.messages !== was.messages) { loadList(); if (chat) chat.load(); } });
  if (!Store.get('chats')) show('#chatList', waitingRows(6));
  place(); loadList();

  /* ── One open chat ── newer messages come in by themselves, older ones when you scroll up */
  function Chat(id) {
    let list = null, more = false, readTo = null, who = null, loading = false, gone = false, edit = null, file = null, menu = '', low = true, turn = 0;
    show('#chat', html`<div class="chat-top"><button type="button" class="btn-icon only-narrow" data-act="closeChat" aria-label="Back to your chats">${icon('arrow-left', 'i-21')}</button><a class="row gap-3 grow" id="chatWho" href="#"></a></div>
      <div class="chat-lines" id="lines" role="log" aria-label="Messages" tabindex="0"></div>
      <form class="chat-form" id="sayForm"><p class="chat-editing" id="editing" hidden>Editing your message <button type="button" data-c="stopEdit" aria-label="Stop editing">${icon('x', 'i-14')}</button></p><div class="chat-photo" id="photoNow" hidden></div>
        <div class="row end-items gap-2"><button type="button" class="btn-icon" id="photoButton" data-c="photo" aria-label="Add a photo">${icon('image-plus', 'i-21')}</button><input type="file" id="photo" accept="image/*" hidden><textarea class="field" name="text" rows="1" maxlength="4000" placeholder="Write a message" aria-label="Write a message"></textarea><button class="btn btn-round" id="sayButton" aria-label="Send" disabled>${icon('send')}</button></div></form>`);
    const lines = $('#lines'), form = $('#sayForm'), text = form.elements.text, fine = matchMedia('(pointer: fine)').matches;
    show(lines, html`<div class="chat-none">${spinner}</div>`);
    const person = c => { if (gone) return; if (c) who = c.other_user; const p = who; if (!p) return; const w = $('#chatWho'); w.href = profileLink(p.id); show(w, html`${avatar(p, 'md', online(p))}<span class="grow"><b class="row gap-1"><span class="cut">${nameOf(p)}</span>${badge(p)}</b><small class="cut">${online(p) ? 'Online now' : p.last_seen_at ? 'Last here ' + timeAgo(p.last_seen_at).toLowerCase() : '@' + p.username}</small></span>`); if (list && !list.length) draw(); };

    function draw() {
      if (gone || !list) return;
      if (!list.length) { show(lines, html`<div class="chat-none">${avatar(who, 'xl')}<p class="mt-3">This is the start of your chat with ${nameOf(who)}.</p></div>`); return; }
      if (!$('.chat-rows', lines)) show(lines, html`<div class="chat-older"></div><div class="chat-rows"></div>`);
      const near = (a, b) => a && b && a.sender_id === b.sender_id && Math.abs(new Date(b.created_at) - new Date(a.created_at)) < 300000 && dayLabel(a.created_at) === dayLabel(b.created_at);
      const at = new Map(list.map((m, i) => [m.id, i]));
      showList($('.chat-rows', lines), list, m => {
        const i = at.get(m.id), prev = list[i - 1], next = list[i + 1], mine = m.sender_id === user.id, run = near(prev, m), end = !near(m, next), read = mine && (m.read || (readTo && m.created_at <= readTo)), pic = safeUrl(m.media_url);
        return html`<div>${(!prev || dayLabel(prev.created_at) !== dayLabel(m.created_at)) && html`<p class="chat-day">${dayLabel(m.created_at)}</p>`}<div class="msg ${mine ? 'mine' : ''} ${run ? 'run' : ''} ${end ? 'end' : ''} ${m.state || ''}"><div class="msg-bubble" data-c="menu" data-id="${m.id}">${pic && html`<button type="button" class="msg-photo" data-c="look" data-src="${pic}"><img src="${pic}" alt="Photo" loading="lazy"></button>`}${m.content && html`<p>${m.content}</p>`}</div>
          ${menu === m.id && html`<div class="msg-menu">${m.content && html`<button type="button" class="btn btn-quiet btn-small" data-c="copy" data-id="${m.id}">${icon('copy', 'i-14')} Copy</button>`}${mine && m.content && html`<button type="button" class="btn btn-quiet btn-small" data-c="edit" data-id="${m.id}">${icon('pencil', 'i-14')} Edit</button>`}${mine && html`<button type="button" class="btn btn-quiet btn-small bad" data-c="delete" data-id="${m.id}">${icon('trash-2', 'i-14')} Delete</button>`}</div>`}
          ${m.state === 'failed' ? html`<p class="msg-foot"><span class="bad">Not sent.</span> <button type="button" class="link" data-c="again" data-id="${m.id}">Send again</button></p>` : end && html`<p class="msg-foot">${clock(m.created_at)}${m.edited_at && ' · edited'}${mine && (m.state === 'sending' ? icon('clock', 'i-12') : read ? html`<span class="gold" title="Read">${icon('check-check', 'i-14')}</span>` : html`<span title="Sent">${icon('check', 'i-14')}</span>`)}</p>`}</div></div>`;
      }, { key: m => m.key || m.id });
      if (low) lines.scrollTop = lines.scrollHeight;
    }
    const merge = now => { const waiting = (list || []).filter(m => m.state), fresh = new Set(now.map(m => m.id)), first = now.length ? now[0].created_at : ''; const keys = new Map((list || []).map(m => [m.id, m.key])); return [...(list || []).filter(m => !m.state && !fresh.has(m.id) && first && m.created_at < first), ...now.map(m => (keys.get(m.id) ? { ...m, key: keys.get(m.id) } : m)), ...waiting]; };
    async function load() {
      const n = ++turn;
      try {
        const r = await api('messages.php?chat=' + encodeURIComponent(id)); if (gone || n !== turn) return;
        const first = !list; if (first || !list.some(m => !m.state && r.messages.length && m.created_at < r.messages[0].created_at)) more = r.more;
        list = merge(r.messages); readTo = r.read_to; draw(); if (first) lines.scrollTop = lines.scrollHeight;
        if (!document.hidden && r.messages.some(m => m.sender_id !== user.id && !m.read)) { await api('messages.php', { chat: id, read: true }); list = list.map(m => (m.sender_id !== user.id ? { ...m, read: true } : m)); const c = (chats || []).find(x => x.id === id); if (c && c.unread_count) { c.unread_count = 0; drawList(); } Live.ask(); }
      } catch (e) { if (gone || list) return; show(lines, html`<div class="chat-none">${e.message}<button type="button" class="btn btn-line mt-3" data-c="retry">Try again</button></div>`); }
    }
    async function older() {
      if (loading || !more || !list || !list.length) return; loading = true; show($('.chat-older', lines), spinner);
      try { const r = await api(`messages.php?chat=${encodeURIComponent(id)}&before=${encodeURIComponent(list[0].created_at)}`); if (gone) return; const tall = lines.scrollHeight - lines.scrollTop; const have = new Set(list.map(m => m.id)); list = [...r.messages.filter(m => !have.has(m.id)), ...list]; more = r.more; show($('.chat-older', lines), ''); draw(); lines.scrollTop = lines.scrollHeight - tall; }   // what you were reading stays where it is
      catch (e) { show($('.chat-older', lines), ''); }
      loading = false;
    }
    async function send(content, photo, again) {
      const key = again || 'new-' + Date.now() + Math.random(), m = { id: key, key, sender_id: user.id, content, media_url: photo ? URL.createObjectURL(photo) : null, file: photo, read: false, edited_at: null, created_at: new Date().toISOString(), state: 'sending' };
      list = [...(list || []).filter(x => x.id !== key), m]; low = true; draw(); turn++;   // an answer that is still on its way doesn't know this message
      try { const media_url = photo ? await uploadFile(photo) : null; const r = await api('messages.php', { chat: id, content, media_url }); list = list.filter(x => x.id !== r.message.id).map(x => (x.id === key ? { ...r.message, key } : x)); draw(); loadList(); }
      catch (e) { list = list.map(x => (x.id === key ? { ...x, state: 'failed' } : x)); draw(); toast.error(e.message); }
    }

    const size = () => { text.style.height = 'auto'; text.style.height = Math.min(text.scrollHeight, 140) + 'px'; $('#sayButton').disabled = !text.value.trim() && !file; };
    const setEdit = m => { edit = m; $('#editing').hidden = !m; $('#photoButton').hidden = !!m; text.value = m ? m.content : ''; show('#sayButton', icon(m ? 'check' : 'send')); $('#sayButton').setAttribute('aria-label', m ? 'Save' : 'Send'); size(); if (m) text.focus(); };
    const setFile = f => { file = f; $('#photoNow').hidden = !f; show('#photoNow', f && html`<img src="${URL.createObjectURL(f)}" alt=""><button type="button" data-c="noPhoto" aria-label="Remove the photo">${icon('x', 'i-14')}</button>`); size(); };
    form.addEventListener('submit', async e => {
      e.preventDefault(); const v = text.value.trim();
      if (edit) { const m = edit; setEdit(null); if (!v || v === m.content) return; try { const [row] = await db.from('messages').update({ content: v }).eq('id', m.id); if (!row) throw problem('That message couldn\'t be changed.'); list = list.map(x => (x.id === m.id ? { ...x, ...row } : x)); draw(); } catch (x) { toast.error(x.message); } return; }
      if (!v && !file) return; const f = file; text.value = ''; setFile(null); send(v, f);
    });
    text.addEventListener('input', size);
    text.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && fine) { e.preventDefault(); form.requestSubmit(); } if (e.key === 'Escape' && edit) setEdit(null); });
    $('#photo').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f && f.type.startsWith('image/')) setFile(f); else if (f) toast.error('Choose a picture.'); });
    lines.addEventListener('scroll', () => { low = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 80; if (lines.scrollTop < 120) older(); }, { passive: true });
    lines.addEventListener('load', () => { if (low) lines.scrollTop = lines.scrollHeight; }, true);   // a photo has arrived
    $('#chat').onclick = async e => {
      const b = e.target.closest('[data-c]'), m = b && list && list.find(x => x.id === b.dataset.id); if (!b) { if (menu) { menu = ''; draw(); } return; }
      switch (b.dataset.c) {
        case 'photo': $('#photo').click(); break;
        case 'noPhoto': setFile(null); break;
        case 'stopEdit': setEdit(null); break;
        case 'retry': show(lines, html`<div class="chat-none">${spinner}</div>`); load(); break;
        case 'menu': if (m && !m.state) { menu = menu === m.id ? '' : m.id; draw(); } break;
        case 'look': Modal.make({ wide: true, body: html`<img class="big-photo" src="${safeUrl(b.dataset.src)}" alt="Photo">` }); break;
        case 'copy': menu = ''; draw(); if (await copyText(m.content)) toast.ok('Copied.'); break;
        case 'edit': menu = ''; draw(); setEdit(m); break;
        case 'again': send(m.content, m.file, m.id); break;
        case 'delete': menu = ''; draw(); askFirst({ title: 'Delete this message?', text: 'It goes for both of you.', run: async () => { const x = await db.from('messages').delete().eq('id', m.id); if (!x.length) throw problem('That message couldn\'t be deleted.'); turn++; list = list.filter(y => y.id !== m.id); draw(); loadList(); } }); break;
      }
    };
    if (fine) text.focus();
    load(); const timer = setInterval(() => { if (!document.hidden) { load(); person(); } }, 5000);
    return { person, load, stop() { gone = true; clearInterval(timer); $('#chat').onclick = null; } };
  }
});
