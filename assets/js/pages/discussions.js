App.start(user => {
  const SIZE = 15, all = new Map(); let topics = [];
  /** Give topics their person, and whether I voted for or saved them. */
  async function dress(rows) {
    if (!rows.length) return []; const ids = rows.map(r => r.id);
    const [people, votes, saves] = await Promise.all([withAuthors(rows), db.from('discussion_votes').select('topic_id').eq('user_id', user.id).in('topic_id', ids), db.from('discussion_saves').select('topic_id').in('topic_id', ids)]);
    const v = new Set(votes.map(x => x.topic_id)), s = new Set(saves.map(x => x.topic_id)); return people.map(r => ({ ...r, voted: v.has(r.id), saved: s.has(r.id) }));
  }
  const by = (a, id, at, size) => html`<div class="row gap-2 grow"><a href="${profileLink(id)}">${avatar(a, size || 'sm')}</a><div class="grow"><a class="row gap-1 by" href="${profileLink(id)}"><b class="cut">${nameOf(a)}</b>${badge(a)}</a><small>${timeAgo(at)}</small></div></div>`;
  const acts = x => html`<div class="post-acts" data-topic="${x.id}"><button type="button" class="act" data-act="vote" aria-pressed="${x.voted ? 'true' : 'false'}" aria-label="${x.voted ? 'Take back your vote' : 'Vote up'}">${icon('arrow-big-up', 'i-21')}<span>${x.votes}</span></button><button type="button" class="act" data-act="reply" aria-label="Replies">${icon('message-circle')}<span>${count(x.replies_count)}</span></button><span class="views push">${icon('eye', 'i-14')}<span>${count(x.views_count)}</span></span><button type="button" class="act" data-act="shareTopic" aria-label="Share">${icon('share-2')}</button><button type="button" class="act save" data-act="saveTopic" aria-pressed="${x.saved ? 'true' : 'false'}" aria-label="${x.saved ? 'Remove from saved' : 'Save'}">${icon('bookmark')}</button></div>`;
  const of = b => all.get(b.closest('[data-topic]').dataset.topic);
  const change = (x, v) => { Object.assign(x, v); $$(`[data-topic="${CSS.escape(x.id)}"]`).forEach(el => el.replaceWith(make(acts(x)))); const h = $('#answersTitle'); if (param('topic') === x.id) h.textContent = plural(x.replies_count, 'reply', 'replies'); };
  Object.assign(Actions, {
    vote: async b => { const x = of(b), was = { voted: x.voted, votes: x.votes }; if (x.busy) return; x.busy = true; change(x, { voted: !x.voted, votes: x.votes + (x.voted ? -1 : 1) }); try { const r = await api('discussions.php', { do: 'vote', topic_id: x.id, vote: 'up' }); change(x, { votes: r.votes, voted: r.vote === 'up' }); } catch (e) { change(x, was); throw e; } finally { x.busy = false; } },
    saveTopic: async b => { const x = of(b), on = !x.saved; change(x, { saved: on }); try { if (on) await db.from('discussion_saves').insert({ topic_id: x.id }); else await db.from('discussion_saves').delete().eq('topic_id', x.id); } catch (e) { change(x, { saved: !on }); throw e; } },
    shareTopic: b => { const x = of(b); return share('discussions.html?topic=' + x.id, x.title); },
    reply: b => { const x = of(b); if (param('topic')) $('#replyForm textarea').focus(); else location.href = 'discussions.html?topic=' + x.id; },
  });

  if (param('topic')) oneTopic(param('topic')); else allTopics();

  /* ── All discussions ── */
  function allTopics() {
    $('#listView').hidden = false; let subject = 'All', find = '', more = false, loading = false, turn = 0, unwatch = () => {};
    const start = html`<button type="button" class="btn" data-act="newTopic">${icon('plus')} Start a discussion</button>`;
    const row = x => html`<article class="card topic">${x.pinned && html`<p class="pinned">${icon('pin', 'i-14')} Pinned</p>`}<div class="row between gap-3">${by(x.author, x.user_id, x.created_at)}<span class="badge">${x.category}</span></div><a class="topic-link" href="discussions.html?topic=${x.id}"><h2>${x.title}</h2><p class="clamp-3">${x.body}</p></a>${acts(x)}</article>`;
    async function ask(from) {
      let ids = null; if (subject === 'Saved') { ids = (await db.from('discussion_saves').select('topic_id').order('created_at', { ascending: false }).limit(200)).map(x => x.topic_id); if (!ids.length) return []; }
      let q = db.from('discussion_topics').select().order('pinned', { ascending: false }).order('created_at', { ascending: false }).offset(from).limit(SIZE);
      if (ids) q = q.in('id', ids); else if (subject !== 'All') q = q.eq('category', subject);
      if (find) q = q.or([['title', 'ilike', contains(find)], ['body', 'ilike', contains(find)]]); return dress(await q);
    }
    const keep = l => l.map(x => { all.set(x.id, x); return x; });
    function draw() {
      unwatch();
      if (!topics.length) { show('#topics', empty({ sign: 'messages-square', title: find ? 'Nothing matches' : subject === 'Saved' ? 'Nothing saved yet' : 'No discussions here yet', text: !find && subject !== 'Saved' && 'Ask the first question.', action: !find && subject !== 'Saved' && start })); return; }
      if (!$('.topic-rows')) show('#topics', html`<div class="stack-4 topic-rows"></div><div class="feed-end"></div>`);
      showList('.topic-rows', topics, row, { same: x => [x.title, x.body, x.pinned, x.votes, x.voted, x.saved, x.replies_count, x.views_count, x.author.avatar_url] });
      if (more) unwatch = nearEnd($('.feed-end'), next); else show('.feed-end', '');
    }
    async function next() { if (loading || !more) return; loading = true; const n = turn; show('.feed-end', waitingPosts(1)); try { const l = await ask(topics.length); if (n === turn) { const have = new Set(topics.map(x => x.id)); topics = [...topics, ...keep(l).filter(x => !have.has(x.id))]; more = l.length === SIZE; } } catch (e) { more = false; toast.error(e.message); } loading = false; if (n === turn) { show('.feed-end', ''); draw(); } }
    async function load() {
      const n = ++turn, key = `topics:${subject}:${find}`; const old = Store.get(key); more = false;
      if (old) { topics = keep(old); draw(); } else show('#topics', waitingPosts(3));
      try { const l = await ask(0); if (n !== turn) return; Store.set(key, l); topics = keep(l); more = l.length === SIZE; draw(); } catch (e) { if (n === turn && !old) show('#topics', failed(e)); }
    }
    tabs('#subject', subject, v => { subject = v; load(); }); searchBox('#find', v => { find = v; load(); });
    Actions.retry = load; load();

    /* Start a discussion */
    let picker = null;
    Actions.newTopic = () => Modal.open('topicWindow');
    Actions.showPicker = b => { b.hidden = true; $('#topicPeople').hidden = false; picker = People.picker('#topicPicker', l => { $('#topicPeopleTitle').textContent = 'Invite people' + (l.length ? ` (${l.length})` : ''); }); };
    needs('#topicForm', ['title', 'body']);
    onSend('#topicForm', async f => {
      const [x] = await db.from('discussion_topics').insert({ title: f.title, body: f.body, category: f.category });
      if (picker && picker.chosen.length) await api('discussions.php', { do: 'invite', topic_id: x.id, people: picker.chosen }).catch(() => toast.later('Your discussion is up, but the invitations didn\'t go out.', 'info'));
      Store.drop('topics:'); location.href = 'discussions.html?topic=' + x.id;
    }, 'Posting');
  }

  /* ── One discussion ── */
  function oneTopic(id) {
    $('#topicView').hidden = false; let replies = null, turn = 0, x = null, picker = null;
    async function loadTopic() { return (await dress(await db.from('discussion_topics').select().eq('id', id)))[0] || null; }
    function drawTopic(now) {
      if (!now) { show('#topic', empty({ sign: 'search-x', title: 'This discussion is no longer here' })); $('#answers').hidden = true; return; }
      x = now; all.set(id, x); document.title = x.title + ' · Umurage Hub'; $('#answers').hidden = false; $('#answersTitle').textContent = plural(x.replies_count, 'reply', 'replies');
      show('#topic', html`<article class="card pad topic-one"><div class="row between gap-3">${by(x.author, x.user_id, x.created_at, 'md')}<span class="badge">${x.category}</span></div><h1>${x.title}</h1><p class="lines">${x.body}</p>${acts(x)}<div class="row wrap"><button type="button" class="btn btn-line" data-act="invite">${icon('user-plus')} Invite people</button>${(x.user_id === user.id || user.is_admin) && html`<button type="button" class="btn btn-quiet quiet-bad" data-act="dropTopic">${icon('trash-2')} Delete</button>`}</div></article>`);
    }
    function drawReplies() {
      show('#repliesState', !replies ? waitingRows(3) : replies.length ? '' : html`<p class="none-left">No replies yet. What do you know about this?</p>`);
      if (replies) showList('#replies', replies, r => html`<li class="card pad-4 ${r.sending ? 'sending' : ''}">${by(r.author, r.user_id, r.created_at)}<div class="mt-3">${readMore(r.content, 10, 'strong-text')}</div>${!r.sending && html`<div class="row"><button type="button" class="btn btn-quiet btn-small vote" data-act="voteReply" data-id="${r.id}" aria-pressed="${r.voted ? 'true' : 'false'}" aria-label="Vote up">${icon('arrow-big-up')} ${r.votes}</button>${(r.user_id === user.id || user.is_admin) && html`<button type="button" class="btn btn-quiet btn-small quiet-bad" data-act="dropReply" data-id="${r.id}">Delete</button>`}</div>`}</li>`);
    }
    async function loadReplies() {
      const n = ++turn;
      try {
        const rows = await db.from('discussion_replies').select().eq('topic_id', id).order('created_at').limit(500);
        const [l, v] = rows.length ? await Promise.all([withAuthors(rows), db.from('discussion_votes').select('reply_id').eq('user_id', user.id).in('reply_id', rows.map(r => r.id))]) : [[], []];
        if (n !== turn) return; const mine = new Set(v.map(y => y.reply_id)); replies = l.map(r => ({ ...r, voted: mine.has(r.id) })); drawReplies();
      } catch (e) { if (n === turn && !replies) show('#repliesState', failed(e)); }
    }
    const load = () => { if (!x) show('#topic', waitingPosts(1)); drawReplies(); loadReplies(); return remembered('topic:' + id, loadTopic, drawTopic, e => show('#topic', failed(e))); };
    const form = $('#replyForm'), text = form.elements.content; needs(form, ['content']);
    form.addEventListener('submit', async e => {
      e.preventDefault(); const content = text.value.trim(); if (!content) return; text.value = ''; form.dispatchEvent(new Event('input'));
      const tmp = { id: 'new-' + Date.now(), user_id: user.id, content, votes: 0, voted: false, created_at: new Date().toISOString(), author: user, sending: true };
      turn++; replies = [...(replies || []), tmp]; drawReplies(); change(x, { replies_count: x.replies_count + 1 });   // an answer still on its way would wipe out the new reply
      try { const [r] = await db.from('discussion_replies').insert({ topic_id: id, content }); replies = replies.map(y => (y.id === tmp.id ? { ...tmp, ...r, sending: false } : y)); drawReplies(); loadReplies(); }
      catch (y) { replies = replies.filter(r => r.id !== tmp.id); drawReplies(); change(x, { replies_count: Math.max(0, x.replies_count - 1) }); if (!text.value) text.value = content; form.dispatchEvent(new Event('input')); toast.error(y.message); }
    });
    Object.assign(Actions, {
      retry: load,
      voteReply: async b => { b.disabled = true; try { const r = await api('discussions.php', { do: 'vote', reply_id: b.dataset.id, vote: 'up' }); turn++; replies = replies.map(y => (y.id === b.dataset.id ? { ...y, votes: r.votes, voted: r.vote === 'up' } : y)); drawReplies(); } finally { b.disabled = false; } },
      dropReply: b => askFirst({ title: 'Delete this reply?', run: async () => { await db.from('discussion_replies').delete().eq('id', b.dataset.id); turn++; replies = replies.filter(y => y.id !== b.dataset.id); drawReplies(); change(x, { replies_count: Math.max(0, x.replies_count - 1) }); } }),
      dropTopic: () => askFirst({ title: 'Delete this discussion?', text: 'All its replies go too.', run: async () => { await db.from('discussion_topics').delete().eq('id', id); Store.drop('topics:'); location.replace('discussions.html'); } }),
      invite: () => { Modal.open('inviteWindow'); const say = l => { $('#inviteButton').disabled = !l.length; $('#inviteButton').textContent = 'Invite' + (l.length ? ' ' + l.length : ''); }; if (!picker) picker = People.picker('#invitePicker', say); },
      sendInvites: async b => { const done = busy(b); try { await api('discussions.php', { do: 'invite', topic_id: id, people: picker.chosen }); done(); picker.clear(); b.disabled = true; b.textContent = 'Invite'; Modal.close('inviteWindow'); toast.ok('Invited.'); } catch (e) { done(); throw e; } },
    });
    countView('topic', id); load(); setInterval(() => { if (!document.hidden) loadReplies(); }, 20000);
  }
});
