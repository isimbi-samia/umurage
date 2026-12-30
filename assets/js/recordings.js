/* Umurage Hub: recorded and written stories. The cards, the microphone and the "Keep a story" window.
   Used by oral-history.html, heritage-archive.html and profile.html. */
const Recordings = (() => {
  const known = new Map();
  const load = async person => { let q = db.from('heritage_recordings').select().order('created_at', { ascending: false }).limit(200); if (person) q = q.eq('user_id', person); return withAuthors(await q); };
  const card = r => {
    known.set(r.id, r); const teller = r.elder_name || r.storyteller_name, mine = App.user.id === r.user_id || App.user.is_admin, sound = safeUrl(r.audio_url);
    return html`<article class="card pad recording" data-id="${r.id}"><div class="row top gap-3"><span class="sign-box">${icon('mic', 'i-21')}</span><div class="grow"><h3>${r.title}</h3>
        <p class="facts">${teller && html`<span>${icon('user-round', 'i-12')} Told by ${teller}${r.elder_age ? ', ' + r.elder_age : ''}</span>`}${r.region && html`<span>${icon('map-pin', 'i-12')} ${r.region}</span>`}<span>${icon('languages', 'i-12')} ${r.language}</span>${r.visibility === 'private' && html`<span class="gold">${icon('lock', 'i-12')} Only you</span>`}${r.verified && html`<span class="green">${icon('shield-check', 'i-12')} Checked</span>`}</p></div>${r.category && html`<span class="badge not-phone">${r.category}</span>`}</div>
      ${r.description && html`<div class="mt-3">${readMore(r.description, 3)}</div>`}${sound ? html`<audio class="mt-3" src="${sound}" controls preload="none"></audio>` : html`<p class="note mt-3">Written down only, with no sound.</p>`}
      ${(r.transcript || r.ai_translation) && html`<details class="words mt-3"><summary>Read the words ${icon('chevron-down', 'i-16')}</summary><div>${r.transcript && html`<p class="lines">${r.transcript}</p>`}${r.ai_translation && html`<p class="small gold mt-3">Automatic translation</p><p class="lines">${r.ai_translation}</p>`}</div></details>`}
      <div class="row between mt-3 tiny subtle"><a class="cut" href="${profileLink(r.user_id)}">${nameOf(r.author)} · ${timeAgo(r.created_at)}</a><span class="row">${sound && r.visibility !== 'private' && html`<button type="button" class="btn btn-quiet btn-small" data-act="recToStory">${icon('clapperboard')} Add to story</button>`}${mine && html`<button type="button" class="btn-icon quiet-bad" data-act="recDelete" aria-label="Delete recording">${icon('trash-2')}</button>`}</span></div></article>`;
  };
  const of = b => known.get(b.closest('.recording').dataset.id);
  Actions.recToStory = async b => { const r = of(b), done = busy(b); try { await Stories.add({ type: 'audio', media_url: r.audio_url, caption: r.title }); } finally { done(); } };
  Actions.recDelete = b => { const r = of(b); askFirst({ title: 'Delete this recording?', text: 'This can\'t be undone.', run: async () => { const gone = await db.from('heritage_recordings').delete().eq('id', r.id); if (!gone.length) throw problem('That recording couldn\'t be deleted.'); Store.drop('recordings'); document.dispatchEvent(new CustomEvent('recordings')); toast.ok('Recording deleted.'); } }); };

  /* ── The microphone ── let go as soon as you stop or leave. recorder(el, onDone) gives { stop } */
  function recorder(where, onDone) {
    const box = $(where), FORMATS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
    let state = 'idle', secs = 0, error = '', url = '', rec = null, stream = null, ctx = null, tick = null, gone = false;
    const time = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    const release = () => { if (stream) stream.getTracks().forEach(x => x.stop()); stream = null; if (ctx) ctx.close().catch(() => {}); ctx = null; clearInterval(tick); };
    function draw() {
      show(box, html`<div class="recorder">${state === 'done' ? html`<audio src="${url}" controls></audio><button type="button" class="btn btn-quiet mt-3" data-r="start">${icon('rotate-ccw')} Record again</button>` : html`
        <div class="mic ${state}"><i></i><button type="button" data-r="${state === 'idle' ? 'start' : 'end'}" aria-label="${state === 'idle' ? 'Start recording' : 'Stop recording'}">${icon(state === 'idle' ? 'mic' : 'square', 'i-28')}</button></div>
        <p class="mic-time" role="timer">${time(secs)}</p><p class="small muted" aria-live="polite">${state === 'idle' ? 'Tap to start recording' : state === 'on' ? 'Recording. Tap the square when you\'re done.' : 'Paused'}</p>
        ${state !== 'idle' && html`<button type="button" class="btn btn-line mt-3" data-r="flip">${state === 'on' ? html`${icon('pause')} Pause` : html`${icon('play')} Go on`}</button>`}`}${error && html`<p class="form-error" role="alert">${error}</p>`}</div>`);
    }
    async function start() {
      error = ''; onDone(null); if (url) URL.revokeObjectURL(url); url = '';
      const stopWith = m => { error = m; state = 'idle'; draw(); };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') { stopWith(window.isSecureContext ? 'This browser can\'t record sound. You can upload a file instead.' : 'Browsers only allow recording on a secure (https) address or on localhost. You can upload a file instead.'); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { stopWith(e.name === 'NotFoundError' ? 'No microphone was found.' : 'Umurage Hub can\'t use your microphone. Allow it in your browser\'s settings for this site, then try again.'); return; }
      if (gone) { release(); return; }
      const type = FORMATS.find(f => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(f)), parts = []; rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 64000 } : undefined);
      const r = rec; r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      r.onstop = () => {
        release(); if (gone) return; const mime = (r.mimeType || 'audio/webm').split(';')[0], file = new File(parts, 'recording.' + (mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm'), { type: mime });
        if (!file.size) { stopWith('Nothing was recorded. Please try again.'); return; }
        url = URL.createObjectURL(file); state = 'done'; onDone({ file, seconds: secs }); draw();
      };
      secs = 0; r.start(1000); state = 'on'; draw(); tick = setInterval(() => { if (state === 'on') { secs++; const el = $('.mic-time', box); if (el) el.textContent = time(secs); } }, 1000);
      try {   // the ring that moves with your voice is only a nicety
        const c = new AudioContext(), a = c.createAnalyser(); a.fftSize = 256; c.createMediaStreamSource(stream).connect(a); ctx = c; const d = new Uint8Array(a.frequencyBinCount);
        (function ring() { if (ctx !== c) return; a.getByteTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x - 128)); const el = $('.mic i', box); if (el) el.style.transform = `scale(${state === 'on' ? 1 + Math.min(1, m / 60) * 0.6 : 1})`; requestAnimationFrame(ring); })();
      } catch (e) { /* no ring */ }
    }
    box.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; if (b.dataset.r === 'start') start(); else if (b.dataset.r === 'end') rec.stop(); else { if (state === 'on') { rec.pause(); state = 'paused'; } else { rec.resume(); state = 'on'; } draw(); } };
    draw();
    return { stop() { gone = true; if (rec && rec.state !== 'inactive') rec.stop(); release(); box.onclick = null; } };
  }

  const base64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(f); });

  /** The "Keep a story" window: record it, upload it, or write it down. start: record, upload or write. */
  function keep(start = 'record', onClose) {
    let how = start, sound = null, mic = null, file = null;
    const m = Modal.make({ title: 'Keep a story', text: 'A tale, a song, a proverb or a memory.', onClose: () => { if (mic) mic.stop(); if (onClose) onClose(); },
      foot: html`<button type="button" class="btn btn-quiet" data-act="close">Cancel</button><button class="btn" form="recordingForm">Save</button>`,
      body: html`<form id="recordingForm" class="form">
        <div class="tabs even" id="recHow"><button data-value="record">${icon('mic', 'i-16')} Record</button><button data-value="upload">${icon('cloud-upload', 'i-16')} Upload</button><button data-value="write">${icon('pen-line', 'i-16')} Write</button></div>
        <div id="recSound"></div><label class="fld" id="recWords" hidden><span>The words</span><textarea class="field" name="transcript" rows="7" placeholder="Kera habayeho..."></textarea></label>
        <label class="fld"><span>Title</span><input class="field" name="title" required maxlength="200" placeholder="My grandmother's story of Umuganura"></label>
        <div class="cols teller"><label class="fld"><span>Who told it</span><input class="field" name="elder_name" maxlength="160"></label><label class="fld"><span>Their age</span><input class="field" name="elder_age" type="number" min="1" max="125"></label></div>
        <div class="cols cols-3"><label class="fld"><span>Kind</span><select class="field" name="category" data-options="recordings"></select></label><label class="fld"><span>Language</span><select class="field" name="language" data-options="languages"></select></label><label class="fld"><span>Region</span><select class="field" name="region" data-options="regions"></select></label></div>
        <label class="fld"><span>About it</span><textarea class="field" name="description" rows="3" maxlength="3000" placeholder="Where it comes from, when it is told"></textarea></label>
        <label class="fld"><span>Who can see it</span><select class="field" name="visibility"><option value="public">Everyone on Umurage Hub</option><option value="private">Only me</option></select></label>
        ${App.ai && html`<div class="row between note" id="recAi"><p><b>Write out the words automatically</b><br><small>The sound is sent to Google Gemini. Check the words afterwards.</small></p>${switchButton('Write out the words automatically', false, new Html('data-ai'))}</div>`}
        <label class="tick"><input type="checkbox" name="agreed"> The person who told this agreed that I may keep and share it here.</label></form>` });
    const form = $('form', m), ai = $('[data-ai]', m); if (ai) ai.onclick = () => ai.setAttribute('aria-checked', ai.getAttribute('aria-checked') !== 'true');
    function setup() {
      sound = null; file = null; if (mic) mic.stop(); mic = null; const at = $('#recSound', m), fresh = at.cloneNode(false); at.replaceWith(fresh); formError(form, '');
      $('#recWords', m).hidden = how !== 'write'; if (ai) $('#recAi', m).hidden = how === 'write';
      if (how === 'record') mic = recorder(fresh, x => { sound = x; }); else if (how === 'upload') file = filePick(fresh, { accept: 'audio/*', label: 'Choose a sound file', hint: 'MP3, M4A, WAV or OGG', wrong: 'That isn\'t a sound file.' });
    }
    tabs('#recHow', how, v => { how = v; setup(); }); setup(); needs(form, ['title', 'agreed']);
    onSend(form, async (f, say) => {
      const written = how === 'write'; if (file && file.file) sound = { file: file.file };
      if (!written && !sound) throw problem(how === 'record' ? 'Record something first.' : 'Choose a sound file first.');
      if (written && !f.transcript) throw problem('Write the words first.');
      let audio_url = null, duration = null, extra = {};
      if (!written) {
        duration = sound.seconds ? Math.floor(sound.seconds / 60) + ':' + String(sound.seconds % 60).padStart(2, '0') : await mediaLength(sound.file, 'audio');
        audio_url = await uploadFile(sound.file, p => say(`Uploading ${p}%`));
        if (ai && ai.getAttribute('aria-checked') === 'true') {
          say('Writing out the words');
          try { const r = await api('ai/transcribe.php', { title: f.title, description: f.description, category: f.category, language: f.language, audio_base64: await base64(sound.file), audio_mime: sound.file.type }); extra = { transcript: r.transcript, ai_translation: r.translation, tags: r.tags }; if (!r.transcript) toast.info('The words couldn\'t be written out this time. The recording is still saved.'); }
          catch (e) { toast.info(e.message + ' The recording is still saved.'); }
        }
      }
      say('Saving');
      await db.from('heritage_recordings').insert({ title: f.title, description: f.description || null, elder_name: f.elder_name || null, elder_age: f.elder_age ? Number(f.elder_age) : null, region: f.region, category: f.category, language: f.language, visibility: f.visibility,
        media_type: written ? 'text' : 'audio', audio_url, duration, transcript: written ? f.transcript : extra.transcript || null, ai_translation: extra.ai_translation || null, tags: extra.tags || [] });
      Store.drop('recordings'); document.dispatchEvent(new CustomEvent('recordings')); toast.ok(f.visibility === 'private' ? 'Saved. Only you can see it.' : 'Saved. Murakoze for keeping this story.'); m.classList.remove('working'); Modal.close(m);
    }, 'Saving');
  }
  return { load, card, keep };
})();
