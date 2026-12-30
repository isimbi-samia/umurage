App.start(user => {
  const ASK = {
    en: ['What is Umuganura?', 'Tell me about the Inyambo cattle', 'What does an Intore dancer wear?', 'How is Imigongo made?'], rw: ['Umuganura ni iki?', 'Mbwira ku nka z\'Inyambo', 'Intore zambara iki?', 'Imigongo ikorwa ite?'],
    fr: ['Qu\'est-ce que l\'Umuganura ?', 'Parlez-moi des vaches Inyambo', 'Que portent les danseurs Intore ?', 'Comment fait-on l\'Imigongo ?'], sw: ['Umuganura ni nini?', 'Niambie kuhusu ng\'ombe wa Inyambo', 'Wachezaji wa Intore huvaa nini?', 'Imigongo hutengenezwaje?'],
  };
  let lines = Store.get('guide') || [], stop = null;
  const form = $('#askForm'), box = form.elements.q, off = needs(form, ['q'], () => !stop);
  const about = () => { $('#about').textContent = App.ai ? 'Ask about Rwandan culture. Answers are written by AI and can be wrong; a source is named only when one was used.' : 'Ask about Rwandan culture. Answers come from the records that have been checked on Umurage Hub.'; };
  function draw() {
    $('#newChat').hidden = !lines.length;
    if (!lines.length) show('#lines', html`<div class="card guide-hello"><p class="guide-name">Muraho, ${nameOf(user).split(' ')[0]}</p><p class="small muted">What would you like to know?</p><div class="guide-ideas">${(ASK[I18n.lang] || ASK.en).map(q => html`<button type="button" class="lift" data-act="idea">${q}</button>`)}</div></div>`);
    else show('#lines', html`${lines.map(l => html`<div class="said ${l.role}">${l.role === 'assistant' && html`<span class="guide-sign">${icon('sparkles')}</span>`}<div class="${l.failed ? 'muted' : ''}"><p class="lines">${l.content}</p>${l.sources && l.sources.length > 0 && html`<p class="guide-from">${icon('book-open', 'i-14 gold')} ${l.sources.join(', ')}</p>`}</div></div>`)}${stop && html`<div class="said assistant"><span class="guide-sign">${spinner}</span><p class="small muted">Thinking</p></div>`}`);
    off(); const end = $('#lines').lastElementChild; if (lines.length && end.scrollIntoView) end.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }
  async function ask(q) {
    q = q.trim(); if (!q || stop) return;
    lines = [...lines.filter(l => !l.failed), { role: 'user', content: q }]; box.value = ''; box.style.height = ''; const c = stop = new AbortController(); draw();
    let a;
    try {
      const r = await api('ai/guide.php', { messages: lines.slice(-8).map(l => ({ role: l.role, content: l.content })), language: I18n.lang }, c.signal);
      a = r.content ? { role: 'assistant', content: r.content, sources: r.sources, from: r.from } : { role: 'assistant', failed: true, content: r.from === 'off' ? 'I have no checked record about that yet. Try another subject, or ask the community in Discussions.' : 'I can\'t answer right now. Please try again in a moment.' };
    } catch (e) { if (e.name === 'AbortError') return; a = { role: 'assistant', failed: true, content: e.message }; }
    if (stop !== c) return; stop = null; lines = [...lines, a]; Store.set('guide', lines.slice(-40)); draw();
  }
  form.addEventListener('submit', e => { e.preventDefault(); ask(box.value); });
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(box.value); } });
  box.addEventListener('input', () => { box.style.height = 'auto'; box.style.height = Math.min(box.scrollHeight, 144) + 'px'; });
  Actions.idea = b => ask(b.textContent);
  Actions.newChat = () => { if (stop) stop.abort(); stop = null; lines = []; Store.set('guide', []); draw(); };
  document.addEventListener('langchange', draw); document.addEventListener('userchange', about);
  about(); App.refresh().then(about, () => {}); draw();
});
