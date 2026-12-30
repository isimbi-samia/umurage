App.start(user => {
  const pad = n => String(n).padStart(2, '0'), dayOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const isPast = e => new Date(e.end_date || new Date(e.start_date).getTime() + 3 * 3600e3).getTime() < Date.now();
  let events = null, going = {}, show1 = 'soon', kind = '', month = new Date(new Date().getFullYear(), new Date().getMonth(), 1), day = dayOf(new Date()), win = null, winId = '';
  const add = html`<button type="button" class="btn" data-act="newEvent">${icon('plus')} Add an event</button>`;
  const tile = date => { const d = new Date(date); return html`<span class="date-tile"><small>${d.toLocaleDateString(undefined, { month: 'short' })}</small><b>${d.getDate()}</b></span>`; };
  const comes = (e, small) => { const on = going[e.id] === 'attending'; return html`<button type="button" class="btn ${small ? 'btn-small' : ''} ${on ? '' : 'btn-line'}" data-act="answer" data-id="${e.id}" data-to="attending" aria-pressed="${on ? 'true' : 'false'}">${on && icon('check', 'i-16')} ${on && small ? 'Coming' : 'I\'m coming'}</button>`; };

  const card = e => html`<article class="card lift event ${isPast(e) ? 'past' : ''}">${e.image_url && html`<a href="?id=${e.id}" data-act="event" data-id="${e.id}" tabindex="-1" aria-hidden="true">${picture(e.image_url, '', 'ratio-2', true)}</a>`}<div class="event-body"><div class="row top gap-3">${tile(e.start_date)}<div class="grow"><a class="event-name clamp-2" href="?id=${e.id}" data-act="event" data-id="${e.id}">${e.title}</a><small class="cut">${clock(e.start_date)}${e.location && ' · ' + e.location}</small></div></div>
      <div class="row between event-foot"><small class="row gap-1">${icon('users', 'i-14')} ${plural(e.attendees_count, 'person', 'people')}</small>${!isPast(e) && e.creator_id !== user.id && comes(e, true)}</div></div></article>`;
  function draw() {
    if (!events) return; const kinds = [...new Set(events.map(e => e.event_type))], pick = $('#kind');
    pick.hidden = kinds.length < 2; show(pick, html`<option value="">Every kind</option>${options(kinds)}`); pick.value = kind;
    const l = events.filter(e => !kind || e.event_type === kind);
    if (show1 === 'month') { drawMonth(l); return; }
    const some = show1 === 'past' ? l.filter(isPast) : show1 === 'mine' ? l.filter(e => going[e.id] || e.creator_id === user.id).reverse() : l.filter(e => !isPast(e)).reverse();
    if (!some.length) { show('#list', empty({ sign: 'calendar-days', title: show1 === 'mine' ? 'You haven\'t answered or added any event' : show1 === 'past' ? 'No past events' : 'Nothing is planned yet', text: show1 === 'soon' && 'Add a festival, a concert or a family gathering that others may join.', action: show1 === 'soon' && add })); return; }
    if (!$('#list > .grid-3:not([aria-busy])')) show('#list', html`<div class="grid-3"></div>`);
    showList('#list > .grid-3', some, card);
  }
  function drawMonth(l) {
    const by = new Map(), y = month.getFullYear(), m = month.getMonth(), today = dayOf(new Date()); for (const e of [...l].reverse()) { const k = dayOf(new Date(e.start_date)); by.set(k, [...(by.get(k) || []), e]); }
    const lead = (month.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), list = by.get(day) || [];
    show('#list', html`<div class="month-page"><div class="card month"><div class="row between"><button type="button" class="btn-icon" data-act="month" data-n="-1" aria-label="Month before">${icon('chevron-left')}</button><h2 aria-live="polite">${month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><button type="button" class="btn-icon" data-act="month" data-n="1" aria-label="Month after">${icon('chevron-right')}</button></div>
        <div class="days names">${Array.from({ length: 7 }, (_, i) => html`<span>${new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'short' })}</span>`)}</div>
        <div class="days">${times(lead, html`<span></span>`)}${Array.from({ length: days }, (_, i) => { const k = `${y}-${pad(m + 1)}-${pad(i + 1)}`, n = (by.get(k) || []).length; return html`<button type="button" class="${k === day ? 'on' : ''} ${k === today ? 'today' : ''}" data-act="day" data-day="${k}" aria-pressed="${k === day ? 'true' : 'false'}" aria-label="${new Date(k + 'T12:00').toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}${n ? ', ' + plural(n, 'event') : ''}">${i + 1}<span class="dots">${times(Math.min(n, 3), html`<i></i>`)}</span></button>`; })}</div></div>
      <div class="card pad-4"><h3 class="sub">${dayLabel(day + 'T12:00')}</h3>${list.length ? list.map(e => html`<button type="button" class="day-event" data-act="event" data-id="${e.id}"><b>${e.title}</b><small>${clock(e.start_date)}${e.location && ' · ' + e.location}</small></button>`) : html`<p class="small muted">Nothing planned.</p>`}${day >= today && html`<button type="button" class="btn btn-line wide mt-4" data-act="newEvent" data-day="${day}">${icon('plus')} Add an event</button>`}</div></div>`);
  }

  /* ── One event, in a window: cultural-events.html?id=... ── */
  function view(id) {
    const e = events.find(x => x.id === id); if (win) { const w = win; win = null; Modal.close(w); } winId = id; if (!id) return;
    const closed = () => { if (win) { win = null; winId = ''; if (param('id')) setParams({ id: '' }); } };
    if (!e) { win = Modal.make({ body: empty({ plain: true, sign: 'search-x', title: 'This event is no longer here' }), onClose: closed }); return; }
    const mine = e.creator_id === user.id, past = isPast(e), maybe = going[e.id] === 'interested';
    win = Modal.make({ title: e.title, onClose: closed,
      foot: !past && !mine && html`<button type="button" class="btn ${maybe ? '' : 'btn-line'}" data-act="answer" data-id="${e.id}" data-to="interested" aria-pressed="${maybe ? 'true' : 'false'}">${maybe && icon('check', 'i-16')} Interested</button>${comes(e)}`,
      body: html`${e.image_url && picture(e.image_url, '', 'ratio-video round-2 mb-4', true)}<ul class="event-facts"><li>${icon('clock', 'gold')} <span>${dayLabel(e.start_date)}, ${clock(e.start_date)}${e.end_date && ' to ' + clock(e.end_date)} ${past && html`<span class="subtle">(past)</span>`}</span></li>${e.location && html`<li>${icon('map-pin', 'gold')} <a class="plain-link" target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(e.location + ', Rwanda')}">${e.location}</a></li>`}<li>${icon('users', 'gold')} ${plural(e.attendees_count, 'person is coming', 'people are coming')}</li><li><a class="row gap-2" href="${profileLink(e.creator_id)}">${avatar(e.author, 'xs')} ${nameOf(e.author)}</a></li></ul>
        ${e.description && html`<p class="lines muted small mt-4">${e.description}</p>`}<div class="row wrap mt-4"><button type="button" class="btn btn-quiet btn-small" data-act="calendar" data-id="${e.id}">${icon('calendar-plus')} Add to my calendar</button><button type="button" class="btn btn-quiet btn-small" data-act="shareEvent" data-id="${e.id}">${icon('share-2')} Share</button>${(mine || user.is_admin) && html`<button type="button" class="btn btn-quiet btn-small quiet-bad" data-act="dropEvent" data-id="${e.id}">${icon('trash-2')} Delete</button>`}</div><div id="guests"></div>` });
    if (mine) db.from('event_registrations').select('user_id,status').eq('event_id', e.id).then(l => withAuthors(l)).then(l => { if (l.length && $('#guests')) show('#guests', html`<h3 class="sub">Who answered</h3>${l.map(g => html`<a class="guest" href="${profileLink(g.user_id)}">${avatar(g.author, 'xs')}<span class="grow">${nameOf(g.author)}</span><small>${g.status === 'interested' ? 'Interested' : 'Coming'}</small></a>`)}`); }, e => console.error(e));
  }
  /** A file any calendar app can open. */
  function toCalendar(e) {
    const z = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, ''), x = s => (s || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Umurage Hub//EN', 'BEGIN:VEVENT', `UID:${e.id}@umurage-hub`, `DTSTAMP:${z(e.created_at)}`, `DTSTART:${z(e.start_date)}`, `DTEND:${z(e.end_date || new Date(e.start_date).getTime() + 2 * 3600e3)}`, `SUMMARY:${x(e.title)}`, `LOCATION:${x(e.location)}`, `DESCRIPTION:${x(e.description)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const u = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), a = document.createElement('a'); a.href = u; a.download = (e.title.replace(/[^\w -]+/g, '').trim() || 'event') + '.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
  /** I'm coming, I'm interested, or neither. The button changes at once. */
  async function answer(id, to) {
    const e = events.find(x => x.id === id), was = going[id], now = was === to ? undefined : to; if (e.busy) return; e.busy = true;
    const put = (v, old) => { if (v) going[id] = v; else delete going[id]; e.attendees_count = Math.max(0, e.attendees_count + (v === 'attending') - (old === 'attending')); draw(); if (winId === id) view(id); };
    put(now, was);
    try {
      if (!now) await db.from('event_registrations').delete().eq('event_id', id).eq('user_id', user.id);
      else if (was) await db.from('event_registrations').update({ status: now }).eq('event_id', id).eq('user_id', user.id);
      else await db.from('event_registrations').insert({ event_id: id, status: now });
      Store.drop('events');
    } catch (x) { put(was, now); throw x; } finally { delete e.busy; }
  }
  const load = () => { if (!events) show('#list', waitingCards(6)); return remembered('events', async () => { const [l, g] = await Promise.all([db.from('cultural_events').select().order('start_date', { ascending: false }).limit(300).then(x => withAuthors(x, 'creator_id')), db.from('event_registrations').select('event_id,status').eq('user_id', user.id)]); return { list: l, going: Object.fromEntries(g.map(r => [r.event_id, r.status === 'interested' ? 'interested' : 'attending'])) }; }, d => { const first = !events; events = d.list; going = d.going; draw(); if ((first || winId) && !(winId && $('.modal-back.working'))) view(param('id')); }, e => show('#list', failed(e))); };
  const open = id => { setParams({ id }, true); view(id); };
  tabs('#show', show1, v => { show1 = v; draw(); });
  $('#kind').addEventListener('change', e => { kind = e.target.value; draw(); });
  window.addEventListener('popstate', () => { if (events) view(param('id')); });
  const pic = filePick('#eventPicture', { accept: 'image/*', label: 'Choose a picture', wrong: 'Choose a picture.' });
  Object.assign(Actions, {
    retry: load, event: b => open(b.dataset.id), answer: b => answer(b.dataset.id, b.dataset.to), calendar: b => toCalendar(events.find(e => e.id === b.dataset.id)), shareEvent: b => share('cultural-events.html?id=' + b.dataset.id, events.find(e => e.id === b.dataset.id).title),
    month: b => { month = new Date(month.getFullYear(), month.getMonth() + Number(b.dataset.n), 1); draw(); }, day: b => { day = b.dataset.day; draw(); },
    newEvent: b => { $('#eventForm').elements.day.value = b.dataset.day || dayOf(new Date(Date.now() + 864e5)); Modal.open('eventWindow'); },
    dropEvent: b => askFirst({ title: 'Delete this event?', text: 'People who said they\'re coming won\'t see it any more.', run: async () => { await db.from('cultural_events').delete().eq('id', b.dataset.id); events = events.filter(e => e.id !== b.dataset.id); Store.drop('events'); setParams({ id: '' }); view(''); draw(); toast.ok('Event deleted.'); } }),
  });
  onSend('#eventForm', async (f, say) => {
    const start = new Date(`${f.day}T${f.from}`), end = f.to ? new Date(`${f.day}T${f.to}`) : null; if (isNaN(start)) throw problem('Choose the day and time.'); if (end && end <= start) end.setDate(end.getDate() + 1);   // past midnight
    const image_url = pic.file ? await uploadFile(pic.file, p => say(`Uploading ${p}%`)) : null;
    const [x] = await db.from('cultural_events').insert({ title: f.title, description: f.description || null, start_date: start.toISOString(), end_date: end ? end.toISOString() : null, location: f.location || null, event_type: f.event_type, image_url });
    $('#eventForm').reset(); pic.clear(); Store.drop('events'); Store.drop('side:events'); Modal.close('eventWindow'); toast.ok('Your event is up.'); setParams({ id: x.id }, true); await load(); view(x.id);
  }, 'Adding');
  load();
});
